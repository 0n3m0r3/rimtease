/**
 * Pure ESM helpers shared by Astro mod/catalog components and Node tests.
 */
import { resolvePack } from "./pack-core.mjs";

export const SVG_SYMBOLS = {
  "i-info": '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.5h.01"/>',
  "i-alert": '<path d="M12 3.5L21 19.5H3z"/><path d="M12 10v4.2M12 17h.01"/>',
  "i-image": '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/>',
  "i-chevron-left": '<path d="M15 6l-6 6 6 6"/>',
  "i-chevron-right": '<path d="M9 6l6 6-6 6"/>',
  "i-arrows-h": '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  "i-check": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  "i-bolt": '<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>',
  "i-food": '<path d="M12 21c5.2 0 8.5-3.6 8.5-8.8C20.5 6.5 15.5 3 12 3S3.5 6.5 3.5 12.2C3.5 17.4 6.8 21 12 21z"/>',
  "i-ban": '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  "i-chevron": '<path d="M6 9l6 6 6-6"/>',
  "i-arrow-left": '<path d="M19 12H5m6-6-6 6 6 6"/>',
  "i-ext": '<path d="M14 5h5v5m0-5-9 9M19 14v5H5V5h5"/>',
  "i-copy": '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  "i-dlc-royalty": '<path d="M5 23L3.5 10.5L10.8 15.8L16 7L21.2 15.8L28.5 10.5L27 23Z" fill="#e4b649" stroke="#11161b" stroke-width="2" stroke-linejoin="round"/><rect x="5.5" y="23" width="21" height="4" rx="1.2" fill="#c4932c" stroke="#11161b" stroke-width="1.8"/><circle cx="16" cy="17.5" r="2.1" fill="#fce4a1"/>',
  "i-dlc-ideology": '<path d="M5.2 22.8Q16 26.4 26.8 22.8L26.3 27.3Q16 30.8 5.7 27.3Z" fill="#d65f5d" stroke="#11161b" stroke-width="2" stroke-linejoin="round"/><path d="M16 23.8C9.6 23.6 7.5 18.4 9.8 13.2C11.4 9.6 13.4 6.7 13.1 2.8C16.3 5.2 17.5 9.1 16.2 13C18.1 11.4 19.6 10.6 21 10.9C19.4 13.2 19.6 16.3 21.8 17.2C23.2 17.7 24.4 17 25.1 15.8C25.6 20.4 21.8 23.8 16 23.8Z" fill="#f76e6b" stroke="#11161b" stroke-width="2" stroke-linejoin="round"/><path d="M16.2 13C14 15.5 14.4 19.4 17.8 20.2C20.4 20.8 22.8 19.2 24.1 17" fill="none" stroke="#11161b" stroke-width="1.8" stroke-linecap="round"/>',
  "i-dlc-biotech": '<polygon points="9.2,4 22.8,4 29.6,16 22.8,28 9.2,28 2.4,16" fill="#6bb6bb" stroke="#11161b" stroke-width="2.2" stroke-linejoin="round"/><polygon points="12.2,9.4 19.8,9.4 23.6,16 19.8,22.6 12.2,22.6 8.4,16" fill="#5aa3a5" stroke="#11161b" stroke-width="2.1" stroke-linejoin="round"/><line x1="10.2" y1="13.6" x2="21.8" y2="13.6" stroke="#11161b" stroke-width="2.2"/><line x1="10.2" y1="18.4" x2="21.8" y2="18.4" stroke="#11161b" stroke-width="2.2"/>',
  "i-dlc-anomaly": '<path d="M16 3L23.5 9.5L22 27.5H10L8.5 9.5Z" fill="#2e1020" stroke="#d94c76" stroke-width="2.1" stroke-linejoin="round"/><ellipse cx="16" cy="15.5" rx="5.2" ry="2.9" fill="#ffb3c9" stroke="#11161b" stroke-width="1.5"/><ellipse cx="16" cy="15.5" rx="1.5" ry="2.6" fill="#a61b46"/>',
  "i-dlc-odyssey": '<ellipse cx="16" cy="16.5" rx="12.5" ry="5.2" transform="rotate(-26 16 16.5)" fill="none" stroke="#748ef8" stroke-width="2.4"/><circle cx="16" cy="16.5" r="6.2" fill="#30458f" stroke="#cad5ff" stroke-width="1.8"/><path d="M16 4.5L17.4 9L22 10.4L17.4 11.8L16 16.3L14.6 11.8L10 10.4L14.6 9Z" fill="#e8eeff"/>',
  "i-key": '<circle cx="8" cy="12" r="4"/><path d="M12 12h9m-3 0v4m3-4v3"/>',
  "i-heart": '<path d="M12 20.5S4.5 15.6 4.5 10.3a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 5.3-7.5 10.2-7.5 10.2z"/>',
  "i-crown": '<path d="M4 18L2.5 7.5l5 4L12 4.5l4.5 7 5-4L20 18z"/>',
  "i-shield": '<path d="M12 3l8 3.5V12c0 4.8-3.4 8-8 9.5C7.4 20 4 16.8 4 12V6.5z"/>',
  "i-spark": '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>',
  "i-eye": '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
};

export const SVG_SYMBOL_ATTRS = {
  "i-info": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.1", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-alert": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.1", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-image": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linejoin": "round" },
  "i-chevron-left": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-chevron-right": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-arrows-h": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-check": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-bolt": { viewBox: "0 0 24 24", fill: "currentColor" },
  "i-food": { viewBox: "0 0 24 24", fill: "currentColor" },
  "i-ban": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2" },
  "i-chevron": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-arrow-left": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-ext": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-copy": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-dlc-royalty": { viewBox: "0 0 32 32" },
  "i-dlc-ideology": { viewBox: "0 0 32 32" },
  "i-dlc-biotech": { viewBox: "0 0 32 32" },
  "i-dlc-anomaly": { viewBox: "0 0 32 32" },
  "i-dlc-odyssey": { viewBox: "0 0 32 32" },
  "i-key": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-heart": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-crown": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-shield": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-spark": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  "i-eye": { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
};

export const DLC_META = {
  royalty: { cls: "is-roy", coverCls: "is-royalty", name: "Royalty", symbol: "i-dlc-royalty" },
  ideology: { cls: "is-ideo", coverCls: "is-ideology", name: "Ideology", symbol: "i-dlc-ideology" },
  biotech: { cls: "is-bio", coverCls: "is-biotech", name: "Biotech", symbol: "i-dlc-biotech" },
  anomaly: { cls: "is-ano", coverCls: "is-anomaly", name: "Anomaly", symbol: "i-dlc-anomaly" },
  odyssey: { cls: "is-ody", coverCls: "is-odyssey", name: "Odyssey", symbol: "i-dlc-odyssey" },
};

export const FOCUS_SPECTRUM = {
  1: { tag: "Gooner", fillClass: "is-gooner", fillLeft: "10%", fillW: "40%", pos: "10%", active: "gooner", aria: "Playstyle focus: Gooner, 1 out of 5 toward Gamer" },
  2: { tag: "Gooner+", fillClass: "is-gooner", fillLeft: "30%", fillW: "20%", pos: "30%", active: "gooner", aria: "Playstyle focus: Gooner+, 2 out of 5 toward Gamer" },
  3: { tag: "Balanced", fillClass: "is-balanced", fillLeft: "42%", fillW: "16%", pos: "50%", active: "none", aria: "Playstyle focus: Balanced, 3 out of 5 between Gooner and Gamer" },
  4: { tag: "Gamer+", fillClass: "is-gamer", fillLeft: "50%", fillW: "20%", pos: "70%", active: "gamer", aria: "Playstyle focus: Gamer+, 4 out of 5 toward Gamer" },
  5: { tag: "Gamer", fillClass: "is-gamer", fillLeft: "50%", fillW: "40%", pos: "90%", active: "gamer", aria: "Playstyle focus: Gamer, 5 out of 5 toward Gamer" },
};

export const PROFILE_PILLS = [
  ["gameplay", "Gameplay"],
  ["spice", "Spice"],
  ["kink", "Kink"],
  ["weight", "Weight"],
  ["rp", "RP"],
];

export const VALID_ACCENTS = new Set([
  "default", "orchid", "burgundy", "crimson", "amber", "teal", "cobalt", "emerald", "rose", "violet",
]);

export const RIBBON_MAP = {
  development: { cls: "rt-ribbon-dev", label: "In dev" },
  concept: { cls: "rt-ribbon-concept", label: "Concept" },
};

export const FX_MARK_MAP = {
  pos: { cls: "ve-fx-pos", mark: "+" },
  neg: { cls: "ve-fx-neg", mark: "−" },
  neu: { cls: "ve-fx-neu", mark: "•" },
};

export function relRootForDepth(depth) {
  return depth > 0 ? "../".repeat(depth) : "";
}

export function modLinkHref(mod, relRoot = "../") {
  if (mod.page) {
    return { href: `${relRoot}${mod.page}`, isExternal: false };
  }
  if (mod.externalUrl) {
    return { href: mod.externalUrl, isExternal: true };
  }
  return { href: "#", isExternal: false };
}

export function resolveModPack(catalog, modId) {
  const resolved = resolvePack(catalog, [modId]);
  return {
    requiredMods: resolved.autoRequired,
    loadOrder: resolved.loadOrder,
    requiredDlcs: resolved.requiredDlcs,
  };
}

export function rewriteMdLinksToHtml(html) {
  if (!html) return html;
  return html.replace(/\bhref=(["'])([^"']+)\1/g, (_m, quote, url) => {
    if (!url || url.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")) {
      return `href=${quote}${url}${quote}`;
    }
    return `href=${quote}${url.replace(/\.md($|[?#])/, ".html$1")}${quote}`;
  });
}

export function collectUsedSymbols(spec, modMeta, catalog) {
  const used = new Set(["i-copy", "i-ext", "i-chevron"]);
  const resolved = resolveModPack(catalog, modMeta.id);
  for (const d of resolved.requiredDlcs) {
    if (DLC_META[d]) used.add(DLC_META[d].symbol);
  }
  for (const d of spec?.masthead?.enhancesDlcs || []) {
    if (DLC_META[d]) used.add(DLC_META[d].symbol);
  }
  const text = JSON.stringify(spec || {});
  for (const [id] of Object.entries(SVG_SYMBOLS)) {
    if (text.includes(`"${id}"`)) used.add(id);
  }
  for (const [dlcId, meta] of Object.entries(DLC_META)) {
    if (text.includes(`"${dlcId}"`)) used.add(meta.symbol);
  }
  if (text.includes('"carousel"')) {
    used.add("i-chevron-left");
    used.add("i-chevron-right");
    used.add("i-image");
  }
  if (text.includes('"synergy_tables"')) used.add("i-arrows-h");
  if (text.includes('"compat_warn"')) used.add("i-alert");
  if (text.includes('"gene"')) {
    used.add("i-bolt");
    used.add("i-food");
  }
  return [...used].filter(id => id in SVG_SYMBOLS);
}
