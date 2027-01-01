#!/usr/bin/env python3
"""Validate generated navigation, assets, Astro islands, Pagefind index, anchors and public boundaries."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SITE = (ROOT / "_site").resolve()


class Page(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.ids = set()
        self.links = []
        self.mod_cards = set()
        self.card_profiles = {}
        self.page_metrics = {}
        self.feed(content)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if attrs.get("data-mod-card"):
            mod_id = attrs["data-mod-card"]
            self.mod_cards.add(mod_id)
            self.card_profiles[mod_id] = {
                key: attrs.get(f"data-{key}")
                for key in ("focus", "kink", "weight", "rp")
            }
        if attrs.get("data-metric") and attrs.get("data-score") is not None:
            self.page_metrics[attrs["data-metric"]] = attrs["data-score"]
        if tag == "a" and attrs.get("name"):
            self.ids.add(attrs["name"])
        for key in ("href", "src", "component-url", "renderer-url"):
            if attrs.get(key):
                self.links.append(attrs[key])


def check_pack_catalog(pages):
    src_path = ROOT / "src/data/packs.json"
    out_path = SITE / "public/packs.json"
    errors = []
    if not src_path.is_file():
        return ["Missing pack catalog source: src/data/packs.json"]
    if not out_path.is_file():
        return ["Missing generated pack catalog: _site/public/packs.json"]
    src_text = src_path.read_text(encoding="utf-8")
    if out_path.read_text(encoding="utf-8") != src_text:
        errors.append("Generated _site/public/packs.json does not match src/data/packs.json")
    catalog = json.loads(src_text)
    if catalog.get("schemaVersion") != 1:
        errors.append(f"Unsupported pack catalog schemaVersion: {catalog.get('schemaVersion')}")
    if not catalog.get("gameVersion"):
        errors.append("Pack catalog missing gameVersion")

    dlcs = catalog.get("dlcs", [])
    dlc_ids = {d.get("id") for d in dlcs if d.get("id")}
    if len(dlc_ids) != len(dlcs):
        errors.append("Pack catalog has duplicate or missing DLC IDs")

    mods = catalog.get("mods", [])
    mod_by_id = {}
    for mod in mods:
        mod_id = mod.get("id")
        if not mod_id or mod_id in mod_by_id:
            errors.append(f"Pack catalog has duplicate or missing mod ID: {mod_id}")
        else:
            mod_by_id[mod_id] = mod

    index_page = pages.get((SITE / "index.html").resolve())
    index_cards = index_page.mod_cards if index_page else set()
    page_mods = set()
    sha_re = re.compile(r"^[0-9a-f]{64}$")

    profile_keys = ("focus", "gameplay", "spice", "kink", "weight", "rp")
    split_keys = ("gameplay", "spice", "kink", "weight", "rp")
    card_keys = ("focus", "kink", "weight", "rp")

    for mod_id, mod in mod_by_id.items():
        page = mod.get("page")
        if page:
            page_mods.add(mod_id)
            page_path = (SITE / page).resolve()
            if page_path not in pages:
                errors.append(f"Pack catalog mod '{mod_id}' page missing in _site: {page}")
            if mod_id not in index_cards:
                errors.append(f"Pack catalog mod '{mod_id}' missing data-mod-card in index.html")
            profile = mod.get("profile")
            if not isinstance(profile, dict):
                errors.append(f"Pack catalog mod '{mod_id}' missing profile object")
            else:
                valid_profile = True
                for pkey in profile_keys:
                    val = profile.get(pkey)
                    if type(val) is not int or not (1 <= val <= 5):
                        errors.append(f"Pack catalog mod '{mod_id}' profile.{pkey} must be an int in 1..5 (got {val!r})")
                        valid_profile = False
                if valid_profile and index_page and mod_id in index_page.card_profiles:
                    for ckey in card_keys:
                        actual = index_page.card_profiles[mod_id].get(ckey)
                        expected = str(profile[ckey])
                        if actual != expected:
                            errors.append(f"index.html card '{mod_id}' data-{ckey}={actual!r} != packs.json {expected!r}")
                if valid_profile and page_path in pages:
                    page_metrics = pages[page_path].page_metrics
                    for skey in split_keys:
                        actual = page_metrics.get(skey)
                        expected = str(profile[skey])
                        if actual != expected:
                            errors.append(f"{page} metric '{skey}'={actual!r} != packs.json {expected!r}")
        for field in ("requires", "optional", "conflicts", "loadAfter"):
            for ref in mod.get(field, []):
                if ref not in mod_by_id:
                    errors.append(f"Pack catalog mod '{mod_id}' references unknown {field} mod '{ref}'")
        for dlc_ref in mod.get("requiresDlc", []):
            if dlc_ref not in dlc_ids:
                errors.append(f"Pack catalog mod '{mod_id}' references unknown DLC '{dlc_ref}'")
        release = mod.get("release")
        if release is not None:
            for req_key in ("version", "gameVersion", "url", "sha256"):
                if not release.get(req_key):
                    errors.append(f"Pack catalog mod '{mod_id}' release missing '{req_key}'")
            if release.get("url") and not str(release["url"]).startswith("https://"):
                errors.append(f"Pack catalog mod '{mod_id}' release url must use https://")
            if release.get("sha256") and not sha_re.match(str(release["sha256"])):
                errors.append(f"Pack catalog mod '{mod_id}' release sha256 must be 64 lowercase hex chars")

    for extra_card in sorted(index_cards - page_mods):
        errors.append(f"index.html card '{extra_card}' has no matching page entry in packs.json")

    for preset in catalog.get("presets", []):
        for ref in preset.get("mods", []):
            if ref not in mod_by_id:
                errors.append(f"Preset '{preset.get('id')}' references unknown mod '{ref}'")

    # Kahn topological check across requires U loadAfter to guarantee an acyclic DAG.
    in_degree = {mod_id: 0 for mod_id in mod_by_id}
    outgoing = {mod_id: set() for mod_id in mod_by_id}
    for mod_id, mod in mod_by_id.items():
        deps = set(mod.get("requires", [])) | set(mod.get("loadAfter", []))
        for dep in deps:
            if dep in mod_by_id and dep != mod_id and mod_id not in outgoing[dep]:
                outgoing[dep].add(mod_id)
                in_degree[mod_id] += 1
    ready = [mod_id for mod_id, deg in in_degree.items() if deg == 0]
    visited = 0
    while ready:
        cur = ready.pop()
        visited += 1
        for nxt in outgoing[cur]:
            in_degree[nxt] -= 1
            if in_degree[nxt] == 0:
                ready.append(nxt)
    if visited != len(mod_by_id):
        errors.append("Pack catalog dependency graph (requires U loadAfter) contains a cycle")

    return errors


def check():
    pages = {p.resolve(): Page(p.read_text(encoding="utf-8")) for p in SITE.rglob("*.html")}
    required = (
        "index.html", "mods/core.html", "mods/body.html", "mods/themes.html",
        "mods/bdsm.html", "mods/positions.html", "mods/lingerie.html",
        "mods/sins-precepts.html", "mods/genes.html", "mods/red-light.html",
        "mods/forbidden-altars.html", "mods/lust-chemistry.html",
        "mods/lewd-warcrimes.html", "mods/torment.html", "mods/remote-sextoys.html",
        "mods/chastity-tech.html", "mods/fucktech.html",
        "mods/good-pets.html", "mods/human-dairy.html",
        "mods/sealed-in-latex.html", "mods/boots-heels.html",
        "mods/races-succubi.html",
        "mods/too-big-for-the-rim.html", "mods/void-brood.html",
        "mods/spoils-of-war.html", "mods/kink-stations.html",
        "mods/living-furniture.html", "mods/public-use.html",
        "mods/inked-pierced.html", "mods/factions-amazons.html",
        "mods/races-horseys.html", "mods/races-felines.html",
        "mods/races-vulpes.html", "mods/races-bunnies.html",
        "mods/races-bovines.html", "mods/races-canines.html",
        "mods/races-seraphim.html", "mods/lovers-craft.html",
        "mods/kinklist.html", "mods/rim-of-sin.html",
        "mods/lustmancy.html", "mods/messy-business.html",
        "mods/lustroot.html", "mods/sinful-games.html",
        "mods/hot-dates.html", "mods/lewd-library.html",
        "mods/honey-trap.html", "mods/pleasure-cruiser.html",
        "mods/onlyrim.html", "mods/mind-melt.html",
        "mods/dollhouse.html", "mods/bun-in-the-oven.html",
        "mods/red-tide.html", "mods/step-on-me.html",
        "mods/hot-springs.html", "mods/dirty-laundry.html",
        "mods/cyberlust.html", "mods/secret-sauce.html",
        "mods/battle-sluts.html", "mods/breedbots.html",
        "mods/slutty-uniforms.html", "mods/naughty-pasts.html",
        "mods/backgrounds.html", "mods/runic-ink.html",
        "docs/index.html",
        "docs/design-system/index.html", "docs/design-system/identity.html",
        "docs/design-system/illustrations.html", "docs/design-system/cast.html",
        "docs/design-system/in-game.html",
        "docs/visuals/index.html", "docs/visuals/body.html",
        "docs/visuals/health-display.html", "docs/visuals/themes.html",
    )
    errors = [f"Missing page: {name}" for name in required if (SITE / name) not in pages]
    if (SITE / "mods/races-kemonomimi.html").exists():
        errors.append("Obsolete page should not exist: mods/races-kemonomimi.html")
    errors.extend(check_pack_catalog(pages))

    pf_js = SITE / "pagefind/pagefind.js"
    pf_entry = SITE / "pagefind/pagefind-entry.json"
    indexed_pages = 0
    if not pf_js.is_file() or not pf_entry.is_file():
        errors.append("Pagefind index missing (_site/pagefind/pagefind.js or pagefind-entry.json)")
    else:
        entry_data = json.loads(pf_entry.read_text(encoding="utf-8"))
        for lang_info in (entry_data.get("languages") or {}).values():
            indexed_pages += int(lang_info.get("page_count", 0))
        if indexed_pages <= 0:
            errors.append("Pagefind index contains 0 indexed pages")

    checked = 0
    for path, page in pages.items():
        for link in page.links:
            url = urlsplit(link)
            if url.scheme or url.netloc or link in ("", "#"):
                continue
            if url.path.startswith("/"):
                errors.append(f"{path.relative_to(SITE)}: root-relative link breaks subdirectory hosting: {link}")
                continue
            target = (path.parent / unquote(url.path)).resolve() if url.path else path
            if not target.is_relative_to(SITE):
                errors.append(f"Link escapes output: {link}")
                continue
            if target.is_dir():
                target /= "index.html"
            checked += 1
            if not target.is_file():
                errors.append(f"{path.relative_to(SITE)}: missing {link}")
            elif url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids:
                errors.append(f"{path.relative_to(SITE)}: missing anchor {link}")

    private = re.compile(
        r"https?://(?:orbit|internal)\.[^\s\"<>]+"
        r"|\b(?:RIMWE|RIMTE|RTB|RTT|DOC|RTPOS|RTBD|RTLIN|RTSIN|RTGEN|RTRED|RTALT|RTCHM)-\d+\b"
        r"|\b(?:RTPOS|RTBD|RTLIN|RTSIN|RTGEN|RTRED|RTALT|RTCHM|RTTOR|RTFTW|RTLTX)\b"
        r"|\b01a[0-9a-f]{5}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b"
        r"|/home/[^/\s]+/|/mnt/[a-z]/Users/|[A-Za-z]:\\+Users\\+"
    )
    for path in SITE.rglob("*"):
        if not path.is_file():
            continue
        if path.suffix.lower() in (".dll", ".exe", ".pdb"):
            errors.append(f"Binary included: {path.name}")
        if path.suffix.lower() in (".html", ".json", ".xml", ".md", ".yml"):
            if private.search(path.read_text(errors="replace")):
                errors.append(f"Private reference in output: {path.relative_to(SITE)}")

    if errors:
        raise SystemExit("\n".join(errors[:40]))
    print(
        f"Checked {len(pages)} HTML pages, {checked} local links, "
        f"{indexed_pages} Pagefind-indexed pages and all {len(required)} required routes; public-output boundaries passed."
    )


if __name__ == "__main__":
    check()
