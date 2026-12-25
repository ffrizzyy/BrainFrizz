import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { settingsStore } from "./instance";
import { playBlip } from "./blip";
import type { EffectiveSettings, Settings, SettingsSnapshot } from "./store";

function applyDocumentSettings(snapshot: SettingsSnapshot): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.lang = snapshot.settings.language;
  root.dataset.theme = snapshot.effective.theme;
  if (snapshot.settings.highContrast) {
    root.dataset.contrast = "high";
  } else {
    delete root.dataset.contrast;
  }
  if (snapshot.effective.reducedMotion) {
    root.dataset.reducedMotion = "true";
  } else {
    delete root.dataset.reducedMotion;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.getSnapshot,
    settingsStore.getSnapshot,
  );

  useLayoutEffect(() => {
    applyDocumentSettings(snapshot);
  }, [snapshot]);

  return <>{children}</>;
}

export interface UseSettingsResult {
  settings: Settings;
  effective: EffectiveSettings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export function useSettings(): UseSettingsResult {
  const snapshot = useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.getSnapshot,
    settingsStore.getSnapshot,
  );

  const update = useCallback((patch: Partial<Settings>) => {
    const wasSoundOn = settingsStore.get().sound;
    settingsStore.update(patch);
    if (patch.sound === true && !wasSoundOn) {
      playBlip();
    }
  }, []);

  const reset = useCallback(() => {
    settingsStore.reset();
  }, []);

  return useMemo(
    () => ({
      settings: snapshot.settings,
      effective: snapshot.effective,
      update,
      reset,
    }),
    [snapshot, update, reset],
  );
}
