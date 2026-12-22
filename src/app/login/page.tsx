import Image from "next/image";

const ERRORS: Record<string, string> = {
  not_approved:
    "Your account isn't on the approved list for this app. Ask an admin to add your email in Access Control, then try again.",
  unverified: "Please verify your email address with your sign-in account first, then try again.",
  no_email: "Your sign-in account doesn't have an email address. Add one, then try again.",
  failed: "Sign-in didn't complete. Please try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const { error, returnTo } = await searchParams;
  const message = error ? ERRORS[error] ?? ERRORS.failed : null;
  const loginHref = `/api/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`;

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="card" style={{ width: 380, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
          <Image src="/instawork-logo.svg" alt="Instawork" width={160} height={36} style={{ objectFit: "contain" }} priority />
        </div>
        <p style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 24 }}>
          Hiring
        </p>
        {message && (
          <p style={{ color: "#e2493d", fontSize: 13, marginBottom: 16 }}>{message}</p>
        )}
        <a href={loginHref} style={{ display: "block" }}>
          <button type="button" style={{ width: "100%" }}>
            Sign in
          </button>
        </a>
      </div>
    </div>
  );
}
