import Image from "next/image";

const ERRORS: Record<string, string> = {
  not_approved:
    "This email isn't on the approved list for this app. Ask an admin to add it in Access Control, then try again.",
  no_email: "Please enter a valid email address.",
  failed: "Sign-in didn't complete. Please try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const { error, returnTo } = await searchParams;
  const message = error ? ERRORS[error] ?? ERRORS.failed : null;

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
        <form method="post" action="/api/login" style={{ textAlign: "left" }}>
          <input type="hidden" name="returnTo" value={returnTo ?? "/"} />
          <label htmlFor="email">Work email</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            placeholder="you@instawork.com"
            style={{ marginBottom: 16 }}
          />
          <button type="submit" style={{ width: "100%" }}>
            Sign in
          </button>
        </form>
      </div>
    </div>
  );
}
