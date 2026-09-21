import { CashDrawerIcon } from "./CashDrawerIcon";
import { useEffect, useState } from "react";
import {
  ChartColumn,
  DatabaseBackup,
  LayoutDashboard,
  LogOut,
  PackageOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  ReceiptText,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { BootstrapState, SessionUser } from "../../shared/domain";
import { SetupScreen } from "./SetupScreen";
import { LoginScreen } from "./LoginScreen";
import { PosScreen } from "./PosScreen";
import { MenuAdmin } from "./MenuAdmin";
import { AdminScreens, type AdminScreen } from "./AdminScreens";
import { Logo } from "./Logo";
import { LanguageToggle, useI18n } from "./i18n";

type Screen = "pos" | "menu" | AdminScreen;
const adminNavigation: Array<{
  screen: Screen;
  label: string;
  permission: string;
}> = [
  { screen: "dashboard", label: "Dashboard", permission: "accounting.manage" },
  { screen: "pos", label: "POS", permission: "pos.use" },
  { screen: "orders", label: "Orders", permission: "orders.read" },
  { screen: "menu", label: "Menu", permission: "menu.manage" },
  { screen: "inventory", label: "Inventory", permission: "inventory.manage" },
  {
    screen: "reports",
    label: "Reports & Accounting",
    permission: "reports.read",
  },
  { screen: "shift", label: "Cash Drawer", permission: "shifts.use" },
  { screen: "users", label: "Users", permission: "users.manage" },
  { screen: "printers", label: "Printers", permission: "printers.manage" },
  { screen: "systemLogs", label: "System Logs", permission: "logs.read" },
  { screen: "auditLogs", label: "Audit Logs", permission: "audit.read" },
  { screen: "backup", label: "Backup & Restore", permission: "backup.manage" },
  { screen: "settings", label: "Settings", permission: "settings.manage" },
];
const cashierNavigation = adminNavigation.filter((x) =>
  ["pos", "orders", "shift"].includes(x.screen),
);

export function App() {
  const { t } = useI18n();
  const [bootstrap, setBootstrap] = useState<BootstrapState | null>(null);
  const [startupError, setStartupError] = useState("");
  const [session, setSession] = useState<{
    token: string;
    user: SessionUser;
  } | null>(null);
  const [screen, setScreen] = useState<Screen>("pos");
  const [menuVersion, setMenuVersion] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem("cashierOS.sidebarCollapsed") === "true",
  );
  useEffect(() => {
    if (!window.cashierOS) {
      console.error(
        "[cashierOS:renderer] window.cashierOS is missing; the preload API was not injected",
      );
      setStartupError(t("The secure desktop connection did not load."));
      return;
    }
    void window.cashierOS
      .bootstrap()
      .then(setBootstrap)
      .catch((e) =>
        setStartupError(e instanceof Error ? e.message : String(e)),
      );
  }, []);
  useEffect(() => {
    if (!session) return;
    const capture = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest("button");
      if (!button) return;
      const id = (button.dataset.buttonId || button.textContent || "button")
        .trim()
        .slice(0, 80);
      void window.cashierOS.logInteraction(session.token, {
        eventType: "BUTTON_CLICKED",
        module: String(screen).toUpperCase(),
        action: "click",
        screen: String(screen),
        buttonId: id,
      });
    };
    document.addEventListener("click", capture);
    return () => document.removeEventListener("click", capture);
  }, [session, screen]);
  useEffect(() => {
    if (session)
      void window.cashierOS.logInteraction(session.token, {
        eventType: "SCREEN_OPENED",
        module: String(screen).toUpperCase(),
        action: "open",
        screen: String(screen),
      });
  }, [session, screen]);
  if (startupError)
    return (
      <main className="loading">
        <section>
          <h1>{t("cashierOS could not start")}</h1>
          <p>{startupError}</p>
          <p className="muted">
            {t(
              "Restart the application. If the problem continues, contact the administrator.",
            )}
          </p>
        </section>
      </main>
    );
  if (!bootstrap)
    return <main className="loading">{t("Starting cashierOS…")}</main>;
  if (bootstrap.setupRequired)
    return (
      <SetupScreen
        onDone={() =>
          void window.cashierOS
            .bootstrap()
            .then(setBootstrap)
            .catch((e) => setStartupError(String(e)))
        }
      />
    );
  if (!session)
    return (
      <LoginScreen
        restaurant={bootstrap.restaurantName}
        onLogin={(token, user) => {
          setSession({ token, user });
          setScreen(user.role === "ADMIN" ? "dashboard" : "pos");
        }}
      />
    );
  const navigation = (
    session.user.role === "ADMIN" ? adminNavigation : cashierNavigation
  ).filter(
    (x) =>
      session.user.permissions.includes(x.permission) ||
      (x.screen === "reports" &&
        session.user.permissions.includes("accounting.manage")),
  );
  async function logout() {
    await window.cashierOS.logout(session!.token);
    setSession(null);
  }
  return (
    <div className={`app-frame ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="app-sidebar">
        <div className="brand">
          <Logo />
          <b>cashierOS</b>
          <button
            className="sidebar-toggle"
            onClick={() =>
              setSidebarCollapsed((collapsed) => {
                window.localStorage.setItem(
                  "cashierOS.sidebarCollapsed",
                  String(!collapsed),
                );
                return !collapsed;
              })
            }
            title={t(sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar")}
            aria-label={t(
              sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar",
            )}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        <nav>
          {navigation.map((item) => (
            <NavigationButton
              key={item.screen}
              item={item}
              selected={screen === item.screen}
              onSelect={() => setScreen(item.screen)}
            />
          ))}
        </nav>
        <LanguageToggle compact={sidebarCollapsed} />
        <div className="sidebar-user">
          <span className="avatar">
            {session.user.displayName.slice(0, 1).toUpperCase()}
          </span>
          <span>
            <b>{session.user.displayName}</b>
            <small>{t(session.user.role)}</small>
          </span>
          <button
            onClick={logout}
            title={t("Log out")}
            aria-label={t("Log out")}
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </aside>
      <main className="app-content">
        {screen === "pos" ? (
          <PosScreen
            key={menuVersion}
            token={session.token}
            restaurant={bootstrap.restaurantName}
          />
        ) : screen === "menu" ? (
          <MenuAdmin
            token={session.token}
            onChanged={() => setMenuVersion((x) => x + 1)}
          />
        ) : (
          <AdminScreens
            screen={screen}
            token={session.token}
            isAdmin={session.user.role === "ADMIN"}
            canUseDrawers={session.user.permissions.includes("shifts.use")}
            canManageAccounting={session.user.permissions.includes(
              "accounting.manage",
            )}
            restaurant={bootstrap.restaurantName}
          />
        )}
      </main>
    </div>
  );
}

const navigationIcons: Record<Screen, LucideIcon> = {
  dashboard: LayoutDashboard,
  pos: ShoppingCart,
  orders: ReceiptText,
  menu: UtensilsCrossed,
  inventory: PackageOpen,
  reports: ChartColumn,
  shift: CashDrawerIcon,
  users: UsersRound,
  printers: Printer,
  systemLogs: ScrollText,
  auditLogs: ShieldCheck,
  backup: DatabaseBackup,
  settings: Settings,
};

function NavigationButton({
  item,
  selected,
  onSelect,
}: {
  item: (typeof adminNavigation)[number];
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  const Icon = navigationIcons[item.screen];
  return (
    <button
      className={selected ? "selected" : ""}
      onClick={onSelect}
      title={t(item.label)}
    >
      <span className="nav-icon">
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="nav-label">{t(item.label)}</span>
    </button>
  );
}
