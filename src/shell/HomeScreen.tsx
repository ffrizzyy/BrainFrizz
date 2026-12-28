import { useState } from "react";
import { games } from "../games/registry";
import { upcoming } from "../games/upcoming";
import { CategoryTabs } from "./CategoryTabs";
import { GameCard, GhostCard } from "./GameCard";
import type { CategoryFilter } from "./categories";
import { useTranslation } from "./useTranslation";
import "./home.css";

export function HomeScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<CategoryFilter>("all");

  const visibleGames =
    filter === "all" ? games : games.filter((game) => game.category === filter);
  const visibleUpcoming =
    filter === "all"
      ? upcoming
      : upcoming.filter((entry) => entry.category === filter);
  const hasTiles = visibleGames.length + visibleUpcoming.length > 0;

  return (
    <div className="home">
      <div className="home__masthead">
        <p className="kicker">{t("shell.home.kicker")}</p>
        <h1 className="home__title" tabIndex={-1}>
          {t("shell.appName")}
        </h1>
        <p className="home__tagline">{t("shell.tagline")}</p>
      </div>

      <CategoryTabs selected={filter} onSelect={setFilter} />

      {hasTiles ? (
        <ul className="game-grid">
          {visibleGames.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
          {visibleUpcoming.map((entry) => (
            <GhostCard key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <p className="home__empty">{t("shell.home.empty")}</p>
      )}
    </div>
  );
}
