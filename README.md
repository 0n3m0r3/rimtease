# RimTease — Mods & documentation

The English catalogue and player documentation for RimTease. The site contains a twenty-three-mod demonstration catalogue (three foundations, eight Priority 1 and Priority 2 concept extensions, and twelve Priority 3 specialized extensions), individual mod pages, the documentation home, the shared RimTease design system (tokens, RimWorld DLC-style brand SVGs, illustration standards, recurring cast and vanilla-like in-game guidelines), visual requirements grouped by mod, shared documentation resources and the Health Display brief.

The site uses [DocFX](https://dotnet.github.io/docfx/) 2.81.0 with a custom theme. It requires no game installation or backend. The game projects and [RimWeave API documentation](https://0n3m0r3.github.io/rimweave-docs/) remain separate.

## Build and preview

Use .NET 10 and Python 3; this preview was built with SDK 10.0.115 and Python 3.12.3.

From the repository root:

```bash
dotnet tool restore
python3 tools/build.py
python3 tools/serve.py
```

Open <http://localhost:8093/rimtease/>. Keep the terminal running and stop the server with Ctrl+C. Rebuild after editing source files, then reload the browser. Pass `--port 8094` to the preview command if the default port is occupied.

## Content and maintenance

- `index.md` owns the catalogue; `mods/` owns the individual mod pages.
- `docs/` owns the design system (`docs/design-system/`), player guidance and contribution briefs (`docs/visuals/`).
- `toc.yml` files define navigation; `templates/rimtease/` owns the presentation.
- `tools/` owns the static build, publication checks and local preview.

The searchable catalogue leads with gameplay additions, followed by the shared foundations. Each mod has a real page with its own URL, illustrated features, required mods and an installation preview. Search and filters survive navigation through mod and dependency pages. Previously shared `#mod-core`, `#mod-body` and `#mod-themes` links redirect to the corresponding pages.

A Phase 1 preview pack builder sits beside the catalogue (collapsing into a bottom drawer on narrow screens) and adds `+ Add to pack` controls on every card and mod page. Selection, transitive dependencies, owned RimWorld DLC checks, presets (`Foundations`, `Priority 1`, `No DLC`) and load-order exports (`Copy share link`, `Copy load order`, `Export JSON`) are driven by `templates/rimtease/public/packs.json` and `pack-core.js`, synced through `?pack=…&dlcs=…` and `sessionStorage`. ZIP downloads remain disabled until verified releases exist. Run `node --test tools/test_pack_builder.mjs` to verify dependency resolution, DLC flags and URL round-trips.

Illustrated covers follow the header's inked, cel-shaded frontier style, with subjects tied to each mod. Twenty-two raster cover illustrations live in `images/cover-*.png`; the RimTease cover reuses `images/colony-evening.png`. The catalogue banner, covers and navbar use the pure vector SVG brand system in `images/brand/` (`logo-*.svg` and `icon-*.svg`), `images/mark.svg` in the navbar, and a compact horned-heart `images/favicon.svg` for browser tabs. Artwork and DLC logos remain separate reusable layers; gameplay mock-ups belong inside mod pages as `images/*-gameplay.png`, matching the top-down colony illustration style. Shared visual standards, colour tokens, Tier A/B framing rules and recurring colony cast references (`images/cast/`) are documented under `docs/design-system/`.

A demo banner identifies illustrative images, example dependencies and unavailable downloads. The RimTease Core development manifest requires RimWeave Framework. Body and Themes are optional for Core. The demo graph shows Body requiring RimWeave, and Themes requiring RimWeave and Body. Eight concept extensions are grouped into Priority 1 (`Positions`, `BDSM`, `Lingerie`, `Sins & Precepts`, `Genes`) and Priority 2 (`Red Light`, `Forbidden Altars`, `Lust & Chemistry`), followed by twelve Priority 3 specialized extensions (`Lewd Warcrimes`, `Remote Sextoys`, `Chastity Tech`, `FuckTech`, `Good Pets`, `Human Dairy`, `Sealed in Latex`, `Boots & Heels`, `Races: Kemonomimi`, `Races: Succubi`, `Too Big for the Rim`, `Void Brood`), demonstrating direct, inherited, optional and RimWorld DLC dependencies (Ideology, Biotech and Anomaly). Nested dependency trees and deduplicated installation previews clarify load order for each concept page. Keep player copy short and put contribution briefs under For creators.

When a feature changes, update its catalogue description and relevant guide or visual brief together. Describe planned, available and verified behaviour separately. A feature's release, dependency or compatibility claim needs evidence from that mod's actual version.

The build versions asset directories by content so returning visitors receive updated styles, scripts and images. The search index travels with its worker in the versioned directory, so content-only changes also invalidate cached search data. Run `python3 -m unittest discover -s tools -p "test_*.py"` to check URL stability and invalidation between publications.

The build treats warnings as errors, checks internal links and anchors, requires every listed content page in search, and rejects private references and game binaries from the generated site. The pinned search adapter fails explicitly when an upstream asset changes. Browser review additionally covers navigation, search, keyboard interaction, mobile layout and theme contrast.

## Delivery

`_site/` is generated and ignored. `.local/` contains temporary build or QA evidence and is ignored.

Three GitHub Actions workflows have separate responsibilities:

- **Validate catalogue and documentation** runs the static build and checks on pushes, pull requests and manual requests.
- **Publish reviewed catalogue and documentation** runs only on a manual request from `main`. It rebuilds and checks the selected revision, records its full commit SHA in `revision.txt`, uploads only `_site/`, and deploys that artifact to GitHub Pages.
- **Publish container image** (`.github/workflows/container.yml`, `Dockerfile`, `deploy/nginx.conf`) runs on pushes to `main` and manual requests. It builds and checks `_site/`, writes `revision.txt`, and pushes a non-root read-only-rootfs `nginx-unprivileged` image (`linux/arm64,linux/amd64`, port `8080`) to `ghcr.io/0n3m0r3/rimtease:latest`.

The publishing workflow uses GitHub's temporary token and OIDC identity. It needs no personal access token or repository secret. Only the deployment job receives `pages: write` and `id-token: write`. Concurrent publications are serialized.

### First publication

1. Review, commit and push the sources to the chosen GitHub repository's `main` branch. Confirm that the validation workflow passes.
2. In **Settings > Pages > Build and deployment**, select **GitHub Actions** as the source. The repository needs a plan and visibility that support Pages. The deployment environment is named `github-pages`; limit its allowed deployment branches to `main`.
3. After the content and destination have been approved for publication, open **Actions > Publish reviewed catalogue and documentation > Run workflow**, select `main`, and run it.
4. Open the URL reported by the deployment. Verify the home page, a direct link to `docs/visuals/health-display.html`, search and mobile navigation. Fetch `revision.txt` under the same site URL and compare it with the workflow's commit.

See GitHub's [publishing-source instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [custom workflow requirements](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

The workflow does not create a repository, enable Pages, configure a domain or publish on push. The final URL comes from the chosen repository's Pages settings; no destination URL is hard-coded in the site. Relative links support a repository subdirectory.

### Updates and rollback

For an update, review and publish the source changes, let validation pass, then manually run the publishing workflow from `main`.

To return to previous content, revert the relevant source changes in a new commit on `main`, review the diff, and publish that commit through the same validation and manual deployment process. This preserves history; do not reset or force-push the branch. Verify the live site and `revision.txt` after the deployment. The rollback is a new source revision whose content restores the earlier version.

Deployment and rollback require verification on the configured GitHub repository. A successful local build does not establish that either has run. This preview does not announce a RimTease release or provide installation instructions for an unverified package.

## License

Original documentation and tooling are licensed under [MIT](LICENSE). See [third-party notices](THIRD-PARTY-NOTICES.md) for reused tooling.
