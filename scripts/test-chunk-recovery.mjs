import assert from "node:assert/strict";
import {
  CHUNK_RELOAD_COOLDOWN_MS,
  isChunkLoadError,
  isStaleAppCache,
  shouldRecoverFromChunkError,
} from "../src/shared/utils/chunkRecovery.js";

// خطأ مصطفى على /profile بعد نشر جديد.
assert.equal(
  isChunkLoadError(
    new TypeError(
      "Failed to fetch dynamically imported module: https://www.blabladar.com/assets/ProfilePage-D2HNar0e.js"
    )
  ),
  true
);
assert.equal(
  isChunkLoadError(new Error("Importing a module script failed.")),
  true
);
assert.equal(
  isChunkLoadError(
    new Error("error loading dynamically imported module: /assets/x.js")
  ),
  true
);
assert.equal(isChunkLoadError(new Error("Loading chunk 42 failed.")), true);
const chunkError = new Error("x");
chunkError.name = "ChunkLoadError";
assert.equal(isChunkLoadError(chunkError), true);

// أخطاء عادية لا تُطلق إعادة تحميل.
assert.equal(isChunkLoadError(new Error("Cannot read properties of null")), false);
assert.equal(isChunkLoadError(new TypeError("Failed to fetch")), false);
assert.equal(isChunkLoadError(null), false);
assert.equal(isChunkLoadError(undefined), false);

// حماية الحلقة: إعادة واحدة، ولا ثانية خلال دقائق.
const now = 1_800_000_000_000;
assert.equal(shouldRecoverFromChunkError(0, now), true);
assert.equal(shouldRecoverFromChunkError(now - 1000, now), false);
assert.equal(
  shouldRecoverFromChunkError(now - CHUNK_RELOAD_COOLDOWN_MS + 1, now),
  false
);
assert.equal(
  shouldRecoverFromChunkError(now - CHUNK_RELOAD_COOLDOWN_MS, now),
  true
);

// يُمسح كاش النسخة القديمة فقط، لا كاشات الصور.
assert.equal(isStaleAppCache("workbox-precache-v2-https://www.blabladar.com/"), true);
assert.equal(isStaleAppCache("pages-cache"), true);
assert.equal(isStaleAppCache("lazy-chunks-cache"), true);
assert.equal(isStaleAppCache("supabase-images"), false);
assert.equal(isStaleAppCache("images-cache"), false);
assert.equal(isStaleAppCache("map-tiles-cache"), false);

console.log("chunk recovery tests passed");
