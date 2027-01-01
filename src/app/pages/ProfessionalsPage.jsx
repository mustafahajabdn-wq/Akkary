import React from "react";
import { JoinDiwanForm } from "../components/ProfessionalsDiwan.jsx";

// حِرفتي — صفحة «كرتي» فقط: نموذج الانضمام أو كرت المهني وحالته وصور شغله.
// تصفح المهنيين من مربع «حِرفتي» في الرئيسية ومن «جهّز بيتك» في الإعلانات.
// روابط ?tab= القديمة تُتجاهل.

export default function ProfessionalsPage({ DC, user }) {
  const dark = DC?.isDark;
  return (
    <div dir="rtl" style={{ background: DC?.bg, minHeight: "100vh", paddingBottom: 90,
      color: DC?.text || "#17251D" }}>
      {/* ترويسة كترويسة الرئيسية */}
      <header style={{
        background: dark ? "linear-gradient(160deg,#16241B,#1E3327)" : (DC?.primary || "#0B5C43"),
        padding: "28px 20px 24px", textAlign: "center", color: "#fff" }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>
          حِرفتي
        </h1>
        <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.9,
          color: "rgba(255,255,255,0.85)" }}>
          مهنيو سوريا المعتمدون
        </p>
      </header>

      <div style={{ maxWidth: 860, margin: "0 auto", padding: "14px 14px 0" }}>
        <section style={{ borderRadius: 16, padding: "18px 16px",
          background: DC?.white || (dark ? "#16241B" : "#fff"),
          border: `1px solid ${DC?.border || "#E6EDE8"}`,
          boxShadow: dark ? "none" : "0 2px 10px rgba(0,0,0,0.06)" }}>
          {/* العنوان داخل النموذج: «كرتي» لمن له كرت، والانضمام لمن لا كرت له */}
          <JoinDiwanForm DC={DC} user={user} />
        </section>
      </div>
    </div>
  );
}
