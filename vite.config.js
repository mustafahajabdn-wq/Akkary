import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      strategies: "injectManifest",
      srcDir: "src/app",
      filename: "sw-custom.js",

      injectManifest: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,webp,woff2}"],
        // حزم الإدارة والخرائط وتحويل HEIC لا تُخزَّن مسبقاً عند كل زائر؛ تُحمَّل عند الحاجة
        // وتُخزَّن وقت التشغيل في sw-custom.js بعد أول استخدام.
        // صفحة اختبار الصوت المخفية أيضاً خارج الـprecache تماماً.
        globIgnores: ["**/admin-*.js", "**/leaflet-*.{js,css}", "**/heic-*.js", "**/heic2-*.js", "**/voice-*.js", "**/voice-lab-9k2/**"],
      },

      includeAssets: ["favicon.ico", "apple-touch-icon.png", "icons/*.png"],

      manifest: {
        id: "/",
        name: "طابو أخضر",
        short_name: "طابو أخضر",
        description: "تطبيق طابو أخضر العقاري في سوريا",
        theme_color: "#1A4A2E",
        background_color: "#F4F7F5",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        dir: "rtl",
        lang: "ar",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },

      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // تسمية ثابتة لحزم الإدارة وLeaflet حتى يمكن استبعادها من precache.
        chunkFileNames(chunkInfo) {
          const ids = chunkInfo.moduleIds || [];
          const facade = chunkInfo.facadeModuleId || "";
          const hasAdmin =
            facade.includes("/src/admin/") ||
            facade.endsWith("/src/app/pages/AdminEditListingPage.jsx") ||
            (ids.some((id) => id.includes("/src/admin/")) &&
              !ids.some((id) => id.includes("/src/app/")));
          if (ids.some((id) => id.includes("node_modules/leaflet/"))) {
            return "assets/leaflet-[name]-[hash].js";
          }
          if (hasAdmin) {
            return "assets/admin-[name]-[hash].js";
          }
          if (ids.some((id) => id.includes("node_modules/heic-to/"))) {
            return "assets/heic-[hash].js";
          }
          if (ids.some((id) => id.includes("node_modules/heic2any/"))) {
            return "assets/heic2-[hash].js";
          }
          if (ids.some((id) => id.includes("node_modules/jszip/"))) {
            return "assets/admin-jszip-[hash].js";
          }
          if (facade.endsWith("/src/app/services/voiceSearch.js")) {
            return "assets/voice-[name]-[hash].js";
          }
          return "assets/[name]-[hash].js";
        },
      },
    },
  },
});
