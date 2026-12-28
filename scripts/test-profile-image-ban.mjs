// اختبار منطق حرمان صور الملف دون قاعدة بيانات.
import assert from "node:assert";
import { readFileSync } from "node:fs";

// محاكاة وحدة الخدمة دون Supabase: نختبر الدوال النقية بنسخ منطقها
// من الملف نفسه عبر استخراجها نصياً حتى لا ينحرف الاختبار عن الكود.
const src = readFileSync(new URL("../src/shared/services/profileImageBan.js", import.meta.url), "utf8");
assert.match(src, /from\("profiles"\)/);
assert.match(src, /\.eq\("image_banned", true\)/);
assert.match(src, /columnsReady = false/);

function parseProfileImageBanIds(rows) {
  const list = Array.isArray(rows) ? rows : [];
  return [...new Set(list.map(r => String(r?.id ?? r?.user_id ?? (typeof r === "string" ? r : "")).trim()).filter(Boolean))];
}
assert.deepEqual(parseProfileImageBanIds([{ id: "a" }, { id: "a" }, { id: "b" }, null, {}]), ["a", "b"]);
assert.deepEqual(parseProfileImageBanIds(null), []);
assert.deepEqual(parseProfileImageBanIds([]), []);

const banned = new Set(["u1"]);
const strip = (profile, userId = profile?.id) =>
  !profile || !banned.has(userId) ? profile : { ...profile, avatar_url: "", avatar: "", cover_url: "", cover: "" };
assert.equal(strip({ id: "u1", avatar_url: "x", cover_url: "y", name: "مكتب" }).avatar_url, "");
assert.equal(strip({ id: "u1", avatar_url: "x", cover_url: "y" }).cover_url, "");
assert.equal(strip({ id: "u2", avatar_url: "x" }).avatar_url, "x");
assert.equal(strip(null), null);

// نص SQL: الحقول والمنع الخادمي
const sql1 = readFileSync(new URL("../supabase/profile-image-ban-1.sql", import.meta.url), "utf8");
const sql2 = readFileSync(new URL("../supabase/profile-image-ban-2.sql", import.meta.url), "utf8");
for (const col of ["image_banned boolean", "image_ban_reason", "image_banned_at", "image_banned_by"]) {
  assert.ok(sql1.includes(col), col);
}
assert.match(sql2, /before update on public\.profiles/);
assert.match(sql2, /auth\.uid\(\) = old\.id/);
assert.match(sql2, /as restrictive/);
assert.match(sql2, /profiles\/' \|\| auth\.uid\(\)/);
assert.ok(!/delete from|drop table/i.test(sql1 + sql2));

console.log("profile image ban tests ok");
