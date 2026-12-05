"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { setViewAsRole, clearViewAsRole } from "@/app/view-as-actions";

const VIEW_AS_OPTIONS = ["hr", "manager", "interviewer", "employee", "candidate"];

export default function SidebarFooter({
  email,
  role,
  realRole,
  isViewingAs,
}: {
  email: string | null;
  role: string | null;
  realRole?: string | null;
  isViewingAs?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [switchPending, startSwitchTransition] = useTransition();
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    const stored = typeof window !== "undefined" ? window.localStorage.getItem("hrms-theme") : null;
    const initial = stored === "light" || stored === "dark"
      ? stored
      : (window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark");
    setTheme(initial);
    document.documentElement.setAttribute("data-theme", initial);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    window.localStorage.setItem("hrms-theme", next);
  }

  const roleLabel = role
    ? role.charAt(0).toUpperCase() + role.slice(1)
    : "Unknown";

  const namePart = email ? email.split("@")[0] : "User";
  const displayName = namePart.charAt(0).toUpperCase() + namePart.slice(1);

  function handleSignOut() {
    startTransition(async () => {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    });
  }

  function handleViewAsChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const value = e.target.value;
    setSwitchError(null);
    startSwitchTransition(async () => {
      if (value === "__admin__") {
        const result = await clearViewAsRole();
        if (!result.ok) setSwitchError(result.error);
      } else {
        const formData = new FormData();
        formData.set("role", value);
        const result = await setViewAsRole(formData);
        if (!result.ok) setSwitchError(result.error);
      }
      router.refresh();
    });
  }

  return (
    <div className="sidebar-footer">
      <div className="signedin-label">SIGNED IN AS</div>
      <div className="signedin-box">
        {displayName} · {roleLabel}
        {isViewingAs && <span style={{ color: "#ffd166" }}> (viewing as)</span>}
      </div>

      {realRole === "admin" && (
        <div style={{ margin: "8px 0" }}>
          <label style={{ fontSize: 11, color: "var(--text-dim)" }}>View as</label>
          <select
            value={isViewingAs ? role ?? "__admin__" : "__admin__"}
            onChange={handleViewAsChange}
            disabled={switchPending}
            style={{ width: "100%", fontSize: 12 }}
          >
            <option value="__admin__">Admin (my real role)</option>
            {VIEW_AS_OPTIONS.map((r) => (
              <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
            ))}
          </select>
          {switchError && (
            <p style={{ color: "#e2493d", fontSize: 11, marginTop: 4 }}>{switchError}</p>
          )}
        </div>
      )}

      <div className="navfoot-row">
        <button onClick={handleSignOut} disabled={isPending} className="signout-btn">
          {isPending ? "Signing out..." : "Sign out"}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          className="theme-toggle-btn"
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? "☀️" : "🌙"}
        </button>
      </div>
    </div>
  );
}