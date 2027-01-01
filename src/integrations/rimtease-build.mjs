import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
  ".json": "application/json",
};

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else if (entry.isFile()) results.push(full);
  }
  return results;
}

function relPrefixForFile(siteDir, filePath) {
  const relDir = path.dirname(path.relative(siteDir, filePath));
  if (!relDir || relDir === ".") return "";
  const depth = relDir.split(path.sep).filter(Boolean).length;
  return "../".repeat(depth);
}

function rewriteMdHref(rawUrl) {
  if (!rawUrl || rawUrl.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(rawUrl) || rawUrl.startsWith("//")) {
    return rawUrl;
  }
  return rawUrl.replace(/\.md($|[?#])/, ".html$1");
}

function rewriteHtmlFile(siteDir, filePath) {
  const prefix = relPrefixForFile(siteDir, filePath);
  let html = fs.readFileSync(filePath, "utf8");

  // 1. Rewrite root-relative /assets/... attributes.
  //    ES module dynamic import() in <astro-island> requires a leading "./" or "../" (never a bare specifier).
  const modPrefix = prefix || "./";
  html = html.replace(
    /\b(component-url|renderer-url)=(["'])\/assets\//g,
    (_m, attr, quote) => `${attr}=${quote}${modPrefix}assets/`
  );
  html = html.replace(
    /\b(href|src)=(["'])\/assets\//g,
    (_m, attr, quote) => `${attr}=${quote}${prefix}assets/`
  );

  // 2. Rewrite inline CSS url(/assets/...) if present
  html = html.replace(/url\((["']?)\/assets\//g, (_m, q) => `url(${q}${prefix}assets/`);

  // 3. Rewrite relative *.md links (both Markdown-rendered and raw HTML anchors) to *.html
  html = html.replace(/\bhref=(["'])([^"']+)\1/g, (_m, quote, url) => {
    const rewritten = rewriteMdHref(url);
    return `href=${quote}${rewritten}${quote}`;
  });

  // 4. Rewrite any root-relative /images/ or /public/ URLs (defensive safety)
  html = html.replace(
    /\b(href|src)=(["'])\/(images|public)\//g,
    (_m, attr, quote, folder) => `${attr}=${quote}${prefix}${folder}/`
  );

  // 5. Rewrite Astro island module paths embedded inside inline <script> if any
  html = html.replace(/"\/assets\//g, `"${prefix}assets/`);

  fs.writeFileSync(filePath, html, "utf8");
}

export default function rimteaseBuild() {
  return {
    name: "rimtease-build",
    hooks: {
      "astro:config:setup"({ updateConfig }) {
        const rootDir = process.cwd();
        const imagesDir = path.join(rootDir, "images");
        const packsPath = path.join(rootDir, "src", "data", "packs.json");

        updateConfig({
          vite: {
            plugins: [
              {
                name: "rimtease-dev-static",
                configureServer(server) {
                  server.middlewares.use((req, res, next) => {
                    const urlPath = (req.url || "").split("?")[0];
                    if (urlPath === "/public/packs.json" && fs.existsSync(packsPath)) {
                      res.setHeader("Content-Type", "application/json; charset=utf-8");
                      fs.createReadStream(packsPath).pipe(res);
                      return;
                    }
                    if (urlPath.startsWith("/images/")) {
                      const rel = decodeURIComponent(urlPath.slice("/images/".length));
                      const target = path.resolve(imagesDir, rel);
                      if (target.startsWith(imagesDir + path.sep) && fs.existsSync(target) && fs.statSync(target).isFile()) {
                        const ext = path.extname(target).toLowerCase();
                        res.setHeader("Content-Type", MIME_BY_EXT[ext] || "application/octet-stream");
                        fs.createReadStream(target).pipe(res);
                        return;
                      }
                    }
                    next();
                  });
                },
              },
            ],
          },
        });
      },
      "astro:build:done"({ dir, logger }) {
        const siteDir = fileURLToPath(dir);
        const rootDir = process.cwd();

        // 1. Copy repo-root images/ -> _site/images/
        const srcImages = path.join(rootDir, "images");
        const dstImages = path.join(siteDir, "images");
        if (fs.existsSync(srcImages)) {
          fs.rmSync(dstImages, { recursive: true, force: true });
          fs.cpSync(srcImages, dstImages, { recursive: true });
        }

        // 2. Copy src/data/packs.json -> _site/public/packs.json
        const srcPacks = path.join(rootDir, "src", "data", "packs.json");
        const dstPublic = path.join(siteDir, "public");
        fs.mkdirSync(dstPublic, { recursive: true });
        fs.copyFileSync(srcPacks, path.join(dstPublic, "packs.json"));

        // 3. Rewrite root-relative /assets/... inside _site/assets/*.css to ./
        const assetsDir = path.join(siteDir, "assets");
        for (const file of walkFiles(assetsDir)) {
          if (file.endsWith(".css")) {
            let css = fs.readFileSync(file, "utf8");
            const next = css.replace(/url\((["']?)\/assets\//g, "url($1./");
            if (next !== css) fs.writeFileSync(file, next, "utf8");
          }
        }

        // 4. Rewrite HTML files to strictly relative URLs + .md -> .html
        const htmlFiles = walkFiles(siteDir).filter(f => f.endsWith(".html"));
        for (const htmlFile of htmlFiles) {
          rewriteHtmlFile(siteDir, htmlFile);
        }
        logger.info(`Rewrote relative URLs across ${htmlFiles.length} HTML files.`);

        // 5. Generate Pagefind search index into _site/pagefind/
        const pagefindBin = path.join(rootDir, "node_modules", ".bin", process.platform === "win32" ? "pagefind.cmd" : "pagefind");
        execFileSync(pagefindBin, ["--site", siteDir, "--output-subdir", "pagefind", "--quiet"], {
          stdio: "inherit",
        });
        logger.info("Built Pagefind search index in _site/pagefind/.");
      },
    },
  };
}
