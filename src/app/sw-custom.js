import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { normalizePushPayload, safeInternalPath } from '../shared/utils/notificationUtils.js';

// أثناء تثبيت نسخة جديدة تكون registration.active هي النسخة السابقة.
const IS_SERVICE_WORKER_UPDATE = Boolean(self.registration?.active);

// تفعيل Service Worker الجديد فوراً بدون انتظار
self.skipWaiting();
clientsClaim();

// Precache — يُضاف تلقائياً من vite-plugin-pwa
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

const TRACKING_HOST_RE = /(facebook\.com|fbcdn\.net|google-analytics\.com|googletagmanager\.com|doubleclick\.net|clarity\.ms|hotjar\.com)$/i;

function isTrackingOrBeacon(url) {
  const host = url.hostname.replace(/^www\./, "");
  return TRACKING_HOST_RE.test(host) ||
    url.pathname.includes("/tr/") ||
    url.pathname.includes("/collect") ||
    url.pathname.includes("/g/collect");
}

function isAppIconOrManifestAsset(url) {
  const path = url.pathname.toLowerCase();
  const file = path.split("/").pop() || "";

  return file === "favicon.ico" ||
    file === "apple-touch-icon.png" ||
    /^icon-\d+\.png$/i.test(file) ||
    file === "manifest.webmanifest";
}

async function notifyWindowsToReload(version) {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });

  windows.forEach(client => {
    client.postMessage({
      type: 'FORCE_APP_RELOAD',
      version: version || Date.now(),
    });
  });
}

// عند وصول Service Worker جديد فوق نسخة قديمة، أعد تحميل الصفحات المفتوحة.
// هذا يخرج الأجهزة العالقة على JavaScript أو Workbox precache قديم.
self.addEventListener('activate', event => {
  if (!IS_SERVICE_WORKER_UPDATE) return;

  event.waitUntil(
    (async () => {
      await self.clients.claim();
      await notifyWindowsToReload(`sw-${Date.now()}`);
    })()
  );
});

// استقبال أوامر التحديث الإجباري من التطبيق.
self.addEventListener('message', event => {
  const message = event.data || {};

  if (message.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (message.type !== 'FORCE_CACHE_REFRESH') return;

  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      // عند طلب التحديث الإجباري نحذف جميع الكاشات، بما فيها Workbox precache.
      // إبقاء precache كان يسمح أحياناً بتحميل JavaScript القديم بعد إعادة التشغيل.
      await Promise.all(cacheNames.map(cacheName => caches.delete(cacheName)));

      await notifyWindowsToReload(message.version || Date.now());
    })()
  );
});

// ── حزم الإدارة وLeaflet وHEIC: لا precache، تُخزَّن بعد أول استخدام فعلي ──
registerRoute(
  ({ url }) => /^\/assets\/(admin|leaflet|heic|heic2)-[^/]+\.(js|css)$/.test(url.pathname),
  new CacheFirst({
    cacheName: 'lazy-chunks-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// ── Navigation: NetworkFirst للصفحات — الشبكة أولاً، الكاش عند الفشل ──
// حدّ عمر الكاش حتى لا يُقدَّم index قديم بحزم محذوفة بعد نشر جديد.
registerRoute(
  ({ request }) => request.mode === 'navigate',
  new NetworkFirst({
    cacheName: 'pages-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 24 * 60 * 60, // يوم واحد
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// ── Cache صور Supabase Storage ─────────────────────────────────
registerRoute(
  ({ url }) => url.hostname.includes('supabase.co') && url.pathname.includes('/storage/') && !/\.(mp4|mov|webm|m4v)(\?|$)/i.test(url.pathname),
  new CacheFirst({
    cacheName: 'supabase-images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 50,
        maxAgeSeconds: 3 * 24 * 60 * 60, // 3 أيام
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// ── Cache بلاطات الخرائط (OSM / Leaflet) — محدود جداً ──────────
registerRoute(
  ({ url }) => /(^|\.)tile\.openstreetmap\.org$/i.test(url.hostname),
  new CacheFirst({
    cacheName: 'map-tiles-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 3,
        maxAgeSeconds: 1 * 24 * 60 * 60, // يوم واحد
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// ── Cache صور عامة ───────────────────────────────────────────────
registerRoute(
  ({ request, url }) =>
    request.destination === 'image' &&
    !isTrackingOrBeacon(url) &&
    !isAppIconOrManifestAsset(url) &&
    !(url.hostname.includes('supabase.co') && url.pathname.includes('/storage/')) &&
    !/(^|\.)tile\.openstreetmap\.org$/i.test(url.hostname),
  new CacheFirst({
    cacheName: 'images-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 2 * 24 * 60 * 60, // يومان
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// ── Push Notifications ──────────────────────────────────────────
self.addEventListener('push', event => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() || '' };
    }
  }
  const data = normalizePushPayload(payload, self.location.origin);
  event.waitUntil((async () => {
    if (data.unreadCount !== null && 'setAppBadge' in navigator) {
      if (data.unreadCount > 0) await navigator.setAppBadge(data.unreadCount).catch(() => {});
      else await navigator.clearAppBadge?.().catch(() => {});
    }
    await self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon,
      badge: data.badge,
      data: {
        url: data.url,
        type: data.type,
        notification_id: data.notificationId,
        unread_count: data.unreadCount,
      },
      dir: 'rtl',
      lang: 'ar',
      vibrate: [200, 100, 200],
      // وسم فريد لكل إشعار/محادثة؛ لا يستبدل كل Push السابق.
      tag: data.tag,
      renotify: true,
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = safeInternalPath(event.notification.data?.url, self.location.origin) || '/notifications';
  const target = new URL(url, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const sameOrigin = windows.filter(client => {
      try { return new URL(client.url).origin === self.location.origin; } catch { return false; }
    });
    const exact = sameOrigin.find(client => client.url === target);
    const client = exact || sameOrigin[0];
    if (client) {
      try {
        const focused = await client.focus();
        const active = focused || client;
        if (active.url !== target && typeof active.navigate === 'function') {
          await active.navigate(target);
        }
        return;
      } catch {
        // نافذة أُغلقت أثناء النقر: نفتح نافذة جديدة أدناه.
      }
    }
    await self.clients.openWindow(target);
  })());
});

// المتصفح قد يبدّل الاشتراك أو ينهيه. نعيد الاشتراك بنفس مفتاح
// التطبيق إن أعطانا الحدث الخيارات، ونخبر الصفحات المفتوحة لتعيد
// ربط endpoint الجديد بالحساب الحالي. إن لم توجد صفحة مفتوحة،
// مزامنة فتح التطبيق التالية تربطه قبل الاعتماد عليه.
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil((async () => {
    let subscription = event.newSubscription || null;
    if (!subscription) {
      const options = event.oldSubscription?.options;
      if (options?.applicationServerKey) {
        subscription = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: options.applicationServerKey,
        }).catch(() => null);
      }
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach(client => client.postMessage({
      type: 'PUSH_SUBSCRIPTION_CHANGED',
      endpoint: subscription?.endpoint || null,
    }));
  })());
});
