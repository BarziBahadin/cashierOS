import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { I18nProvider } from "./i18n";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Renderer root element is missing");

window.addEventListener("error", (event) => {
  root.innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:40px;font-family:Segoe UI,sans-serif;background:#f3f1eb;color:#1d211c"><section><h1>cashierOS could not start</h1><p>${escapeHtml(event.message)}</p><p>Please restart the application. If this continues, contact the administrator.</p></section></main>`;
});

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>,
);

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>'"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        character
      ]!,
  );
}
