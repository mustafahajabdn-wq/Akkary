import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { C } from "../../shared/constants/colors.js";
import { StarRating } from "../../shared/components/common/Badges.jsx";
import { OwnershipReportModal } from "../components/modals.jsx";
import SmartAlertButton from "../components/SmartAlertButton.jsx";

const IX = {
  wrap: {
    padding: "12px 14px"
  },
  table: DC => ({
    background: DC.white,
    borderRadius: 12,
    overflow: "hidden",
    border: "1px solid " + DC.border
  }),
  row: (i, rows, DC) => ({
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "11px 14px",
    borderBottom: i < rows.length - 1 ? "1px solid " + DC.border : "none",
    background: i % 2 === 0 ? DC.white : DC.bg,
    gap: 12
  }),
  label: DC => ({
    fontSize: 13,
    color: DC.text3,
    flexShrink: 0
  }),
  value: (label, DC) => ({
    fontSize: 13,
    fontWeight: 700,
    color: label === "السعر" ? DC.primary : label === "رقم الإعلان" ? DC.gold : DC.text,
    textAlign: "left",
    wordBreak: "break-word"
  }),
  copyWrap: {
    display: "flex",
    alignItems: "center",
    gap: 6
  },
  copyButton: {
    background: "none",
    border: "none",
    fontSize: 14,
    cursor: "pointer",
    padding: 0
  },
  compassWrap: {
    display: "inline-block"
  },
  compassTable: {
    borderCollapse: "separate",
    borderSpacing: 3,
    direction: "ltr",
    margin: "0 auto"
  },
  compassLabel: (DC = C) => ({
    display: "block",
    textAlign: "center",
    fontSize: 12,
    fontWeight: 700,
    color: DC.primary,
    marginTop: 6
  }),
  compassCell: (isCenter, isActive, DC = C) => ({
    width: 52,
    height: 36,
    textAlign: "center",
    verticalAlign: "middle",
    borderRadius: 8,
    fontSize: 11,
    fontWeight: 900,
    background: isCenter ? "transparent" : isActive ? DC.primarySoft : DC.neutralSoft,
    color: isCenter ? DC.border : isActive ? DC.primary : DC.text3,
    border: isCenter ? "none" : `1.5px solid ${isActive ? DC.primary : DC.border}`,
    boxShadow: isActive ? "0 2px 6px rgba(26,74,46,0.18)" : "none"
  }),
  extraCard: DC => ({
    marginTop: 10,
    background: DC.white,
    borderRadius: 12,
    border: "1px solid " + DC.border,
    overflow: "hidden"
  }),
  extraHeader: DC => ({
    padding: "8px 14px",
    borderBottom: "1px solid " + DC.border
  }),
  extraTitle: DC => ({
    fontSize: 10,
    fontWeight: 800,
    color: DC.text3
  }),
  extraRow: (i, values, DC) => ({
    display: "flex",
    alignItems: "flex-start",
    padding: "10px 14px",
    borderBottom: i < values.length - 1 ? "1px solid " + DC.border : "none",
    background: i % 2 === 0 ? DC.white : DC.bg,
    gap: 8
  }),
  extraBullet: DC => ({
    fontSize: 10,
    color: DC.text3,
    flexShrink: 0,
    marginTop: 3
  }),
  extraValue: DC => ({
    fontSize: 12,
    fontWeight: 700,
    color: DC.text
  }),
  chipRow: {
    display: "flex",
    gap: 8,
    marginTop: 10,
    flexWrap: "wrap"
  },
  softChip: (color, bg) => ({
    fontSize: 11,
    fontWeight: 700,
    color,
    background: bg,
    borderRadius: 20,
    padding: "4px 10px"
  }),
  ratingCard: DC => ({
    background: DC.white,
    borderRadius: 12,
    padding: "12px 14px",
    marginTop: 10,
    border: "1px solid " + DC.border
  }),
  sellerRatingButton: (DC = C) => ({
    marginTop: 10,
    width: "100%",
    padding: "9px",
    borderRadius: 10,
    border: "1px solid " + DC.gold,
    background: DC.goldSoft,
    fontSize: 12,
    color: DC.gold,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit"
  }),
  reportButton: (hasReported, DC = C) => ({
    marginTop: 8,
    width: "100%",
    padding: "9px",
    borderRadius: 10,
    border: `1px solid ${hasReported ? DC.border : DC.danger}`,
    background: hasReported ? DC.neutralSoft : DC.dangerSoft,
    fontSize: 12,
    color: hasReported ? DC.text3 : DC.danger,
    fontWeight: 700,
    cursor: hasReported ? "default" : "pointer",
    fontFamily: "inherit"
  })
};

const GRID = [
  { k: "شمال غربي", ar: "↖" },
  { k: "شمالي", ar: "↑ شمالي" },
  { k: "شمال شرقي", ar: "↗" },
  { k: "غربي", ar: "← غربي" },
  { k: "_center", ar: "●" },
  { k: "شرقي", ar: "شرقي →" },
  { k: "جنوب غربي", ar: "↙" },
  { k: "جنوبي", ar: "↓ جنوبي" },
  { k: "جنوب شرقي", ar: "↘" }
];

function hasValue(value) {
  return (
    value !== null &&
    value !== undefined &&
    String(value).trim() !== "" &&
    String(value).trim().toLowerCase() !== "null" &&
    String(value).trim().toLowerCase() !== "undefined"
  );
}

function normalizeDirection(value) {
  return String(value || "")
    .replace("قبلي", "جنوبي")
    .replace("شمال شرق", "شمال شرقي")
    .replace("جنوب شرق", "جنوب شرقي")
    .replace("شمال غرب", "شمال غربي")
    .replace("جنوب غرب", "جنوب غربي")
    .replace(/\bشمال\b/g, "شمالي")
    .replace(/\bجنوب\b/g, "جنوبي")
    .replace(/\bشرق\b/g, "شرقي")
    .replace(/\bغرب\b/g, "غربي");
}

function DirectionCompass({ value, DC = C }) {
  const normalized = normalizeDirection(value);

  return (
    <span style={IX.compassWrap}>
      <table style={IX.compassTable}>
        <tbody>
          {[[0, 1, 2], [3, 4, 5], [6, 7, 8]].map((row, ri) => (
            <tr key={ri}>
              {row.map(idx => {
                const d = GRID[idx];
                const isCenter = d.k === "_center";
                const isActive = !isCenter && normalized.includes(d.k);

                return (
                  <td key={idx} style={IX.compassCell(isCenter, isActive, DC)}>
                    {d.ar}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <span style={IX.compassLabel(DC)}>{value}</span>
    </span>
  );
}

function getRawListingId(value) {
  const digits = String(value || "").replace(/\D/g, "");
  const normalized = digits.replace(/^0+/, "");
  return normalized || digits;
}

async function copyText(value) {
  const text = String(value || "");

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}

  try {
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

function renderValue(label, value, ctx = {}) {
  if (label === "رقم الإعلان") {
    return (
      <span style={IX.copyWrap}>
        {value}
        <button
          type="button"
          onClick={async e => {
            e.preventDefault();
            e.stopPropagation();

            await copyText(value);

            if (ctx.isAdmin) {
              const id = getRawListingId(value);
              if (id) ctx.navigate?.(`/admin/listings?q=${encodeURIComponent(id)}`);
            }
          }}
          style={IX.copyButton}
          aria-label={ctx.isAdmin ? "نسخ رقم الإعلان وفتحه في لوحة الإدارة" : "نسخ رقم الإعلان"}
          title={ctx.isAdmin ? "نسخ وفتح الإعلان في لوحة الإدارة" : "نسخ رقم الإعلان"}
        >
          📋
        </button>
      </span>
    );
  }

  if (label === "الجهة") {
    return <DirectionCompass value={value} DC={ctx.DC || C} />;
  }

  return value;
}

function normalizeSellerAccountName(value) {
  return String(value || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}_]+/gu, "");
}

function buildDetailRows(item) {
  // Account names can arrive through different listing loaders and may contain
  // spaces or punctuation. Normalize all available name fields consistently.
  const sellerAccountNames = [
    item?.sellerName,
    item?.seller,
    item?.profiles?.name
  ].map(normalizeSellerAccountName).filter(Boolean);
  const isPlatformAccount = sellerAccountNames.some(name =>
    name === "blabladar" || name === "طابوأخضر"
  );
  const advertiserLabel = isPlatformAccount
    ? "غير محدد"
    : (item?.sellerAccountType || item?.accountType) === "office" ? "وسيط" : "مالك";

  const rows = [
    ["السعر", Number(item?.price || 0).toLocaleString("en") + " " + (item?.currency === "USD" ? "USD" : "ل.س")],
    ["رقم الإعلان", "#" + String(item?.id).padStart(10, "0")],
    ["تاريخ الإعلان", item?.time || null],
    ["المدينة", item?.city || null],
    ["الحي", item?.district || null],
    ["القرية", item?.village || null],
    ["نوع الملكية / الطابو", item?.ownership || null],
    ["المعلن", advertiserLabel],
    ["المساحة الصافية", item?.net_area ? item?.net_area + " م²" : item?.total_area ? item?.total_area + " م²" : null],
    ["المساحة الكلية", item?.total_area ? item?.total_area + " م²" : null],
    ["مساحة الأرض", item?.land_area ? item?.land_area + " م²" : null],
    ["مساحة البناء", item?.build_area ? item?.build_area + " م²" : null],
    ["الواجهة", item?.facade ? item?.facade + " م" : null],
    ["عدد الغرف", (() => {
      const r = item?.rooms;
      const s = item?.salle ?? null;

      if (!r) return null;

      const roomsTxt = r === 1 ? "غرفة" : r === 2 ? "غرفتان" : r + " غرف";
      const salonsTxt = s === 1 ? "صالون" : s === 2 ? "صالونان" : s > 2 ? s + " صالونات" : null;

      return salonsTxt ? roomsTxt + " و" + salonsTxt : roomsTxt;
    })()],
    ["الحمامات", item?.baths > 0 ? String(item?.baths) : null],
    ["الموقع التفصيلي", item?.location_detail || null],
    ["الشرفات", item?.balconies > 0 ? item?.balconies + " شرفة" : null],
    ["حالة السكن", item?.occupancy || null],
    ["الطابق", item?.floor || null],
    ["عدد الطوابق", item?.total_floors ? item?.total_floors + " طوابق" : null],
    ["عدد الوحدات", item?.total_units ? item?.total_units + " وحدة" : null],
    ["ارتفاع السقف", item?.ceil_height ? item?.ceil_height + " م" : null],
    ["عمر البناء", item?.building_age || null],
    ["التدفئة", item?.heating === true ? "✓ نعم" : null],
    ["المطبخ", item?.kitchen === true ? "✓ نعم" : null],
    ["مجمع سكني", item?.compound ? "✓ نعم" : null],
    ["طاقة شمسية", item?.solar ? "✓ نعم" : null],
    ["مسبح", item?.pool ? "✓ نعم" : null],
    ["حالة العقار", item?.condition || null],
    ["الإكساء", item?.finishing || null],
    ["الجهة", item?.facing_dir || item?.facing || null],
    ["مستوى الإضاءة", item?.light_score > 0 ? "☀️".repeat(item.light_score) + "  " + ["", "ضعيفة", "مقبولة", "جيدة", "ممتازة", "استثنائية"][item?.light_score] : null],
    ["تصنيف السكن", item?.zone_class || null],
    ["نوع التربة", item?.soil_type || null],
    ["مصدر المياه", item?.water_source || null],
    ["موقع المحل", item?.shop_location || null],
    ["وصول شاحنات", item?.truck_access ? "✓ نعم" : null]
  ];

  return rows.filter(row => hasValue(row[1]));
}

// قيم boolean لا تظهر خاماً (true/false) للناس: المعروفة تُعرض بعبارة عربية،
// والداخلية/المكررة (مثل owner_direct مع «مالك/من المالك مباشرة») تُخفى.
const BOOLEAN_EXTRA_LABELS = {
  negotiable: ["قابل للتفاوض", "غير قابل للتفاوض"],
  furnished: ["مفروش", "غير مفروش"],
  elevator: ["يوجد مصعد", "لا يوجد مصعد"],
  garden: ["يوجد حديقة", "لا توجد حديقة"],
  installments: ["التقسيط ممكن", "التقسيط غير ممكن"],
  also_rent: ["متاح للإيجار أيضاً", null],
  also_for_sale: ["متاح للبيع أيضاً", null],
  rent_alternative: ["متاح للإيجار أيضاً", null]
};

function booleanExtraValue(key, value) {
  const leaf = String(key).split(".").pop();
  const labels = BOOLEAN_EXTRA_LABELS[leaf];
  if (!labels) return null;
  return value ? labels[0] : labels[1];
}

function parseExtraFields(extraFields) {
  if (!extraFields) return [];

  let data = extraFields;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { return []; }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];

  const visibility = data.visibility && typeof data.visibility === "object"
    ? data.visibility
    : {};
  const values = [];

  const flatten = (obj, parentKey = "") => {
    for (const [key, value] of Object.entries(obj)) {
      if (key === "visibility") continue;
      if (!hasValue(value)) continue;

      const fullKey = parentKey ? parentKey + "." + key : key;
      const boolValue = typeof value === "boolean" ? value
        : value === "true" ? true
        : value === "false" ? false
        : null;
      if (boolValue !== null) {
        const label = booleanExtraValue(fullKey, boolValue);
        if (label) {
          values.push({
            key: fullKey,
            value: label,
            visibility: visibility[fullKey] ?? visibility[key] ?? "admin"
          });
        }
        continue;
      }
      if (value && typeof value === "object") {
        if (Array.isArray(value)) {
          values.push({
            key: fullKey,
            value: value.map(item => typeof item === "object" ? JSON.stringify(item) : String(item)).join("، "),
            visibility: visibility[fullKey] ?? visibility[key] ?? "admin"
          });
        } else {
          flatten(value, fullKey);
        }
      } else {
        values.push({
          key: fullKey,
          value: String(value).trim(),
          visibility: visibility[fullKey] ?? visibility[key] ?? "admin"
        });
      }
    }
  };

  flatten(data);
  return values;
}

function DetailTable({ rows, DC, user, navigate }) {
  if (!rows.length) return null;

  const isAdmin = user?.role === "admin" || user?.isAdmin === true;

  return (
    <div style={IX.table(DC)}>
      {rows.map(([label, value], i) => (
        <div key={label + "-" + i} style={IX.row(i, rows, DC)}>
          <span style={IX.label(DC)}>{label}</span>
          <span style={IX.value(label, DC)}>{renderValue(label, value, { isAdmin, navigate, DC })}</span>
        </div>
      ))}
    </div>
  );
}

function ExtraFieldsCard({ item, DC, user }) {
  const values = parseExtraFields(item?.extra_fields);
  const isAdmin = user?.role === "admin" || user?.isAdmin === true;

  // الحقول العامة تظهر للجميع، والحقول الخاصة تظهر للأدمن فقط.
  const publicValues = values.filter(field => field.visibility === "public");
  const adminValues = isAdmin
    ? values.filter(field => field.visibility !== "public")
    : [];

  if (!publicValues.length && !adminValues.length) return null;

  const renderFields = fields => fields.map((field, i) => (
    <div key={field.key + "-" + i} style={IX.extraRow(i, fields, DC)}>
      <span style={IX.extraBullet(DC)}>▪︎</span>
      <span style={IX.extraValue(DC)}>{field.value}</span>
    </div>
  ));

  return (
    <div style={IX.extraCard(DC)}>
      {(publicValues.length > 0 || adminValues.length > 0) && (
        <div style={IX.extraHeader(DC)}>
          <span style={IX.extraTitle(DC)}>⊕ معلومات إضافية</span>
        </div>
      )}

      {renderFields(publicValues)}

      {adminValues.length > 0 && (
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid " + DC.border }}>
          <div style={IX.extraHeader(DC)}>
            <span style={{ ...IX.extraTitle(DC), color: DC.danger }}>⊕ معلومات</span>
          </div>
          {renderFields(adminValues)}
        </div>
      )}
    </div>
  );
}

function DetailBadges({ item, DC = C }) {
  return (
    <div style={IX.chipRow}>
      {item?.verified && (
        <span style={IX.softChip(DC.primary, DC.primarySoft)}>
          ✓ موثّق
        </span>
      )}

      {item?.whatsapp && (
        <span style={IX.softChip(DC.success, DC.successSoft)}>
          💬 واتساب
        </span>
      )}

      {item?.messenger_id && item.messenger_id.trim() !== "" && (
        <span style={IX.softChip(DC.info, DC.infoSoft)}>
          📘 فيسبوك
        </span>
      )}
    </div>
  );
}

function SellerRatingCard({ item, DC }) {
  if (!(item?.ratingCount > 0)) return null;

  return (
    <div style={IX.ratingCard(DC)}>
      <StarRating rating={item?.rating} count={item?.ratingCount} size={14} />
    </div>
  );
}

export default function DetailInfoTab({
  item,
  user,
  DC = C,
  hasReported = false,
  onReport,
  onRateSeller,
  onNeedLogin
}) {
  const rows = buildDetailRows(item);
  const navigate = useNavigate();
  const [showOwnershipReport, setShowOwnershipReport] = useState(false);
  const [ownershipReported, setOwnershipReported] = useState(false);

  return (
    <div style={IX.wrap}>
      <DetailTable rows={rows} DC={DC} user={user} navigate={navigate} />
      <ExtraFieldsCard item={item} DC={DC} user={user} />
      <DetailBadges item={item} DC={DC} />
      <SellerRatingCard item={item} DC={DC} />

      {user && item?.sellerId && user.id !== item.sellerId && (
        <button type="button" onClick={onRateSeller} style={IX.sellerRatingButton(DC)}>
          ⭐ تقييم البائع
        </button>
      )}


      {["sell", "rent"].includes(item?.type) && (
        <SmartAlertButton DC={DC} fullWidth user={user}
          onNeedLogin={onNeedLogin}
          criteria={{
            city: item.city, district: item.district, village: item.village,
            operation_type: item.type, category: item.category,
            max_price: Number(item.price) > 0 ? Number(item.price) : null,
            currency: item.currency,
            rooms: item.rooms ? Number(item.rooms) : null,
          }} />
      )}

      <button
        type="button"
        onClick={onReport}
        disabled={hasReported}
        style={IX.reportButton(hasReported, DC)}
      >
        {hasReported ? "🛡️ تم الإبلاغ مسبقًا" : "🚩 الإبلاغ عن هذا الإعلان"}
      </button>

      <button
        type="button"
        onClick={() => !ownershipReported && setShowOwnershipReport(true)}
        disabled={ownershipReported}
        style={{
          marginTop: 8,
          width: "100%",
          padding: "9px",
          borderRadius: 10,
          border: `1px solid ${ownershipReported ? DC.border : DC.navy}`,
          background: ownershipReported ? DC.neutralSoft : DC.navySoft,
          fontSize: 12,
          color: ownershipReported ? DC.text3 : DC.navy,
          fontWeight: 700,
          cursor: ownershipReported ? "default" : "pointer",
          fontFamily: "inherit"
        }}
      >
        {ownershipReported ? "⚖️ تم إرسال بلاغ الملكية" : "⚖️ إبلاغ عن إشكال ملكية في المنطقة"}
      </button>

      {showOwnershipReport && (
        <OwnershipReportModal
          itemTitle={item?.title}
          itemId={item?.id}
          onClose={() => setShowOwnershipReport(false)}
          onReported={() => setOwnershipReported(true)}
          DC={DC}
        />
      )}
    </div>
  );
}
