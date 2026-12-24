import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { adminGet } from "../services/adminApi.js";
import { BackButton } from "../../shared/components/common/BackButton.jsx";
import { C } from "../../shared/constants/colors.js";
import { S } from "../../shared/styles/primitives.js";

// أرقام المعلنين مجمّعة من الإعلانات النشطة المعتمدة نفسها، من
// phone وphone2 معاً، وبصيغ الرقم السوري الموحدة حتى لا يتكرر
// الرقم الواحد بصيغ مختلفة.
const PAGE_SIZE = 1000;
const VISIBLE_STEP = 100;
const OFFICE_THRESHOLD = 5;
const COLUMNS = "id,title,type,city,district,created_at,phone,phone2";

const TYPE_LABELS = {
  sell: "بيع",
  rent: "إيجار",
  want_buy: "مطلوب شراء",
  want_rent: "مطلوب إيجار",
};

// الرقم السوري المحلي 09xxxxxxxx يصبح 9639xxxxxxxx، والرقم الوهمي
// وأي رقم غير سوري يُستبعد.
function normalizePhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (!digits || digits === "0999999999") return "";
  if (digits.startsWith("00963")) digits = digits.slice(2);
  else if (digits.startsWith("09")) digits = "963" + digits.slice(1);
  else if (/^9\d{8}$/.test(digits)) digits = "963" + digits;
  return /^9639\d{8}$/.test(digits) && digits !== "963999999999" ? digits : "";
}

function localPhone(phone) {
  return phone ? "0" + phone.slice(3) : "";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ar-SY", {
    dateStyle: "medium",
    timeZone: "Asia/Damascus",
  });
}

function listingTime(listing) {
  const time = new Date(listing?.created_at || 0).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export default function AdminAdvertiserPhonesPage({ setPage, DC, user }) {
  const navigate = useNavigate();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("most");
  const [countFilter, setCountFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(VISIBLE_STEP);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const all = [];
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const page = await adminGet(
          `/rest/v1/listings?select=${COLUMNS}&status=eq.active&admin_status=eq.approved&order=created_at.desc&limit=${PAGE_SIZE}&offset=${offset}`,
          []
        );
        const rows = Array.isArray(page) ? page : [];
        all.push(...rows);
        if (rows.length < PAGE_SIZE) break;
      }
      setListings(all);
    } catch (e) {
      setError(e?.message || "تعذر تحميل أرقام المعلنين");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setVisibleCount(VISIBLE_STEP);
  }, [query, sort, countFilter]);

  const advertisers = useMemo(() => {
    const byPhone = new Map();

    for (const listing of listings) {
      // الإعلان الواحد يُحتسب مرة واحدة للرقم ولو تكرر الرقم نفسه
      // في phone وphone2.
      const phones = new Set(
        [normalizePhone(listing.phone), normalizePhone(listing.phone2)].filter(Boolean)
      );

      for (const phone of phones) {
        let advertiser = byPhone.get(phone);
        if (!advertiser) {
          advertiser = {
            phone,
            listings: [],
            sell: 0,
            rent: 0,
            want: 0,
            other: 0,
          };
          byPhone.set(phone, advertiser);
        }

        advertiser.listings.push(listing);
        if (listing.type === "sell") advertiser.sell += 1;
        else if (listing.type === "rent") advertiser.rent += 1;
        else if (listing.type === "want_buy" || listing.type === "want_rent") advertiser.want += 1;
        else advertiser.other += 1;
      }
    }

    return [...byPhone.values()].map(advertiser => {
      const sortedListings = [...advertiser.listings].sort(
        (a, b) => listingTime(b) - listingTime(a)
      );
      return {
        ...advertiser,
        listings: sortedListings,
        count: sortedListings.length,
        latest: sortedListings[0] || null,
      };
    });
  }, [listings]);

  const filtered = useMemo(() => {
    const digits = query.replace(/\D/g, "");
    const rows = advertisers.filter(advertiser => {
      if (countFilter === "more") {
        if (advertiser.count <= 5) return false;
      } else if (countFilter !== "all" && advertiser.count !== Number(countFilter)) {
        return false;
      }
      if (!digits) return true;
      return advertiser.phone.includes(digits) || localPhone(advertiser.phone).includes(digits);
    });

    return rows.sort((a, b) => {
      if (sort === "latest") {
        return listingTime(b.latest) - listingTime(a.latest) || b.count - a.count;
      }
      if (sort === "fewest") {
        return a.count - b.count || listingTime(b.latest) - listingTime(a.latest);
      }
      return b.count - a.count || listingTime(b.latest) - listingTime(a.latest);
    });
  }, [advertisers, query, sort, countFilter]);

  const counts = useMemo(() => ({
    phones: advertisers.length,
    listings: advertisers.reduce((sum, advertiser) => sum + advertiser.count, 0),
    offices: advertisers.filter(advertiser => advertiser.count >= OFFICE_THRESHOLD).length,
    shown: filtered.length,
  }), [advertisers, filtered]);

  if (user?.role !== "admin") return <Navigate to="/admin/dashboard" replace />;

  const inputStyle = {
    boxSizing: "border-box",
    padding: 11,
    border: "1px solid #DDE8E1",
    borderRadius: 11,
    fontFamily: "inherit",
    fontSize: 12,
    background: "#fff",
    color: "#173B29",
  };

  const visible = filtered.slice(0, visibleCount);

  return (
    <div style={S.pageShell(DC)}>
      <div style={S.primaryHero(C.primary)}>
        <div style={S.absTopRight14}>
          <BackButton onPress={() => setPage("adminDashboard")} />
        </div>
        <div style={{ ...S.relZ1, paddingTop: 14 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.72)", fontWeight: 800 }}>
            الإعلانات النشطة المعتمدة
          </div>
          <div style={{ fontSize: 21, color: "#fff", fontWeight: 900, marginTop: 5 }}>
            📞 أرقام المعلنين
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.78)", marginTop: 7 }}>
            كل رقم وعدد إعلاناته وأنواعها وآخر إعلان له
          </div>
        </div>
      </div>

      <div style={{ padding: 14, paddingBottom: 80 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8, marginBottom: 12 }}>
          {[
            ["أرقام المعلنين", counts.phones],
            ["إعلانات محسوبة للأرقام", counts.listings],
            [`غالباً مكاتب (${OFFICE_THRESHOLD}+ إعلانات)`, counts.offices],
            ["المعروضة بعد البحث", counts.shown],
          ].map(([label, value]) => (
            <div key={label} style={{ background: "#fff", border: "1px solid #DDE8E1", borderRadius: 12, padding: 10 }}>
              <div style={{ color: "#64748B", fontSize: 10, fontWeight: 700 }}>{label}</div>
              <div style={{ color: "#173B29", fontSize: 19, fontWeight: 900, marginTop: 4 }}>
                {loading ? "…" : value}
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div role="alert" style={{ background: "#FEF2F2", color: "#991B1B", borderRadius: 10, padding: 10, fontSize: 11, marginBottom: 10 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 12 }}>
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="ابحث برقم الهاتف..."
            inputMode="tel"
            style={{ ...inputStyle, flex: "1 1 180px", minWidth: 0 }}
          />
          <select
            aria-label="ترتيب أرقام المعلنين"
            value={sort}
            onChange={event => setSort(event.target.value)}
            style={{ ...inputStyle, flex: "0 1 190px", fontWeight: 800, cursor: "pointer" }}
          >
            <option value="most">الأكثر إعلانات أولاً</option>
            <option value="latest">الأحدث إعلاناً أولاً</option>
            <option value="fewest">الأقل إعلانات أولاً</option>
          </select>
          <select
            aria-label="فلترة أرقام المعلنين بعدد الإعلانات"
            value={countFilter}
            onChange={event => setCountFilter(event.target.value)}
            style={{ ...inputStyle, flex: "0 1 190px", fontWeight: 800, cursor: "pointer" }}
          >
            <option value="all">عدد الإعلانات: الكل</option>
            <option value="1">إعلان واحد</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
            <option value="more">أكثر من ذلك</option>
          </select>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            style={{
              border: "1px solid #DDE8E1",
              background: "#fff",
              color: "#173B29",
              borderRadius: 999,
              padding: "7px 13px",
              fontFamily: "inherit",
              fontSize: 11,
              fontWeight: 900,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            تحديث
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 30, color: "#64748B" }}>⏳ جارٍ تحميل أرقام المعلنين...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 28, color: "#64748B", fontSize: 12 }}>
            لا توجد أرقام مطابقة حالياً.
          </div>
        ) : (
          <>
            <div
              style={{
                overflowX: "auto",
                WebkitOverflowScrolling: "touch",
                background: "#fff",
                border: "1px solid #DDE8E1",
                borderRadius: 12,
              }}
            >
              <table
                style={{
                  width: "100%",
                  minWidth: 980,
                  borderCollapse: "collapse",
                  fontSize: 12,
                  color: "#173B29",
                }}
              >
                <thead>
                  <tr style={{ background: "#EEF6F1", color: "#173B29" }}>
                    {["رقم الهاتف", "عدد الإعلانات", "نوعها", "آخر إعلان", "إعلانات الرقم"].map(label => (
                      <th
                        key={label}
                        scope="col"
                        style={{
                          padding: "11px 10px",
                          textAlign: "right",
                          fontSize: 11,
                          fontWeight: 900,
                          borderBottom: "1px solid #DDE8E1",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map(advertiser => {
                    const local = localPhone(advertiser.phone);
                    const likelyOffice = advertiser.count >= OFFICE_THRESHOLD;
                    const cellStyle = {
                      padding: "10px",
                      borderBottom: "1px solid #E7F0EA",
                      verticalAlign: "middle",
                    };
                    const typeParts = [
                      advertiser.sell ? `بيع ${advertiser.sell}` : "",
                      advertiser.rent ? `إيجار ${advertiser.rent}` : "",
                      advertiser.want ? `مطلوب ${advertiser.want}` : "",
                      advertiser.other ? `أخرى ${advertiser.other}` : "",
                    ].filter(Boolean);

                    return (
                      <tr key={advertiser.phone}>
                        <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                            <span dir="ltr" style={{ fontWeight: 900 }}>{local}</span>
                            <a
                              href={`https://wa.me/${advertiser.phone}`}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`مراسلة ${local} واتساب`}
                              title="مراسلة واتساب"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: 30,
                                height: 30,
                                borderRadius: 999,
                                background: "#25D366",
                                color: "#fff",
                                textDecoration: "none",
                                fontSize: 14,
                              }}
                            >
                              💬
                            </a>
                          </div>
                          {likelyOffice && (
                            <span
                              style={{
                                display: "inline-block",
                                marginTop: 6,
                                padding: "3px 8px",
                                borderRadius: 999,
                                background: "#FFFBEB",
                                border: "1px solid #FDE68A",
                                color: "#92400E",
                                fontSize: 10,
                                fontWeight: 900,
                              }}
                            >
                              🏢 غالباً مكتب
                            </span>
                          )}
                        </td>
                        <td style={{ ...cellStyle, whiteSpace: "nowrap", fontWeight: 900, fontSize: 15 }}>
                          {advertiser.count}
                        </td>
                        <td style={{ ...cellStyle, whiteSpace: "nowrap", color: "#475569" }}>
                          {typeParts.join(" · ") || "—"}
                        </td>
                        <td style={{ ...cellStyle, minWidth: 210 }}>
                          {advertiser.latest ? (
                            <>
                              <Link
                                to={`/listing/${encodeURIComponent(advertiser.latest.id)}`}
                                style={{ color: "#166534", fontWeight: 900, textDecoration: "none" }}
                              >
                                {advertiser.latest.title || `إعلان #${advertiser.latest.id}`}
                              </Link>
                              <div style={{ color: "#64748B", fontSize: 10, marginTop: 4 }}>
                                {TYPE_LABELS[advertiser.latest.type] || advertiser.latest.type || "—"}
                                {" · "}
                                {[advertiser.latest.city, advertiser.latest.district].filter(Boolean).join(" — ") || "—"}
                                {" · "}
                                {formatDate(advertiser.latest.created_at)}
                              </div>
                            </>
                          ) : "—"}
                        </td>
                        <td style={cellStyle}>
                          <select
                            aria-label={`إعلانات الرقم ${local}`}
                            value=""
                            onChange={event => {
                              if (event.target.value) {
                                navigate(`/listing/${encodeURIComponent(event.target.value)}`);
                              }
                            }}
                            style={{
                              boxSizing: "border-box",
                              width: "100%",
                              minWidth: 240,
                              maxWidth: 340,
                              padding: "9px 10px",
                              border: "1px solid #CBDAD1",
                              borderRadius: 10,
                              background: "#fff",
                              color: "#173B29",
                              fontFamily: "inherit",
                              fontSize: 12,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            <option value="">اختر إعلاناً لفتحه ({advertiser.count})</option>
                            {advertiser.listings.map(listing => (
                              <option key={listing.id} value={listing.id}>
                                {listing.title || `إعلان #${listing.id}`}
                                {" — "}
                                {TYPE_LABELS[listing.type] || listing.type || "—"}
                                {" — "}
                                {formatDate(listing.created_at)}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {visibleCount < filtered.length && (
              <button
                type="button"
                onClick={() => setVisibleCount(count => count + VISIBLE_STEP)}
                style={{
                  display: "block",
                  margin: "12px auto 0",
                  border: "none",
                  borderRadius: 999,
                  padding: "10px 18px",
                  background: C.primary,
                  color: "#fff",
                  fontFamily: "inherit",
                  fontSize: 12,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                عرض المزيد ({filtered.length - visibleCount} رقماً متبقياً)
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
