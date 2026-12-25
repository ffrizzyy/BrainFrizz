import { describe, expect, it } from "vitest";
import { parseHash } from "../src/shell/router";

describe("parseHash", () => {
  it("maps empty and root hashes to home", () => {
    expect(parseHash("")).toEqual({ name: "home" });
    expect(parseHash("#")).toEqual({ name: "home" });
    expect(parseHash("#/")).toEqual({ name: "home" });
  });

  it("maps the settings and about routes", () => {
    expect(parseHash("#/settings")).toEqual({ name: "settings" });
    expect(parseHash("#/about")).toEqual({ name: "about" });
  });

  it("maps game routes with kebab-case ids", () => {
    expect(parseHash("#/game/demo")).toEqual({ name: "game", id: "demo" });
    expect(parseHash("#/game/tic-tac-toe")).toEqual({ name: "game", id: "tic-tac-toe" });
    expect(parseHash("#/game/klondike-2")).toEqual({ name: "game", id: "klondike-2" });
  });

  it("maps unknown paths to home", () => {
    expect(parseHash("#/nope")).toEqual({ name: "home" });
    expect(parseHash("#/settings/extra")).toEqual({ name: "home" });
    expect(parseHash("#/settings?x=1")).toEqual({ name: "home" });
    expect(parseHash("#//settings")).toEqual({ name: "home" });
  });

  it("maps malformed game hashes to home", () => {
    expect(parseHash("#/game")).toEqual({ name: "home" });
    expect(parseHash("#/game/")).toEqual({ name: "home" });
    expect(parseHash("#/game/Demo")).toEqual({ name: "home" });
    expect(parseHash("#/game/demo/x")).toEqual({ name: "home" });
    expect(parseHash("#/game/-demo")).toEqual({ name: "home" });
    expect(parseHash("#/game/demo-")).toEqual({ name: "home" });
    expect(parseHash("#/game/de mo")).toEqual({ name: "home" });
    expect(parseHash("#/game/de_mo")).toEqual({ name: "home" });
    expect(parseHash("#game/demo")).toEqual({ name: "home" });
  });

  it("treats hashes with leading/trailing junk as home", () => {
    expect(parseHash("not-a-hash")).toEqual({ name: "home" });
    expect(parseHash("#/game/demo?x=1")).toEqual({ name: "home" });
    expect(parseHash("#/game/demo#again")).toEqual({ name: "home" });
  });
});
