export const en = {
  "shell.appName": "BrainFrizz",
  "shell.docTitle.game": "{title} — BrainFrizz",
  "game.demo.title": "Ayo Demo!",
  "game.demo.description":
    "A tiny placeholder puzzle that shows how games load in BrainFrizz.",
  "game.demo.placeholder":
    "This is a placeholder game. Real puzzles will replace it soon.",
} as const;

export type Key = keyof typeof en;
