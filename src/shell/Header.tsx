import logoDark from "../assets/brand/2-transparent-white/brainfrizz-horizontal.svg";
import logoLight from "../assets/brand/3-transparent-black/brainfrizz-horizontal.svg";
import type { Route } from "./router";
import { useSettings } from "./settings/SettingsProvider";
import { useTranslation } from "./useTranslation";

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Header({ route }: { route: Route }) {
  const { t } = useTranslation();
  const { effective, update } = useSettings();
  const isDark = effective.theme === "dark";
  const logo = isDark ? logoDark : logoLight;

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="site-header__brand" href="#/">
          <img
            className="site-header__logo"
            src={logo}
            alt={t("shell.appName")}
            width={136}
            height={44}
          />
        </a>
        <nav className="site-nav" aria-label={t("shell.nav.label")}>
          <button
            type="button"
            className="theme-toggle"
            aria-label={t(isDark ? "shell.theme.toLight" : "shell.theme.toDark")}
            onClick={() => update({ theme: isDark ? "light" : "dark" })}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>
          <a
            className="site-nav__link"
            href="#/settings"
            aria-current={route.name === "settings" ? "page" : undefined}
          >
            {t("shell.nav.settings")}
          </a>
          <a
            className="site-nav__link"
            href="#/about"
            aria-current={route.name === "about" ? "page" : undefined}
          >
            {t("shell.nav.about")}
          </a>
        </nav>
      </div>
    </header>
  );
}
