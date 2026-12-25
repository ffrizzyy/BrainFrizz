import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import type { Plugin, Rollup } from "vite";

const PUBLIC_PRECACHE = [
  "./manifest.webmanifest",
  "./favicon.ico",
  "./favicon.svg",
  "./favicon-16.png",
  "./favicon-32.png",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
];

const SW_TEMPLATE_URL = new URL("./sw-template.js", import.meta.url);

function collectShellChunks(bundle: Rollup.OutputBundle): Rollup.OutputChunk[] {
  const entry = Object.values(bundle).find(
    (item): item is Rollup.OutputChunk => item.type === "chunk" && item.isEntry,
  );
  if (!entry) return [];

  const seen = new Set<string>();
  const queue = [entry];
  const chunks: Rollup.OutputChunk[] = [];

  while (queue.length > 0) {
    const chunk = queue.shift();
    if (!chunk || seen.has(chunk.fileName)) continue;
    seen.add(chunk.fileName);
    chunks.push(chunk);
    for (const fileName of chunk.imports) {
      const imported = bundle[fileName];
      if (imported?.type === "chunk") queue.push(imported);
    }
  }

  return chunks;
}

function collectCssUrlAssets(
  cssFileName: string,
  bundle: Rollup.OutputBundle,
): string[] {
  const css = bundle[cssFileName];
  if (css?.type !== "asset") return [];
  const text =
    typeof css.source === "string"
      ? css.source
      : new TextDecoder().decode(css.source);

  const found: string[] = [];
  for (const match of text.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) {
    const url = match[2];
    if (!url || url.startsWith("data:") || url.startsWith("/")) continue;
    const resolved = posix.normalize(posix.join(posix.dirname(cssFileName), url));
    if (bundle[resolved]?.type === "asset") found.push(`./${resolved}`);
  }
  return found;
}

export function serviceWorkerPlugin(): Plugin {
  return {
    name: "brainfrizz-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const files = new Set<string>(["./index.html", ...PUBLIC_PRECACHE]);

      for (const chunk of collectShellChunks(bundle)) {
        files.add(`./${chunk.fileName}`);
        for (const css of chunk.viteMetadata?.importedCss ?? []) {
          files.add(`./${css}`);
          for (const asset of collectCssUrlAssets(css, bundle)) files.add(asset);
        }
        for (const asset of chunk.viteMetadata?.importedAssets ?? []) {
          files.add(`./${asset}`);
        }
      }

      const precache = [...files].sort();
      const version = createHash("sha256")
        .update(JSON.stringify(precache))
        .digest("hex")
        .slice(0, 8);
      const source = readFileSync(SW_TEMPLATE_URL, "utf8")
        .replace('"__VERSION__"', JSON.stringify(version))
        .replace("__PRECACHE__", JSON.stringify(precache, null, 2));

      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
