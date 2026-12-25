export type Route =
  | { name: "home" }
  | { name: "game"; id: string }
  | { name: "settings" }
  | { name: "about" };

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GAME_PATH = /^\/game\/([^/]+)$/;

export function parseHash(hash: string): Route {
  if (!hash.startsWith("#")) return { name: "home" };
  const path = hash.slice(1);

  if (path === "/") return { name: "home" };
  if (path === "/settings") return { name: "settings" };
  if (path === "/about") return { name: "about" };

  const match = GAME_PATH.exec(path);
  if (match) {
    const id = match[1] ?? "";
    if (KEBAB_ID.test(id)) return { name: "game", id };
  }

  return { name: "home" };
}
