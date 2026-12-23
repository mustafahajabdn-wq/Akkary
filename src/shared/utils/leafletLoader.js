// Leaflet (JS + CSS + أيقونات) يُحمَّل ديناميكياً عند أول خريطة فقط،
// فلا يدخل حزمة البداية ولا precache الزائر.
let leafletPromise = null;
let iconsConfigured = false;

function ensureZFixStyle() {
  if (typeof document === "undefined" || document.getElementById("leaflet-zfix")) return;
  const style = document.createElement("style");
  style.id = "leaflet-zfix";
  style.textContent = ".leaflet-pane, .leaflet-top, .leaflet-bottom { z-index:1 !important; } .leaflet-control { z-index:2 !important; }";
  document.head.appendChild(style);
}

export function ensureLeafletLoaded({ addZFix = false } = {}) {
  if (addZFix) ensureZFixStyle();

  if (!leafletPromise) {
    leafletPromise = Promise.all([
      import("leaflet"),
      import("leaflet/dist/leaflet.css"),
      import("leaflet/dist/images/marker-icon-2x.png"),
      import("leaflet/dist/images/marker-icon.png"),
      import("leaflet/dist/images/marker-shadow.png"),
    ]).then(([mod, , markerIcon2x, markerIcon, markerShadow]) => {
      const L = mod?.default || mod;
      if (!iconsConfigured && L?.Icon?.Default) {
        delete L.Icon.Default.prototype._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: markerIcon2x.default || markerIcon2x,
          iconUrl: markerIcon.default || markerIcon,
          shadowUrl: markerShadow.default || markerShadow,
        });
        iconsConfigured = true;
      }
      if (typeof window !== "undefined") {
        window.L = L;
      }
      return L;
    });
  }

  return leafletPromise;
}
