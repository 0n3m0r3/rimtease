import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";
import rimteaseBuild from "./src/integrations/rimtease-build.mjs";

function rehypeRewriteMdLinks() {
  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (node.type === "element" && node.tagName === "a" && typeof node.properties?.href === "string") {
      const href = node.properties.href;
      if (!href.startsWith("#") && !/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith("//")) {
        node.properties.href = href.replace(/\.md($|[?#])/, ".html$1");
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child);
    }
  }
  return tree => walk(tree);
}

export default defineConfig({
  outDir: "./_site",
  build: {
    format: "file",
    assets: "assets",
  },
  integrations: [preact(), rimteaseBuild()],
  markdown: {
    rehypePlugins: [rehypeRewriteMdLinks],
  },
  vite: {
    build: {
      assetsInlineLimit: 0,
    },
  },
});
