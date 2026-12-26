import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isMissingNotificationDataColumnError,
  isPushSubscriptionExpired,
  normalizePushPayload,
  resolveNotificationDestination,
  safeInternalPath,
  supportIdentityMismatch,
} from "../src/shared/utils/notificationUtils.js";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// وجهات الإشعارات داخل الموقع لا تنتهي بصمت.
assert.deepEqual(
  resolveNotificationDestination({ type: "message", data: { conversation_id: "c1" } }),
  { kind: "chat", conversationId: "c1", url: "/chat/c1" }
);
assert.equal(resolveNotificationDestination({ type: "message", data: {} }).page, "messages");
assert.equal(
  resolveNotificationDestination({ type: "question", data: { listing_id: 44 } }).scrollToQA,
  true
);
assert.equal(
  resolveNotificationDestination({ type: "story", data: { story_author_id: "u1" } }).authorId,
  "u1"
);
assert.equal(
  resolveNotificationDestination({ type: "broadcast", data: { url: "/listing/9" } }).listingId,
  "9"
);
assert.equal(
  resolveNotificationDestination({ type: "announcement", data: { url: "https://evil.example/x" } }).page,
  "notifications"
);

// روابط Push داخلية فقط، والبيانات المتداخلة لا تضيع.
assert.equal(safeInternalPath("/listing/3?x=1"), "/listing/3?x=1");
assert.equal(safeInternalPath("//evil.example"), null);
assert.equal(safeInternalPath("javascript:alert(1)"), null);
assert.equal(
  safeInternalPath("https://www.blabladar.com/notifications", "https://www.blabladar.com"),
  "/notifications"
);
assert.equal(
  safeInternalPath("https://evil.example/notifications", "https://www.blabladar.com"),
  null
);
const push = normalizePushPayload(
  {
    title: "رسالة",
    body: "مرحبا",
    data: { url: "/chat/c9", conversation_id: "c9", unread_count: 3 },
  },
  "https://www.blabladar.com"
);
assert.equal(push.url, "/chat/c9");
assert.equal(push.tag, "tabu-message-c9");
assert.equal(push.unreadCount, 3);
assert.notEqual(
  normalizePushPayload({ type: "general", id: 1 }).tag,
  normalizePushPayload({ type: "general", id: 2 }).tag
);
assert.equal(isPushSubscriptionExpired({ expirationTime: 10 }, 11), true);
assert.equal(isPushSubscriptionExpired({ expirationTime: null }, 11), false);

// إعادة إدراج الإشعار فقط عند غياب عمود data فعلاً.
assert.equal(
  isMissingNotificationDataColumnError({ code: "PGRST204", message: "Could not find the 'data' column" }),
  true
);
assert.equal(
  isMissingNotificationDataColumnError({ code: "42501", message: "permission denied" }),
  false
);

// عزل محادثة الدعم بين الحسابات.
assert.equal(supportIdentityMismatch({ user_id: "a" }, "b"), true);
assert.equal(supportIdentityMismatch({ user_id: "a" }, null), true);
assert.equal(supportIdentityMismatch({ user_id: "a" }, "a"), false);
assert.equal(supportIdentityMismatch({ user_id: null }, "b"), false);

// تغيير الاسم: زر ظاهر، تحقق من الخطأ، وgenerate_link لا يعيد الافتراضي.
const profilePage = read("src/app/pages/ProfilePage.jsx");
const settingsPage = read("src/app/pages/SettingsPage.jsx");
const profileService = read("src/app/services/profileService.js");
const advertiserApi = read("api/advertiser-access.js");
assert.match(profilePage, /aria-label="تعديل الاسم"/);
assert.match(profilePage, /✏️/);
assert.match(profilePage, /updateProfileName\(user\.id, name\)/);
assert.match(profilePage, /تعذر حفظ الاسم\. لم يتغيّر اسمك/);
assert.match(settingsPage, /profileError \|\| !savedProfile/);
assert.match(settingsPage, /syncAuthProfileName\(user\.id, nextName\)/);
assert.match(profileService, /auth\.updateUser\(\{\s*data: \{ name, full_name: name \}/);
const generateLink = advertiserApi.slice(
  advertiserApi.indexOf("async function requestAdvertiserIdentityLink"),
  advertiserApi.indexOf("async function generateAdvertiserIdentityLink")
);
assert.doesNotMatch(generateLink, /name:\s*"معلن واتساب"|full_name:\s*"معلن واتساب"/);
assert.match(advertiserApi, /if \(!trusted\) \{[\s\S]*name: "معلن واتساب"/);
assert.match(advertiserApi, /if \(!trusted\) \{\s*patch\.name = "معلن واتساب"/);

// عداد وشارة وقائمة الإشعارات.
const notificationService = read("src/app/services/notificationService.js");
const notificationsPage = read("src/app/pages/NotificationsPage.jsx");
const profileBadge = profileService;
const realtime = read("src/shared/utils/realtimePolicy.js");
assert.match(notificationService, /return null;\s*\}\s*return count \|\| 0/);
assert.match(notificationService, /event: "\*"/);
assert.match(notificationService, /\.eq\("user_id", userId\)\s*\.select\("id"\)/);
assert.match(notificationsPage, /exactUnreadCount/);
assert.match(notificationsPage, /تحميل المزيد/);
assert.match(notificationsPage, /تعليم الكل مقروءاً/);
assert.match(notificationsPage, /حذف كل الإشعارات نهائياً/);
assert.match(profileBadge, /event: "DELETE"[\s\S]*table: "notifications"/);
assert.match(realtime, /شارة المستخدم المسجل يجب أن تتحدث أينما كان/);

// منشئو الإشعارات يستعملون text/is_read/data ولا يبتلعون الخطأ.
const qa = read("src/app/services/qaService.js");
const engagement = read("src/app/components/engagement.jsx");
const messaging = read("src/app/services/messaging.js");
const story = read("src/app/services/storyService.js");
assert.doesNotMatch(qa, /title: "سؤال جديد"|body: `\$\{senderName\}/);
assert.match(qa, /insertNotificationRows/);
assert.match(engagement, /insertQuestionNotification/);
assert.match(engagement, /insertAnswerNotification/);
assert.match(messaging, /message_id: messageId/);
assert.match(messaging, /offset < 20000/);
assert.match(story, /offset < 50000/);
assert.match(story, /insertNotificationRows/);

// Push: ربط خادمي بالحساب الحالي وفصل عند الخروج وتبديل الاشتراك.
const pushService = read("src/app/services/pushService.js");
const pushNotifications = read("src/app/services/pushNotifications.js");
const sw = read("src/app/sw-custom.js");
const auth = read("src/app/services/authService.js");
assert.match(advertiserApi, /action === "push_claim"/);
assert.match(advertiserApi, /endpoint=eq\.\$\{encodeURIComponent\(endpoint\)\}&user_id=neq/);
assert.match(advertiserApi, /action === "push_detach"/);
assert.match(pushService, /push_claim/);
assert.match(pushNotifications, /syncPushSubscriptionForUser/);
assert.match(pushNotifications, /Notification\.permission !== "granted"/);
assert.match(pushNotifications, /detachPushEndpoint\(userId, subscription\.endpoint\)/);
assert.match(auth, /detachPushForCurrentDevice\(userId\)/);
assert.match(sw, /normalizePushPayload/);
assert.match(sw, /pushsubscriptionchange/);
assert.doesNotMatch(sw, /tag: 'tabu-push'/);
assert.doesNotMatch(sw, /clearAppBadge && navigator\.clearAppBadge/);

// الدعم والإدارة.
const supportApi = read("api/support-chat.js");
const supportWidget = read("src/app/components/SupportChatWidget.jsx");
const admin = read("src/admin/services/adminService.js");
assert.match(supportApi, /support_identity_mismatch/);
assert.match(supportWidget, /TOKEN_KEY_PREFIX/);
assert.match(supportWidget, /rotateToken/);
assert.match(admin, /adminGetAll\("\/rest\/v1\/profiles\?select=id/);
assert.match(admin, /type: "announcement"/);
assert.match(admin, /pushError/);
assert.doesNotMatch(admin, /fallback: \{\}\s*\}\s*\);\s*\} catch \{\s*pushResult/);

console.log("notifications tests passed");
