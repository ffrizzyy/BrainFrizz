import logoDark from "../assets/brand/2-transparent-white/brainfrizz-horizontal.svg";
import logoLight from "../assets/brand/3-transparent-black/brainfrizz-horizontal.svg";
import type { Route } from "./router";
import { useSettings } from "./settings/SettingsProvider";
import { useTranslation } from "./useTranslation";

export function Header({ route }: { route: Route }) {
  const { t } = useTranslation();
  const { effective } = useSettings();
  const logo = effective.theme === "dark" ? logoDark : logoLight;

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
