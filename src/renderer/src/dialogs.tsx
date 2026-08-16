import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, CheckCircle2, HelpCircle, X } from "lucide-react";
import { translate } from "./i18n";

type DialogKind = "prompt" | "confirm" | "alert";

function showDialog(
  kind: DialogKind,
  message: string,
  defaultValue = "",
): Promise<string | boolean | null> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    host.className = "app-dialog-host";
    document.body.append(host);
    const root = createRoot(host);
    const finish = (value: string | boolean | null) => {
      root.unmount();
      host.remove();
      resolve(value);
    };
    root.render(
      <AppDialog
        kind={kind}
        message={message}
        defaultValue={defaultValue}
        onFinish={finish}
      />,
    );
  });
}

function AppDialog({
  kind,
  message,
  defaultValue,
  onFinish,
}: {
  kind: DialogKind;
  message: string;
  defaultValue: string;
  onFinish: (value: string | boolean | null) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const isError = kind === "alert" && /error|failed|invalid/i.test(message);
  const Icon = isError
    ? AlertTriangle
    : kind === "alert"
      ? CheckCircle2
      : HelpCircle;
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onFinish(kind === "confirm" ? false : null);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [kind, onFinish]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFinish(kind === "prompt" ? value : true);
  }
  const lowerMessage = message.toLowerCase();
  const inputType =
    lowerMessage.includes("password") ||
    lowerMessage.includes("pin") ||
    lowerMessage.includes("secret")
      ? "password"
      : lowerMessage.includes("date (yyyy-mm-dd)")
        ? "date"
        : "text";
  return (
    <div className="modal-backdrop app-dialog-backdrop">
      <section className="app-dialog" role="dialog" aria-modal="true">
        <header>
          <span className={`dialog-icon ${isError ? "danger" : ""}`}>
            <Icon size={22} aria-hidden="true" />
          </span>
          <button
            className="icon-button"
            onClick={() => onFinish(kind === "confirm" ? false : null)}
            aria-label="Close dialog"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <form onSubmit={submit}>
          <p>{translate(message)}</p>
          {kind === "prompt" && (
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              type={inputType}
              autoFocus
            />
          )}
          <div className="dialog-actions">
            {kind !== "alert" && (
              <button
                type="button"
                onClick={() => onFinish(kind === "confirm" ? false : null)}
              >
                {translate("Cancel")}
              </button>
            )}
            <button className="primary">
              {translate(kind === "confirm" ? "Confirm" : "OK")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export async function appPrompt(message: string, defaultValue = "") {
  return (await showDialog("prompt", message, defaultValue)) as string | null;
}

export async function appConfirm(message: string) {
  return (await showDialog("confirm", message)) as boolean;
}

export async function appAlert(message: string) {
  await showDialog("alert", message);
}
