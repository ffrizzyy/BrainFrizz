import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { games } from "../games/registry";
import type { TranslationKey } from "../i18n";
import { AboutScreen } from "./AboutScreen";
import { GameScreen } from "./GameScreen";
import { Header } from "./Header";
import { HomeScreen } from "./HomeScreen";
import { parseHash, type Route } from "./router";
import { SettingsScreen } from "./SettingsScreen";
import { useTranslation } from "./useTranslation";
import "./shell.css";

const HOME_HASHES = new Set(["", "#", "#/"]);

interface LocationState {
  route: Route;
  canonical: boolean;
}

function readLocation(): LocationState {
  const hash = window.location.hash;
  const route = parseHash(hash);

  if (route.name === "game") {
    if (games.some((game) => game.id === route.id)) {
      return { route, canonical: true };
    }
    return { route: { name: "home" }, canonical: false };
  }

  if (route.name === "home" && !HOME_HASHES.has(hash)) {
    return { route: { name: "home" }, canonical: false };
  }

  return { route, canonical: true };
}

function routeKey(route: Route): string {
  return route.name === "game" ? `game/${route.id}` : route.name;
}

export function App() {
  const [location, setLocation] = useState<LocationState>(readLocation);
  const mainRef = useRef<HTMLElement>(null);
  const { route, canonical } = location;
  const { t } = useTranslation();

  useEffect(() => {
    const onHashChange = () => setLocation(readLocation());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (canonical) return;
    window.history.replaceState(null, "", "#/");
    setLocation({ route: { name: "home" }, canonical: true });
  }, [canonical]);

  const gameEntry =
    route.name === "game" ? games.find((game) => game.id === route.id) : undefined;
  const screenKey = routeKey(route);

  const pageTitle =
    route.name === "settings"
      ? t("shell.docTitle.settings")
      : route.name === "about"
        ? t("shell.docTitle.about")
        : gameEntry
          ? t("shell.docTitle.game", {
              title: t(gameEntry.titleKey as TranslationKey),
            })
          : t("shell.docTitle.home");

  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [screenKey]);

  const handleSkip = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const main = mainRef.current;
    if (!main) return;
    main.focus({ preventScroll: true });
    main.scrollIntoView();
  }, []);

  return (
    <div className="app">
      <a className="skip-link" href="#main-content" onClick={handleSkip}>
        {t("shell.skipLink")}
      </a>
      <Header route={route} />
      <main
        id="main-content"
        className="site-main"
        tabIndex={-1}
        ref={mainRef}
      >
        <div key={screenKey} className="screen-fade">
          {route.name === "home" && <HomeScreen />}
          {route.name === "game" && gameEntry && (
            <GameScreen key={gameEntry.id} entry={gameEntry} />
          )}
          {route.name === "settings" && <SettingsScreen />}
          {route.name === "about" && <AboutScreen />}
        </div>
      </main>
    </div>
  );
}
