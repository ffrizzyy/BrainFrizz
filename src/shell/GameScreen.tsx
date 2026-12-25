import { useEffect, useState, type ComponentType } from "react";
import type { TranslationKey } from "../i18n";
import { Spinner } from "../ui/Spinner";
import type { GameEntry } from "./registry";
import { useTranslation } from "./useTranslation";
import "./game-screen.css";

type LoadState =
  | { status: "loading" }
  | { status: "loaded"; Component: ComponentType }
  | { status: "error" };

function BackIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M10 3.5 5.5 8l4.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BackLink() {
  const { t } = useTranslation();
  return (
    <a className="back-link" href="#/">
      <BackIcon />
      <span>{t("shell.backToCatalog")}</span>
    </a>
  );
}

export function GameScreen({ entry }: { entry: GameEntry }) {
  const { t } = useTranslation();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const load = entry.load;
  const title = t(entry.titleKey as TranslationKey);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    load()
      .then((mod) => {
        if (cancelled) return;
        setState({ status: "loaded", Component: mod.default });
      })
      .catch(() => {
        if (cancelled) return;
        setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <section className="game-screen" aria-labelledby="game-screen-title">
      <BackLink />
      <h1 id="game-screen-title" className="screen-title" tabIndex={-1}>
        {title}
      </h1>

      {state.status === "loading" && (
        <div className="game-screen__status" role="status">
          <Spinner />
          <p>{t("shell.loading")}</p>
        </div>
      )}

      {state.status === "error" && (
        <div className="game-screen__error" role="alert">
          <h2 className="game-screen__error-title">{t("shell.loadError.title")}</h2>
          <p className="game-screen__error-body">{t("shell.loadError.body")}</p>
          <div className="game-screen__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                // Browsers memoize a failed dynamic import for the document's
                // lifetime, so re-calling load() cannot refetch; reloading the
                // same hash URL re-runs it.
                window.location.reload();
              }}
            >
              {t("shell.retry")}
            </button>
            <BackLink />
          </div>
        </div>
      )}

      {state.status === "loaded" && <state.Component />}
    </section>
  );
}
