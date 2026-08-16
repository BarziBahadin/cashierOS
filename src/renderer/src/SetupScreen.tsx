import { useState, type FormEvent } from "react";
import { errorMessage } from "./lib";
import { Logo } from "./Logo";
import { LanguageToggle, useI18n } from "./i18n";

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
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
      <div className="auth-language-toggle">
        <LanguageToggle />
      </div>
      <section className="setup-card">
        <Logo className="setup-logo" />
        <p className="eyebrow">{t("FIRST RUN")}</p>
        <h1>{t("Welcome to cashierOS")}</h1>
        <p className="muted">
          {t(
            "Set up the restaurant and first administrator. Everything stays on this computer.",
          )}
        </p>
        <form onSubmit={submit} className="form-grid">
          <label>
            {t("Restaurant name")}
            <input
              name="restaurant"
              required
              autoFocus
              placeholder={t("Restaurant name")}
            />
          </label>
          <label>
            {t("Your name")}
            <input
              name="displayName"
              required
              placeholder={t("Manager name")}
            />
          </label>
          <label>
            {t("Admin username")}
            <input
              name="username"
              required
              minLength={3}
              autoComplete="username"
              placeholder="admin"
            />
          </label>
          <label>
            {t("Admin password")}
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder={t("At least 8 characters")}
            />
          </label>
          <label>
            {t("Currency")}
            <select name="currency" defaultValue="IQD">
              <option value="IQD">{t("IQD — Iraqi dinar")}</option>
            </select>
          </label>
          <label>
            {t("Service charge (%)")}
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
            {t(busy ? "Creating secure database…" : "Complete setup")}
          </button>
        </form>
      </section>
    </main>
  );
}
