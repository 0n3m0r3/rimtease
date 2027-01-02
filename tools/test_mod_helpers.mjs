import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  DLC_META,
  FOCUS_SPECTRUM,
  SVG_SYMBOLS,
  VALID_ACCENTS,
  collectUsedSymbols,
  modLinkHref,
  resolveModPack,
  rewriteMdLinksToHtml,
} from "../src/lib/mod-helpers.mjs";

const packs = JSON.parse(await readFile(new URL("../src/data/packs.json", import.meta.url), "utf8"));
const catalog = JSON.parse(await readFile(new URL("../src/data/catalog.json", import.meta.url), "utf8"));
const bdsmSpec = JSON.parse(await readFile(new URL("../src/data/mods/bdsm.json", import.meta.url), "utf8"));
const coreSpec = JSON.parse(await readFile(new URL("../src/data/mods/core.json", import.meta.url), "utf8"));

test("FOCUS_SPECTRUM covers all 5 values and DLC_META covers all 5 DLCs", () => {
  assert.deepEqual(Object.keys(FOCUS_SPECTRUM).sort(), ["1", "2", "3", "4", "5"]);
  assert.deepEqual(Object.keys(DLC_META).sort(), ["anomaly", "biotech", "ideology", "odyssey", "royalty"]);
  for (const meta of Object.values(DLC_META)) {
    assert.ok(meta.symbol in SVG_SYMBOLS, `Missing SVG symbol ${meta.symbol}`);
  }
});

test("resolveModPack resolves BDSM, Chastity Tech and DLC mods cleanly", () => {
  const bdsm = resolveModPack(packs, "bdsm");
  assert.deepEqual(bdsm.requiredMods, ["rimweave", "body", "core", "positions"]);
  assert.deepEqual(bdsm.loadOrder, ["rimweave", "body", "core", "positions", "bdsm"]);
  assert.deepEqual(bdsm.requiredDlcs, []);

  assert.equal(resolveModPack(packs, "sins-precepts").requiredDlcs.includes("ideology"), true);
  assert.equal(resolveModPack(packs, "pleasure-cruiser").requiredDlcs.includes("odyssey"), true);
  assert.equal(resolveModPack(packs, "void-brood").requiredDlcs.includes("anomaly"), true);
});

test("modLinkHref and rewriteMdLinksToHtml output relative .html links", () => {
  const bdsmMod = packs.mods.find(m => m.id === "bdsm");
  assert.deepEqual(modLinkHref(bdsmMod, "../"), { href: "../mods/bdsm.html", isExternal: false });
  const rw = packs.mods.find(m => m.id === "rimweave");
  assert.equal(modLinkHref(rw, "../").isExternal, true);
  assert.equal(
    rewriteMdLinksToHtml('<a href="chastity-tech.md">CT</a> <a href="../index.md#the-mods">Idx</a> <a href="https://example.com/a.md">Ext</a>'),
    '<a href="chastity-tech.html">CT</a> <a href="../index.html#the-mods">Idx</a> <a href="https://example.com/a.md">Ext</a>'
  );
});

test("collectUsedSymbols gathers BDSM icons, DLC emblems and gizmos", () => {
  const bdsmMod = packs.mods.find(m => m.id === "bdsm");
  const used = collectUsedSymbols(bdsmSpec, bdsmMod, packs);
  for (const sym of ["i-dlc-ideology", "i-dlc-biotech", "i-key", "i-heart", "i-crown", "i-copy", "i-ext"]) {
    assert.ok(used.includes(sym), `Expected symbol ${sym}`);
  }
});

test("core spec uses valid burgundy accent, clean dependency order and required symbols", () => {
  assert.equal(VALID_ACCENTS.has(coreSpec.accent), true);
  assert.equal(coreSpec.accent, "burgundy");
  const core = resolveModPack(packs, "core");
  assert.deepEqual(core.requiredMods, ["rimweave"]);
  assert.deepEqual(core.loadOrder, ["rimweave", "core"]);
  assert.deepEqual(core.requiredDlcs, []);

  const coreMod = packs.mods.find(m => m.id === "core");
  const used = collectUsedSymbols(coreSpec, coreMod, packs);
  for (const sym of ["i-check", "i-shield", "i-ban", "i-dlc-biotech", "i-alert", "i-copy", "i-ext"]) {
    assert.ok(used.includes(sym), `Expected Core symbol ${sym}`);
  }
});

test("catalog.json stays in exact parity with packs.json and assigns catgirl cover to races-felines", () => {
  const cardIds = catalog.groups.flatMap(g => g.mods.map(m => m.id));
  const packPageIds = packs.mods.filter(m => m.page).map(m => m.id);
  assert.equal(cardIds.length, packPageIds.length);
  assert.deepEqual([...cardIds].sort(), [...packPageIds].sort());

  const felines = catalog.groups.flatMap(g => g.mods).find(m => m.id === "races-felines");
  assert.ok(felines);
  assert.equal(felines.cover.src, "images/cover-races-felines.png");
  assert.equal(felines.cover.placeholder, false);
  assert.equal(cardIds.includes("races-kemonomimi"), false);
});
