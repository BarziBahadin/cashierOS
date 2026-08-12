import { useState, type FormEvent } from "react";
import { errorMessage } from "./lib";
import { Logo } from "./Logo";

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      await window.cashierOS.setup({
        restaurantName: String(data.get("restaurant")),
        currency: String(data.get("currency")) as "IQD",
        displayName: String(data.get("displayName")),
        username: String(data.get("username")),
        password: String(data.get("password")),
        serviceBasisPoints: Math.round(Number(data.get("service")) * 100),
      });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="welcome">
      <section className="setup-card">
        <Logo className="setup-logo" />
        <p className="eyebrow">FIRST RUN</p>
        <h1>Welcome to cashierOS</h1>
        <p className="muted">
          Set up the restaurant and first administrator. Everything stays on
          this computer.
        </p>
        <form onSubmit={submit} className="form-grid">
          <label>
            Restaurant name
            <input
              name="restaurant"
              required
              autoFocus
              placeholder="Restaurant name"
            />
          </label>
          <label>
            Your name
            <input name="displayName" required placeholder="Manager name" />
          </label>
          <label>
            Admin username
            <input
              name="username"
              required
              minLength={3}
              autoComplete="username"
              placeholder="admin"
            />
          </label>
          <label>
            Admin password
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          </label>
          <label>
            Currency
            <select name="currency" defaultValue="IQD">
              <option value="IQD">IQD — Iraqi dinar</option>
            </select>
          </label>
          <label>
            Service charge (%)
            <input
              name="service"
              type="number"
              min="0"
              max="100"
              step="0.01"
              defaultValue="10"
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary wide" disabled={busy}>
            {busy ? "Creating secure database…" : "Complete setup"}
          </button>
        </form>
      </section>
    </main>
  );
}
