import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { matchesMod } from "../src/lib/catalog-filter.mjs";
import {
  SOFT_COVER_SLUGS,
  normalizeCoverMode,
  resolveCoverSrc
} from "../src/lib/cover-mode.mjs";
import {
  applyPreset,
  buildPackRecipe,
  decodePackQuery,
  encodePackQuery,
  formatLoadOrderText,
  formatRimSortXml,
  resolvePack,
  toggleSelectedMod
} from "../src/lib/pack-core.mjs";

const catalog = JSON.parse(
  await readFile(new URL("../src/data/packs.json", import.meta.url), "utf8")
);

test("transitive dependency resolution orders BDSM cleanly", () => {
  const res = resolvePack(catalog, ["bdsm"]);
  assert.deepEqual(res.selected, ["bdsm"]);
  assert.deepEqual(res.loadOrder, ["rimweave", "body", "core", "positions", "bdsm"]);
  assert.deepEqual(res.autoRequired, ["rimweave", "body", "core", "positions"]);
  assert.deepEqual(res.requiredBy.positions, ["BDSM"]);
  assert.deepEqual(res.requiredBy.core, ["BDSM"]);
  assert.deepEqual(res.requiredBy.body, ["BDSM"]);
  assert.deepEqual(res.requiredBy.rimweave, ["BDSM"]);
  assert.equal(res.downloadable, false);
});

test("toggleSelectedMod prevents removing a mod required by another picked mod", () => {
  const initial = ["positions", "bdsm"];
  const afterAttempt = toggleSelectedMod(catalog, initial, "positions");
  assert.deepEqual(afterAttempt, ["positions", "bdsm"]);

  const afterRemoveBdsm = toggleSelectedMod(catalog, initial, "bdsm");
  assert.deepEqual(afterRemoveBdsm, ["positions"]);

  const afterRemovePositions = toggleSelectedMod(catalog, afterRemoveBdsm, "positions");
  assert.deepEqual(afterRemovePositions, []);
});

test("DLC requirements stay unflagged when ownedDlcs is unspecified and flag missing when explicit", () => {
  const unspecified = resolvePack(catalog, ["sins-precepts", "genes"], null);
  assert.deepEqual(unspecified.requiredDlcs, ["ideology", "biotech"]);
  assert.deepEqual(unspecified.missingDlcs, []);
  assert.equal(unspecified.ownedDlcs, null);

  const partial = resolvePack(catalog, ["sins-precepts", "genes"], ["ideology"]);
  assert.deepEqual(partial.requiredDlcs, ["ideology", "biotech"]);
  assert.deepEqual(partial.missingDlcs, ["biotech"]);

  const none = resolvePack(catalog, ["forbidden-altars"], []);
  assert.deepEqual(none.requiredDlcs, ["anomaly"]);
  assert.deepEqual(none.missingDlcs, ["anomaly"]);
});

test("no-dlc preset includes all 46 mods without DLC requirements", () => {
  const ids = applyPreset(catalog, "no-dlc");
  const res = resolvePack(catalog, ids, []);
  assert.equal(res.selected.length, 46);
  assert.deepEqual(res.requiredDlcs, []);
  assert.deepEqual(res.missingDlcs, []);
  assert.ok(res.loadOrder.includes("rimweave"));
  assert.ok(res.loadOrder.includes("lust-chemistry"));
  assert.ok(res.loadOrder.includes("spoils-of-war"));
  assert.ok(res.loadOrder.includes("torment"));
  assert.ok(!res.loadOrder.includes("sins-precepts"));
  assert.ok(!res.loadOrder.includes("genes"));
  assert.ok(!res.loadOrder.includes("forbidden-altars"));
  assert.ok(!res.loadOrder.includes("lustmancy"));
  assert.ok(!res.loadOrder.includes("pleasure-cruiser"));
});

test("starter, bdsm, races and full presets resolve cleanly", () => {
  const starter = resolvePack(catalog, applyPreset(catalog, "starter"), []);
  assert.deepEqual(starter.requiredDlcs, []);
  assert.ok(starter.loadOrder.includes("hot-dates"));
  assert.ok(starter.loadOrder.includes("backgrounds"));

  const bdsm = resolvePack(catalog, applyPreset(catalog, "bdsm"), []);
  assert.deepEqual(bdsm.requiredDlcs, []);
  assert.ok(bdsm.loadOrder.includes("kink-stations"));
  assert.ok(bdsm.loadOrder.includes("spoils-of-war"));
  assert.ok(bdsm.loadOrder.includes("torment"));

  const races = resolvePack(catalog, applyPreset(catalog, "races"), []);
  assert.deepEqual(races.requiredDlcs, ["biotech"]);
  assert.deepEqual(races.missingDlcs, ["biotech"]);
  assert.ok(races.loadOrder.includes("races-horseys"));
  assert.ok(races.loadOrder.includes("races-seraphim"));

  const full = resolvePack(catalog, applyPreset(catalog, "full"), ["royalty", "ideology", "biotech", "anomaly", "odyssey"]);
  assert.equal(full.loadOrder.length, 64);
  assert.deepEqual(full.requiredDlcs, ["royalty", "ideology", "biotech", "anomaly", "odyssey"]);
  assert.deepEqual(full.missingDlcs, []);
});

test("formatRimSortXml outputs valid ModsConfigData XML in load order", () => {
  const resolved = resolvePack(catalog, ["races-horseys", "pleasure-cruiser"]);
  const xml = formatRimSortXml(resolved, catalog);
  assert.match(xml, /^<\?xml version="1\.0" encoding="utf-8"\?>/);
  assert.match(xml, /<ModsConfigData>/);
  assert.match(xml, /<version>1\.7<\/version>/);
  assert.match(xml, /<li>ludeon\.rimworld<\/li>/);
  assert.match(xml, /<li>ludeon\.rimworld\.biotech<\/li>/);
  assert.match(xml, /<li>ludeon\.rimworld\.odyssey<\/li>/);
  assert.match(xml, /<li>0n3m0r3\.rimweave<\/li>/);
  assert.match(xml, /<li>rimtease\.races\.horseys<\/li>/);
  assert.match(xml, /<li>rimtease\.pleasurecruiser<\/li>/);
  assert.ok(xml.indexOf("rimtease.genes") < xml.indexOf("rimtease.races.horseys"));
});

test("optional pairings suggest missing optional mods", () => {
  const res = resolvePack(catalog, ["positions"]);
  assert.deepEqual(res.recommendedOptional, ["themes"]);
});

test("URL query round-trip handles pack, explicit dlcs, dlcs=none, and invalid IDs", () => {
  const params = encodePackQuery(["lingerie", "bdsm"], ["biotech", "ideology"], catalog);
  assert.equal(params.get("pack"), "bdsm,lingerie");
  assert.equal(params.get("dlcs"), "ideology,biotech");

  const decoded = decodePackQuery(params, catalog);
  assert.deepEqual(decoded.selected, ["bdsm", "lingerie"]);
  assert.deepEqual(decoded.ownedDlcs, ["ideology", "biotech"]);

  const noneParams = encodePackQuery(["core"], [], catalog);
  assert.equal(noneParams.get("dlcs"), "none");
  const decodedNone = decodePackQuery(noneParams, catalog);
  assert.deepEqual(decodedNone.ownedDlcs, []);

  const unspecified = encodePackQuery(["core"], null, catalog);
  assert.equal(unspecified.has("dlcs"), false);
  const decodedUnspecified = decodePackQuery("pack=core,unknown-mod&dlcs=bogus", catalog);
  assert.deepEqual(decodedUnspecified.selected, ["core"]);
  assert.equal(decodedUnspecified.ownedDlcs, null);
});

test("buildPackRecipe and formatLoadOrderText expose preview metadata cleanly", () => {
  const resolved = resolvePack(catalog, ["sins-precepts"], []);
  const recipe = buildPackRecipe(resolved, catalog, "https://example.test/?pack=sins-precepts&dlcs=none");
  assert.equal(recipe.schemaVersion, 1);
  assert.equal(recipe.mode, "preview");
  assert.equal(recipe.gameVersion, "1.7");
  assert.equal(recipe.downloadable, false);
  assert.deepEqual(recipe.missingDlcs, ["ideology"]);
  assert.deepEqual(recipe.loadOrder.map(item => item.id), ["rimweave", "core", "sins-precepts"]);
  assert.equal(recipe.loadOrder[0].origin, "required");
  assert.equal(recipe.loadOrder[2].origin, "picked");
  assert.equal(recipe.loadOrder[2].release, null);

  const text = formatLoadOrderText(resolved, catalog);
  assert.match(text, /No releases yet/);
  assert.match(text, /Ideology \(missing\)/);
});

test("resolvePack detects cycles in invalid catalogs", () => {
  const cyclic = {
    schemaVersion: 1,
    gameVersion: "1.7",
    mode: "preview",
    dlcs: [],
    mods: [
      { order: 1, id: "a", name: "A", requires: ["b"], requiresDlc: [], optional: [], loadAfter: [], release: null },
      { order: 2, id: "b", name: "B", requires: ["a"], requiresDlc: [], optional: [], loadAfter: [], release: null }
    ],
    presets: []
  };
  assert.throws(() => resolvePack(cyclic, ["a"]), /cycle/i);
});

test("matchesMod filters by focus, tone, weight, rp pills and stays backwards-compatible", () => {
  const themes = { search: "Themes visual masks", category: "appearance", dependencies: "rimweave body", focus: "1", kink: "1", weight: "1", rp: "2" };
  const bdsm = { search: "BDSM restraints locks", category: "gameplay", dependencies: "positions core body rimweave", focus: "3", kink: "5", weight: "4", rp: "4" };
  const redLight = { search: "Red Light lounges", category: "gameplay", dependencies: "core rimweave", focus: "5", kink: "3", weight: "4", rp: "5" };

  // Backwards-compatible 4-arg signature
  assert.equal(matchesMod(themes, "themes", "", ""), true);
  assert.equal(matchesMod(themes, "", "gameplay", ""), false);

  // Focus pills
  assert.equal(matchesMod(themes, "", "", "", { focus: "gooner" }), true);
  assert.equal(matchesMod(bdsm, "", "", "", { focus: "gooner" }), false);
  assert.equal(matchesMod(bdsm, "", "", "", { focus: "balanced" }), true);
  assert.equal(matchesMod(redLight, "", "", "", { focus: "gamer" }), true);

  // Tone pills (driven by kink 1..5)
  assert.equal(matchesMod(themes, "", "", "", { tone: "vanilla" }), true);
  assert.equal(matchesMod(redLight, "", "", "", { tone: "spicy" }), true);
  assert.equal(matchesMod(bdsm, "", "", "", { tone: "kink" }), true);
  assert.equal(matchesMod(themes, "", "", "", { tone: "kink" }), false);

  // Weight & RP pills
  assert.equal(matchesMod(themes, "", "", "", { weight: "light" }), true);
  assert.equal(matchesMod(bdsm, "", "", "", { weight: "light" }), false);
  assert.equal(matchesMod(bdsm, "", "", "", { weight: "heavy" }), true);
  assert.equal(matchesMod(redLight, "", "", "", { rp: "1" }), true);
  assert.equal(matchesMod(themes, "", "", "", { rp: "1" }), false);

  // Combined query + category + pills
  assert.equal(matchesMod(bdsm, "restraints", "gameplay", "positions", { focus: "balanced", tone: "kink", weight: "heavy", rp: "1" }), true);
  assert.equal(matchesMod(redLight, "", "gameplay", "", { tone: "kink" }), false);
});

test("cover-mode defaults to explicit 18+, rewrites hashed and nested soft paths, and matches files on disk", () => {
  assert.equal(normalizeCoverMode(null), "explicit");
  assert.equal(normalizeCoverMode(""), "explicit");
  assert.equal(normalizeCoverMode("18+"), "explicit");
  assert.equal(normalizeCoverMode("unknown"), "explicit");
  assert.equal(normalizeCoverMode("soft"), "soft");
  assert.equal(normalizeCoverMode("SFW"), "soft");

  assert.equal(resolveCoverSrc("images/cover-bdsm.png", "explicit"), "images/cover-bdsm.png");
  assert.equal(resolveCoverSrc("images/cover-bdsm.png", "soft"), "images/soft/cover-bdsm-soft.png");
  assert.equal(resolveCoverSrc("images/cover-lingerie.png", "soft"), "images/soft/cover-lingerie-soft.png");
  assert.equal(resolveCoverSrc("images/cover-red-light.png", "soft"), "images/soft/cover-red-light-soft.png");
  assert.equal(resolveCoverSrc("../images/cover-body.png", "soft"), "../images/soft/cover-body-soft.png");
  assert.equal(
    resolveCoverSrc("images-0123456789abcdef/cover-lust-chemistry.png", "soft"),
    "images-0123456789abcdef/soft/cover-lust-chemistry-soft.png"
  );
  assert.equal(
    resolveCoverSrc("../images-0123456789abcdef/cover-themes.png", "soft"),
    "../images-0123456789abcdef/soft/cover-themes-soft.png"
  );
  assert.equal(
    resolveCoverSrc("images/cover-bdsm.webp", "soft"),
    "images/soft/cover-bdsm-soft.webp"
  );
  assert.equal(
    resolveCoverSrc("../images-0123456789abcdef/cover-themes.webp", "soft"),
    "../images-0123456789abcdef/soft/cover-themes-soft.webp"
  );

  // Already Steam-safe Tier B covers stay untouched in soft mode
  assert.equal(resolveCoverSrc("images/colony-evening.png", "soft"), "images/colony-evening.png");
  assert.equal(resolveCoverSrc("images/cover-forbidden-altars.png", "soft"), "images/cover-forbidden-altars.png");

  // Empty placeholder covers stay untouched in soft mode
  assert.equal(resolveCoverSrc("images/placeholder-cover.svg", "soft"), "images/placeholder-cover.svg");
  assert.equal(resolveCoverSrc("../images/placeholder-cover.svg", "soft"), "../images/placeholder-cover.svg");

  assert.equal(resolveCoverSrc("images/cover-step-on-me.png", "soft"), "images/soft/cover-step-on-me-soft.png");
  assert.equal(resolveCoverSrc("../images/cover-lovers-craft.png", "soft"), "../images/soft/cover-lovers-craft-soft.png");
  assert.equal(resolveCoverSrc("images/cover-honey-trap.png", "soft"), "images/soft/cover-honey-trap-soft.png");

  // All 31 declared soft slugs have matching PNG files in images/soft/ (races-felines replaced races-kemonomimi)
  assert.equal(SOFT_COVER_SLUGS.has("races-felines"), true);
  assert.equal(SOFT_COVER_SLUGS.has("races-kemonomimi"), false);
  assert.equal(SOFT_COVER_SLUGS.has("honey-trap"), true);
  assert.equal(SOFT_COVER_SLUGS.size, 31);
  for (const slug of SOFT_COVER_SLUGS) {
    const fileUrl = new URL(`../images/soft/cover-${slug}-soft.png`, import.meta.url);
    assert.equal(existsSync(fileUrl), true, `Missing soft cover for ${slug}`);
  }
});

test("new P3, Races and P4 mods resolve transitive dependencies and DLCs cleanly", () => {
  const horseys = resolvePack(catalog, ["races-horseys"]);
  assert.deepEqual(horseys.loadOrder, ["rimweave", "body", "themes", "core", "genes", "races-horseys"]);
  assert.deepEqual(horseys.requiredDlcs, ["biotech"]);

  const lustmancy = resolvePack(catalog, ["lustmancy"]);
  assert.deepEqual(lustmancy.requiredDlcs, ["royalty"]);

  const cruiser = resolvePack(catalog, ["pleasure-cruiser"]);
  assert.deepEqual(cruiser.requiredDlcs, ["odyssey"]);

  const stations = resolvePack(catalog, ["kink-stations"]);
  assert.deepEqual(stations.loadOrder, ["rimweave", "body", "core", "positions", "bdsm", "kink-stations"]);

  const torment = resolvePack(catalog, ["torment"]);
  assert.deepEqual(torment.loadOrder, ["rimweave", "body", "core", "positions", "bdsm", "lewd-warcrimes", "torment"]);
  assert.deepEqual(torment.requiredDlcs, []);
});
