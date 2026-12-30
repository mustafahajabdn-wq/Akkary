import React, { useMemo } from "react";
import { cities as geoCities } from "../../shared/utils/geo.js";

// روابط داخلية لصفحات المحافظات والأحياء (/real-estate/...) حتى لا تبقى
// صفحات SEO يتيمة لا يصلها الزاحف إلا من السايت ماب.
// المحافظات من قائمة المدن المحمّلة من جدول cities (geo.js)، مقصورة على
// ما فيه إعلانات محمّلة فعلاً وبترتيب عددها، والأحياء تُشتق من الإعلانات
// فلا نشير أبداً إلى مدينة أو حي بلا إعلانات.

function areaHref(city, district = "", categoryType = "") {
  const slug = (value) =>
    encodeURIComponent(String(value || "").trim().replace(/\s+/g, "-"));
  if (categoryType && !district) return `/real-estate/${slug(city)}/${categoryType}`;
  return district
    ? `/real-estate/${slug(city)}/${slug(district)}`
    : `/real-estate/${slug(city)}`;
}

export default function SeoAreaLinks({ listings = [], DC }) {
  const governorates = useMemo(() => {
    const counts = new Map();
    for (const item of Array.isArray(listings) ? listings : []) {
      const city = String(item?.city || "").trim();
      if (!city) continue;
      if (item?.type && item.type !== "sell" && item.type !== "rent") continue;
      counts.set(city, (counts.get(city) || 0) + 1);
    }
    const known = geoCities.filter((city) => counts.has(city));
    const ordered = known.sort((a, b) => counts.get(b) - counts.get(a));
    return ordered.length ? ordered.slice(0, 8) : geoCities.slice(0, 8);
  }, [listings]);
  const topCityCategories = useMemo(() => {
    const slugMap = { "شقة:sell":"apartments-sale","شقة:rent":"apartments-rent","محل تجاري:sell":"shops-sale","محل تجاري:rent":"shops-rent","بيت عربي:sell":"houses-sale","بيت عربي:rent":"houses-rent","أرض سكنية:sell":"lands-sale","فيلا:sell":"villas-sale" };
    const labelMap = { "apartments-sale":"شقق للبيع","apartments-rent":"شقق للإيجار","shops-sale":"محلات للبيع","shops-rent":"محلات للإيجار","houses-sale":"بيوت للبيع","houses-rent":"بيوت للإيجار","lands-sale":"أراضي للبيع","villas-sale":"فلل للبيع" };
    const counts = new Map();
    for (const item of Array.isArray(listings) ? listings : []) {
      const city = String(item?.city || "").trim();
      const slug = slugMap[`${String(item?.category||"").trim()}:${item?.type}`];
      if (!city || !slug) continue;
      const key = `${city}||${slug}`;
      const e = counts.get(key) || { city, slug, label: labelMap[slug], count: 0 };
      e.count += 1; counts.set(key, e);
    }
    return [...counts.values()].filter(e=>e.count>=3).sort((a,b)=>b.count-a.count).slice(0,12);
  }, [listings]);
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
          {governorates.map((city) => (
            <a key={city} href={areaHref(city)} style={linkStyle}>
              عقارات {city} للبيع والإيجار
            </a>
          ))}
        </div>
      </nav>

      {topCityCategories.length > 0 && (
        <nav aria-label="بحث بحسب المدينة والنوع" style={{ marginTop: 18 }}>
          <h2 style={headingStyle}>ابحث بحسب المدينة</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {topCityCategories.map(({ city, slug, label }) => (
              <a key={`${city}-${slug}`} href={areaHref(city, "", slug)} style={linkStyle}>
                {label} في {city}
              </a>
            ))}
          </div>
        </nav>
      )}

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
