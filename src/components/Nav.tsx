"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import SidebarFooter from "./SidebarFooter";

export default function Nav({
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
  const pathname = usePathname();
  const isManager = role === "manager";

  const linkClass = (href: string) =>
    pathname === href ? "navbtn active" : "navbtn";

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-text">Instawork</span>
      </div>

      <nav>
        <div className="navgroup">
          <div className="navlabel">Overview</div>
          <Link href="/" className={linkClass("/")}>Dashboard</Link>
        </div>

        <div className="navgroup">
          <div className="navlabel">Workforce</div>
          {!isManager && (
            <>
              <Link href="/employees" className={linkClass("/employees")}>Employee Directory</Link>
            </>
          )}
          <Link href="/leave" className={linkClass("/leave")}>Leave &amp; Attendance</Link>
          {!isManager && (
            <Link href="/onboarding" className={linkClass("/onboarding")}>Onboarding</Link>
          )}
        </div>

        <div className="navgroup">
          <div className="navlabel">Hiring</div>
          <Link href="/jobs" className={linkClass("/jobs")}>Job Openings</Link>
          {isManager ? (
            <Link href="/my-interviews" className={linkClass("/my-interviews")}>My Interviews</Link>
          ) : (
            <>
              <Link href="/walkin" className={linkClass("/walkin")}>Walk-in Queue</Link>
              <Link href="/interviews" className={linkClass("/interviews")}>Interviews</Link>
              <Link href="/daily-interview" className={linkClass("/daily-interview")}>Daily Interview</Link>
              <Link href="/hiring-requests" className={linkClass("/hiring-requests")}>Interviewer Dashboard</Link>
              <Link href="/applications" className={linkClass("/applications")}>Applications</Link>
            </>
          )}
        </div>

        {realRole === "admin" && (
          <div className="navgroup">
            <div className="navlabel">Administration</div>
            <Link href="/people" className={linkClass("/people")}>People</Link>
            <Link href="/access" className={linkClass("/access")}>Access Control</Link>
          </div>
        )}
      </nav>

      <SidebarFooter email={email} role={role} realRole={realRole} isViewingAs={isViewingAs} />
    </aside>
  );
}