import { useAppStore } from "@/store/appStore";
import type { Route, Theme } from "@/store/types";
import "./NavBar.css";

const TABS: { id: Route; label: string }[] = [
  { id: "main", label: "Основное" },
  { id: "gallery", label: "Галерея" },
  { id: "logs", label: "Логи" },
];

export function NavBar() {
  const route = useAppStore((s) => s.route);
  const theme = useAppStore((s) => s.theme);
  const setRoute = useAppStore((s) => s.setRoute);
  const setTheme = useAppStore((s) => s.setTheme);

  return (
    <header className="navbar">
      <nav className="navbar__tabs" aria-label="Экраны">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={
              route === tab.id ? "navbar__tab navbar__tab--active" : "navbar__tab"
            }
            onClick={() => setRoute(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <div className="navbar__theme" role="group" aria-label="Тема">
        {(["light", "dark"] as Theme[]).map((value) => (
          <button
            key={value}
            type="button"
            className={
              theme === value
                ? "navbar__theme-btn navbar__theme-btn--active"
                : "navbar__theme-btn"
            }
            onClick={() => setTheme(value)}
          >
            {value === "light" ? "Светлая" : "Тёмная"}
          </button>
        ))}
      </div>
    </header>
  );
}
