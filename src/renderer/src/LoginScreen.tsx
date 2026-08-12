import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import type { SessionUser } from "../../shared/domain";
import { errorMessage } from "./lib";
import { Logo } from "./Logo";

export function LoginScreen({
  restaurant,
  onLogin,
}: {
  restaurant: string;
  onLogin: (token: string, user: SessionUser) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const result = await window.cashierOS.login({
        username: String(data.get("username")),
        secret: String(data.get("secret")),
      });
      onLogin(result.token, result.user);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section className="login-copy">
        <div className="brand">
          <Logo />
          <b>cashierOS</b>
        </div>
        <p className="eyebrow">OFFLINE RESTAURANT SYSTEM</p>
        <h1>
          Fast service.
          <br />
          Clear numbers.
        </h1>
        <p>
          Orders, stock, cash and printers—working together even when the
          internet does not.
        </p>
        <div className="offline-pill">
          <i /> Local system ready
        </div>
      </section>
      <section className="login-panel">
        <form onSubmit={submit}>
          <p className="eyebrow">{restaurant}</p>
          <h2>Sign in</h2>
          <label>
            Username
            <input name="username" required autoFocus autoComplete="username" />
          </label>
          <label>
            Password or PIN
            <input
              name="secret"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary wide" disabled={busy}>
            {busy ? "Checking…" : "Open cashierOS"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
        <p className="local-note">Your data never leaves this device.</p>
      </section>
    </main>
  );
}
