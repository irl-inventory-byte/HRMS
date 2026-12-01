"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SidebarFooter({
  email,
  role,
}: {
  email: string | null;
  role: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [theme, setTheme] = useState<"light" | "dark">("dark");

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

  return (
    <div className="sidebar-footer">
      <div className="signedin-label">SIGNED IN AS</div>
      <div className="signedin-box">
        {displayName} · {roleLabel}
      </div>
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