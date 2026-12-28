import type { ComponentType } from "react";
import type { TranslationKey } from "../i18n";
import type { UpcomingEntry } from "../games/upcoming";
import { CATEGORY_LABEL_KEYS } from "./categories";
import type { GameEntry } from "./registry";
import { useTranslation } from "./useTranslation";

function initialOf(title: string): string {
  const first = Array.from(title.trim())[0] ?? "?";
  return first.toUpperCase();
}

const MINI_BOARD_MARKS = ["X", "", "O", "", "X", "", "O", "", "X"];

function MiniBoard() {
  return (
    <span className="mini-board" aria-hidden="true">
      {MINI_BOARD_MARKS.map((mark, index) => (
        <span key={index} className="mini-board__cell">
          {mark}
        </span>
      ))}
    </span>
  );
}

function NonogramEmblem() {
  const filled = new Set([1, 2, 4, 5, 6, 7, 9, 10]);
  return (
    <svg className="ghost-emblem" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {Array.from({ length: 16 }, (_, index) => {
        const x = 3 + (index % 4) * 4.5;
        const y = 3 + Math.floor(index / 4) * 4.5;
        return filled.has(index) ? (
          <rect key={index} x={x} y={y} width="4.5" height="4.5" fill="currentColor" />
        ) : (
          <rect
            key={index}
            x={x + 0.5}
            y={y + 0.5}
            width="3.5"
            height="3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
            opacity="0.55"
          />
        );
      })}
    </svg>
  );
}

function KlondikeEmblem() {
  return (
    <svg className="ghost-emblem" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect
        x="6.5"
        y="3.5"
        width="11"
        height="17"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M12 7.5l3.25 4.75L12 17l-3.25-4.75Z" fill="currentColor" />
    </svg>
  );
}

function CrosswordEmblem() {
  return (
    <svg className="ghost-emblem" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M4 4h16v16H4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M4 4h5.33v5.33H4ZM14.67 4H20v5.33h-5.33ZM9.33 9.33h5.33v5.33H9.33ZM4 14.67h5.33V20H4ZM14.67 14.67H20V20h-5.33Z" fill="currentColor" />
    </svg>
  );
}

function JigsawEmblem() {
  return (
    <svg className="ghost-emblem" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M5 5h4.25a1.75 1.75 0 1 1 3.5 0H17v4.25a1.75 1.75 0 1 0 0 3.5V17h-4.25a1.75 1.75 0 1 1-3.5 0H5v-4.25a1.75 1.75 0 1 0 0-3.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const GHOST_EMBLEMS: Record<string, ComponentType> = {
  nonogram: NonogramEmblem,
  klondike: KlondikeEmblem,
  crossword: CrosswordEmblem,
  jigsaw: JigsawEmblem,
};

export function GameCard({ game }: { game: GameEntry }) {
  const { t } = useTranslation();
  const title = t(game.titleKey as TranslationKey);

  return (
    <li className="game-card-item">
      <a className="game-card" href={`#/game/${game.id}`}>
        <span className="game-card__emblem" aria-hidden="true">
          {game.id === "tic-tac-toe" ? (
            <MiniBoard />
          ) : game.id === "nonogram" ? (
            <NonogramEmblem />
          ) : (
            <span className="game-card__monogram">{initialOf(title)}</span>
          )}
        </span>
        <span className="game-card__category">
          {t(CATEGORY_LABEL_KEYS[game.category])}
        </span>
        <h2 className="game-card__title">{title}</h2>
        <p className="game-card__description">
          {t(game.descriptionKey as TranslationKey)}
        </p>
        <span className="game-card__play" aria-hidden="true">
          {t("shell.play")}
        </span>
      </a>
    </li>
  );
}

export function GhostCard({ entry }: { entry: UpcomingEntry }) {
  const { t } = useTranslation();
  const title = t(entry.titleKey);
  const titleId = `ghost-title-${entry.id}`;
  const Emblem = GHOST_EMBLEMS[entry.id];

  return (
    <li className="ghost-card-item">
      <article className="ghost-card" aria-labelledby={titleId}>
        <span className="ghost-card__emblem" aria-hidden="true">
          {Emblem ? (
            <Emblem />
          ) : (
            <span className="ghost-card__monogram">{initialOf(title)}</span>
          )}
        </span>
        <span className="ghost-card__sticker">{t("shell.comingSoon")}</span>
        <h2 className="ghost-card__title" id={titleId}>
          {title}
        </h2>
        <p className="ghost-card__description">{t(entry.descriptionKey)}</p>
      </article>
    </li>
  );
}
