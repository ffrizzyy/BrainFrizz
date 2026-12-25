import { useState } from "react";
import { games } from "../games/registry";
import { CategoryChips } from "./CategoryChips";
import { GameCard } from "./GameCard";
import type { CategoryFilter } from "./categories";
import { useTranslation } from "./useTranslation";
import "./home.css";

export function HomeScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<CategoryFilter>("all");

  const visible =
    filter === "all" ? games : games.filter((game) => game.category === filter);

  return (
    <div className="home">
      <div className="home__intro">
        <h1 className="home__title" tabIndex={-1}>
          {t("shell.appName")}
        </h1>
        <p className="home__tagline">{t("shell.tagline")}</p>
      </div>

      <CategoryChips selected={filter} onSelect={setFilter} />

      {visible.length > 0 ? (
        <ul className="game-grid">
          {visible.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </ul>
      ) : (
        <p className="home__empty">{t("shell.home.empty")}</p>
      )}
    </div>
  );
}
