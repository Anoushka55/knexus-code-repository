import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — AI Operations Control Tower" },
      {
        name: "description",
        content: "AI-powered service assurance and autonomous operations.",
      },
    ],
  }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("service.assurance@operations.example");
  const [password, setPassword] = useState("••••••••");

  return (
    <div className="min-h-screen flex items-center justify-center bg-navy px-4 fade-in">
      <div className="w-full max-w-[420px] bg-surface border border-border rounded-md p-10">
        <div className="flex flex-col items-center mb-8 text-center">
          <LogoMark />
          <h1 className="mt-5 text-base font-semibold text-navy">AI Operations Control Tower</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            AI-powered Service Assurance &amp; Autonomous Operations
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ to: "/app/dashboard" });
          }}
          className="space-y-4"
        >
          <Field label="Work email">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 bg-surface border border-border rounded-sm text-sm focus:outline-none focus:border-blue"
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 bg-surface border border-border rounded-sm text-sm focus:outline-none focus:border-blue"
            />
          </Field>

          <button
            type="submit"
            className="w-full h-10 bg-navy text-navy-foreground text-sm font-medium rounded-sm hover:bg-blue transition-colors"
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => navigate({ to: "/app/dashboard" })}
            className="w-full h-10 bg-surface text-foreground text-sm font-medium rounded-sm border border-border hover:border-navy transition-colors"
          >
            Continue with SSO
          </button>

          <p className="text-center text-xs text-muted-foreground pt-3 tracking-wide">
            Observe. Correlate. Understand. Predict. Recommend. Act.
          </p>
        </form>

        <p className="mt-6 pt-4 border-t border-border text-center text-[10px] text-muted-foreground leading-relaxed">
          Client Deployment · anonymized, representative operational data
        </p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted-foreground mb-1.5">{label}</span>
      {children}
    </label>
  );
}

export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-sm pulse-ring" />
      <svg viewBox="0 0 56 56" width={size} height={size}>
        <rect x="6" y="6" width="20" height="20" fill="#00338D" />
        <rect x="30" y="6" width="20" height="20" fill="#005EB8" />
        <rect x="6" y="30" width="20" height="20" fill="#005EB8" />
        <rect x="30" y="30" width="20" height="20" fill="#00B0A0" />
        <circle cx="40" cy="40" r="4" fill="#fff" />
      </svg>
    </div>
  );
}
