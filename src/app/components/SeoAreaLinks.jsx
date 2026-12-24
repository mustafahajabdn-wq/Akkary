import React, { useMemo } from "react";

// روابط داخلية لصفحات المحافظات والأحياء (/real-estate/...) حتى لا تبقى
// صفحات SEO يتيمة لا يصلها الزاحف إلا من السايت ماب.
// المحافظات ثابتة (فيها إعلانات فعلاً)، والأحياء تُشتق من الإعلانات المحمّلة
// فلا نشير أبداً إلى حي بلا إعلانات.
const GOVERNORATES = [
  "دمشق",
  "ريف دمشق",
  "حلب",
  "حمص",
  "حماة",
  "اللاذقية",
  "طرطوس",
  "إدلب",
];

function areaHref(city, district = "") {
  const slug = (value) =>
    encodeURIComponent(String(value || "").trim().replace(/\s+/g, "-"));
  return district
    ? `/real-estate/${slug(city)}/${slug(district)}`
    : `/real-estate/${slug(city)}`;
}

export default function SeoAreaLinks({ listings = [], DC }) {
  const topDistricts = useMemo(() => {
    const counts = new Map();
    for (const item of Array.isArray(listings) ? listings : []) {
      const city = String(item?.city || "").trim();
      const district = String(item?.district || "").trim();
      if (!city || !district) continue;
      if (item?.type && item.type !== "sell" && item.type !== "rent") continue;
      const key = `${city}||${district}`;
      const entry = counts.get(key) || { city, district, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [listings]);

  const linkStyle = {
    color: DC.primary,
    textDecoration: "none",
    fontSize: 13,
    fontWeight: 700,
    background: DC.bg2,
    border: `1px solid ${DC.border}`,
    borderRadius: 999,
    padding: "6px 12px",
    display: "inline-block",
  };

  const headingStyle = {
    fontSize: 15,
    fontWeight: 800,
    color: DC.text,
    margin: "0 0 10px",
  };

  return (
    <footer
      style={{
        padding: "20px 16px 96px",
        borderTop: `1px solid ${DC.border}`,
        background: DC.bg,
      }}
    >
      <nav aria-label="عقارات المحافظات">
        <h2 style={headingStyle}>عقارات سوريا بحسب المحافظة</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {GOVERNORATES.map((city) => (
            <a key={city} href={areaHref(city)} style={linkStyle}>
              عقارات {city} للبيع والإيجار
            </a>
          ))}
        </div>
      </nav>

      {topDistricts.length > 0 && (
        <nav aria-label="عقارات الأحياء" style={{ marginTop: 18 }}>
          <h2 style={headingStyle}>أحياء عليها إعلانات حديثة</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {topDistricts.map(({ city, district }) => (
              <a
                key={`${city}-${district}`}
                href={areaHref(city, district)}
                style={linkStyle}
              >
                عقارات {district} {city}
              </a>
            ))}
          </div>
        </nav>
      )}

      <p style={{ margin: "18px 0 0", fontSize: 12, color: DC.text2 }}>
        طابو أخضر — عقارات سوريا للبيع والإيجار، تواصل مباشر مع المعلن.
      </p>
    </footer>
  );
}
