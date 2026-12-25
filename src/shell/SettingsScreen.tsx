import { useState, useSyncExternalStore } from "react";
import type { Language, TranslationKey } from "../i18n";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import type { Theme } from "./settings/store";
import { useSettings } from "./settings/SettingsProvider";
import { useTranslation } from "./useTranslation";
import "./settings.css";

const LANGUAGE_OPTIONS: ReadonlyArray<{ code: Language; label: string }> = [
  { code: "en", label: "English" },
  { code: "id", label: "Bahasa Indonesia" },
];

const THEME_OPTIONS: ReadonlyArray<{ value: Theme; labelKey: TranslationKey }> = [
  { value: "system", labelKey: "shell.settings.theme.system" },
  { value: "light", labelKey: "shell.settings.theme.light" },
  { value: "dark", labelKey: "shell.settings.theme.dark" },
];

const REDUCE_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeOsReducedMotion(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => undefined;
  }
  const query = window.matchMedia(REDUCE_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getOsReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(REDUCE_MOTION_QUERY).matches;
}

function useOsReducedMotion(): boolean {
  return useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, getOsReducedMotion);
}

export function SettingsScreen() {
  const { t } = useTranslation();
  const { settings, effective, update, reset } = useSettings();
  const osReducedMotion = useOsReducedMotion();
  const [confirmingReset, setConfirmingReset] = useState(false);

  return (
    <div className="settings">
      <h1 className="screen-title" tabIndex={-1}>
        {t("shell.settings.title")}
      </h1>

      <fieldset className="settings-group">
        <legend className="settings-group__legend">{t("shell.settings.language")}</legend>
        <div className="settings-group__options">
          {LANGUAGE_OPTIONS.map((option) => (
            <label key={option.code} className="option">
              <input
                type="radio"
                name="settings-language"
                value={option.code}
                checked={settings.language === option.code}
                onChange={() => update({ language: option.code })}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend className="settings-group__legend">{t("shell.settings.theme")}</legend>
        <div className="settings-group__options">
          {THEME_OPTIONS.map((option) => (
            <label key={option.value} className="option">
              <input
                type="radio"
                name="settings-theme"
                value={option.value}
                checked={settings.theme === option.value}
                onChange={() => update({ theme: option.value })}
              />
              <span>{t(option.labelKey)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="settings-group">
        <legend className="settings-group__legend">{t("shell.settings.behavior")}</legend>
        <div className="settings-group__toggles">
          <div className="toggle-row">
            <label className="toggle">
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(event) => update({ highContrast: event.target.checked })}
              />
              <span>{t("shell.settings.highContrast")}</span>
            </label>
          </div>

          <div className="toggle-row">
            <label className={osReducedMotion ? "toggle toggle--disabled" : "toggle"}>
              <input
                type="checkbox"
                checked={effective.reducedMotion}
                disabled={osReducedMotion}
                aria-describedby={osReducedMotion ? "reduced-motion-hint" : undefined}
                onChange={(event) => update({ reducedMotion: event.target.checked })}
              />
              <span>{t("shell.settings.reducedMotion")}</span>
            </label>
            {osReducedMotion && (
              <p id="reduced-motion-hint" className="settings-hint">
                {t("shell.settings.reducedMotionHint")}
              </p>
            )}
          </div>

          <div className="toggle-row">
            <label className="toggle">
              <input
                type="checkbox"
                checked={settings.sound}
                aria-describedby="sound-hint"
                onChange={(event) => update({ sound: event.target.checked })}
              />
              <span>{t("shell.settings.sound")}</span>
            </label>
            <p id="sound-hint" className="settings-hint">
              {t("shell.settings.soundHint")}
            </p>
          </div>
        </div>
      </fieldset>

      <div className="settings__footer">
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => setConfirmingReset(true)}
        >
          {t("shell.settings.reset")}
        </button>
      </div>

      <ConfirmDialog
        open={confirmingReset}
        title={t("shell.settings.resetConfirmTitle")}
        body={t("shell.settings.resetConfirmBody")}
        cancelLabel={t("shell.settings.resetCancel")}
        confirmLabel={t("shell.settings.resetConfirmAction")}
        onCancel={() => setConfirmingReset(false)}
        onConfirm={() => {
          reset();
          setConfirmingReset(false);
        }}
      />
    </div>
  );
}
