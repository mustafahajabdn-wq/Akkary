import React, { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import ErrorBoundary from "./shell/ErrorBoundary.jsx";
import AppShell from "./shell/AppShell.jsx";
import PageLoader from "../shared/components/ui/PageLoader.jsx";
import "../shared/styles/global.css";

const AuthCallbackPage = lazy(() => import("./pages/AuthCallbackPage.jsx"));
const AddViaWhatsAppPage = lazy(() => import("./pages/AddViaWhatsAppPage.jsx"));
const AdminEditListingPage = lazy(() => import("./pages/AdminEditListingPage.jsx"));

export default function App() {
  React.useEffect(() => {
    if (!document.getElementById("placeholder-style")) {
      const s = document.createElement("style");
      s.id = "placeholder-style";
      s.textContent = "@keyframes slideUp { from { opacity:0; transform:translateY(5px); } to { opacity:1; transform:translateY(0); } } @keyframes spin { to { transform: rotate(360deg); } } input::placeholder,textarea::placeholder { }";
      document.head.appendChild(s);
    }
  }, []);
  return <ErrorBoundary><BrowserRouter><Suspense fallback={<PageLoader />}><Routes><Route path="/auth/callback" element={<AuthCallbackPage />} /><Route path="/add-whatsapp" element={<AddViaWhatsAppPage />} /><Route path="/admin/edit-listing/:id" element={<AdminEditListingPage />} /><Route path="*" element={<AppShell />} /></Routes></Suspense></BrowserRouter></ErrorBoundary>;
}
