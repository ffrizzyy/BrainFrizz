import type { TranslationKey } from "../i18n";
import { CATEGORY_LABEL_KEYS } from "./categories";
import type { GameEntry } from "./registry";
import { useTranslation } from "./useTranslation";

function initialOf(title: string): string {
  const first = Array.from(title.trim())[0] ?? "?";
  return first.toUpperCase();
}

export function GameCard({ game }: { game: GameEntry }) {
  const { t } = useTranslation();
  const title = t(game.titleKey as TranslationKey);

  return (
    <li className="game-card-item">
      <a className="game-card" href={`#/game/${game.id}`}>
        <span className="game-card__monogram" aria-hidden="true">
          {initialOf(title)}
        </span>
        <div className="game-card__body">
          <h2 className="game-card__title">{title}</h2>
          <p className="game-card__category">
            {t(CATEGORY_LABEL_KEYS[game.category])}
          </p>
          <p className="game-card__description">
            {t(game.descriptionKey as TranslationKey)}
          </p>
        </div>
      </a>
    </li>
  );
}
