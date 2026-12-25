import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { id } from "../src/i18n/id";
import { t } from "../src/i18n";

describe("i18n dictionaries", () => {
  it("has exactly the same keys in EN and ID", () => {
    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort());
  });

  it("has no empty values in either language", () => {
    for (const [lang, dict] of [["en", en], ["id", id]] as const) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), `${lang}:${key}`).not.toBe("");
      }
    }
  });
});

describe("t", () => {
  it("returns the translation for the given language", () => {
    expect(t("en", "shell.appName")).toBe("BrainFrizz");
    expect(t("id", "shell.appName")).toBe("BrainFrizz");
  });

  it("interpolates {name} placeholders", () => {
    expect(t("en", "shell.docTitle.game", { title: "Ayo Demo!" })).toBe(
      "Ayo Demo! — BrainFrizz",
    );
  });

  it("leaves placeholders intact when a param is missing", () => {
    expect(t("en", "shell.docTitle.game")).toBe("{title} — BrainFrizz");
  });
});
