import {
  decodePackQuery,
  encodePackQuery,
  resolvePack,
  toggleSelectedMod,
} from "./pack-core.mjs";

export const PACK_STORAGE_KEY = "rt-pack-state-v1";
const PACK_PARAM_KEYS = ["pack", "dlcs"];

export interface PackState {
  selected: string[];
  ownedDlcs: string[] | null;
}

export function loadStoredPackState(catalog: any): PackState {
  try {
    const raw = sessionStorage.getItem(PACK_STORAGE_KEY);
    if (!raw) return { selected: [], ownedDlcs: null };
    const parsed = JSON.parse(raw);
    const validMods = new Set(catalog.mods.map((m: any) => m.id));
    const validDlcs = new Set(catalog.dlcs.map((d: any) => d.id));
    const selected = Array.isArray(parsed.selected)
      ? parsed.selected.filter((id: string) => validMods.has(id))
      : [];
    const ownedDlcs = Array.isArray(parsed.ownedDlcs)
      ? parsed.ownedDlcs.filter((id: string) => validDlcs.has(id))
      : null;
    return { selected, ownedDlcs };
  } catch {
    return { selected: [], ownedDlcs: null };
  }
}

export function saveStoredPackState(state: PackState): void {
  try {
    sessionStorage.setItem(
      PACK_STORAGE_KEY,
      JSON.stringify({ selected: state.selected, ownedDlcs: state.ownedDlcs })
    );
  } catch {
    // Ignore storage restrictions.
  }
}

export function readInitialPackState(catalog: any): PackState {
  const decoded = decodePackQuery(location.search, catalog);
  if (decoded.hasPackParam || decoded.hasDlcsParam) {
    return { selected: decoded.selected, ownedDlcs: decoded.ownedDlcs };
  }
  return loadStoredPackState(catalog);
}

export function syncPackUrlAndLinks(state: PackState, catalog: any): URL {
  const url = new URL(location.href);
  const packParams = encodePackQuery(state.selected, state.ownedDlcs, catalog);
  for (const key of PACK_PARAM_KEYS) {
    const val = packParams.get(key);
    if (val !== null) url.searchParams.set(key, val);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);

  for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-mod-link], [data-catalog-back]")) {
    let target: URL;
    try {
      target = new URL(link.href, location.href);
    } catch {
      continue;
    }
    if (target.origin !== location.origin) continue;
    for (const key of PACK_PARAM_KEYS) {
      const val = packParams.get(key);
      if (val !== null) target.searchParams.set(key, val);
      else target.searchParams.delete(key);
    }
    link.href = target.href;
  }
  return url;
}

export function emitPackChange(state: PackState): void {
  window.dispatchEvent(new CustomEvent("rt:pack-change", { detail: state }));
}

function createToggleSvg(stateKind: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.4");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(ns, "path");
  if (stateKind === "required") {
    path.setAttribute("d", "M4.5 7V5a3.5 3.5 0 0 1 7 0v2");
    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", "3");
    rect.setAttribute("y", "7");
    rect.setAttribute("width", "10");
    rect.setAttribute("height", "7");
    rect.setAttribute("rx", "1.5");
    svg.append(path, rect);
  } else if (stateKind === "picked") {
    path.setAttribute("d", "M3.5 8.5l3 3 6-6.5");
    svg.append(path);
  } else {
    path.setAttribute("d", "M8 3.2v9.6M3.2 8h9.6");
    svg.append(path);
  }
  return svg;
}

export function formatToggleMeta(modId: string, resolved: any) {
  const requiredBy: string[] = resolved.requiredBy[modId] || [];
  const isPicked = resolved.selected.includes(modId);
  if (requiredBy.length > 0) {
    return {
      text: `Required by ${requiredBy.join(", ")}`,
      hoverText: "",
      title: isPicked
        ? `Picked, and required by ${requiredBy.join(", ")}. Remove dependent mods first.`
        : `Automatically included because ${requiredBy.join(", ")} needs it.`,
      disabled: true,
      pressed: true,
      state: "required",
    };
  }
  if (isPicked) {
    return {
      text: "In pack",
      hoverText: "Remove",
      title: "Click to remove from your pack",
      disabled: false,
      pressed: true,
      state: "picked",
    };
  }
  return {
    text: "Add to pack",
    hoverText: "",
    title: "Add this mod (and any required dependencies) to your pack",
    disabled: false,
    pressed: false,
    state: "idle",
  };
}

export function renderPackToggleButton(
  modId: string,
  resolved: any,
  onClick: () => void,
  extraClass = ""
): HTMLButtonElement {
  const meta = formatToggleMeta(modId, resolved);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `rt-pack-toggle is-${meta.state}${extraClass ? ` ${extraClass}` : ""}`;
  btn.dataset.packToggle = modId;
  btn.setAttribute("aria-pressed", String(meta.pressed));
  btn.title = meta.title;
  btn.disabled = meta.disabled;

  const icon = document.createElement("span");
  icon.className = "rt-pack-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.append(createToggleSvg(meta.state));

  const labelWrap = document.createElement("span");
  labelWrap.className = "rt-pack-toggle-label";
  const defLabel = document.createElement("span");
  defLabel.className = "rt-pack-toggle-label-default";
  defLabel.textContent = meta.text;
  labelWrap.append(defLabel);
  if (meta.hoverText) {
    const hov = document.createElement("span");
    hov.className = "rt-pack-toggle-label-hover";
    hov.setAttribute("aria-hidden", "true");
    hov.textContent = meta.hoverText;
    labelWrap.append(hov);
  }
  btn.append(icon, labelWrap);
  btn.addEventListener("click", onClick);
  return btn;
}

export async function initModPackButtons(): Promise<void> {
  const modPage = document.querySelector<HTMLElement>(".rt-mod-page");
  if (!modPage) return;
  const modId = modPage.dataset.mod;
  if (!modId) return;

  const relRoot = document.body.dataset.relRoot || "";
  let catalog: any;
  try {
    const res = await fetch(`${relRoot}public/packs.json`);
    if (!res.ok) return;
    catalog = await res.json();
  } catch {
    return;
  }
  if (!catalog.mods.some((m: any) => m.id === modId)) return;

  let state = readInitialPackState(catalog);

  const render = () => {
    const resolved = resolvePack(catalog, state.selected, state.ownedDlcs);
    const heading = modPage.querySelector(".rt-mod-heading");
    const sidebarSlot = modPage.querySelector("[data-sidebar-pack-slot]");
    const onToggle = () => {
      state = {
        ...state,
        selected: toggleSelectedMod(catalog, state.selected, modId),
      };
      saveStoredPackState(state);
      syncPackUrlAndLinks(state, catalog);
      emitPackChange(state);
      render();
    };

    if (heading) {
      let ctaRow = heading.querySelector<HTMLElement>(".rt-mod-cta-row");
      const downloadBtn = heading.querySelector<HTMLElement>(".rt-download-button");
      if (!ctaRow) {
        ctaRow = document.createElement("div");
        ctaRow.className = "rt-mod-cta-row";
        if (downloadBtn) downloadBtn.replaceWith(ctaRow);
        else heading.append(ctaRow);
      }
      const btn = renderPackToggleButton(modId, resolved, onToggle, "rt-pack-toggle-lg");
      ctaRow.replaceChildren(btn, ...(downloadBtn ? [downloadBtn] : []));

      if (!heading.hasAttribute("data-no-pack-summary")) {
        let summaryLink = heading.querySelector<HTMLAnchorElement>(".rt-pack-summary-link");
        if (!summaryLink) {
          summaryLink = document.createElement("a");
          summaryLink.className = "rt-pack-summary-link";
          summaryLink.setAttribute("data-catalog-back", "");
          heading.append(summaryLink);
        }
        const count = resolved.loadOrder.length;
        summaryLink.href = `${relRoot}index.html#the-mods`;
        summaryLink.textContent = count > 0 ? `View pack (${count} mod${count === 1 ? "" : "s"}) →` : "Open Pack Builder →";
      }
    }

    if (sidebarSlot) {
      const btn = renderPackToggleButton(modId, resolved, onToggle, "rt-pack-toggle-lg rt-side-pack-btn");
      const back = document.createElement("a");
      back.className = "rt-side-pack-link";
      back.href = `${relRoot}index.html#the-mods`;
      back.setAttribute("data-catalog-back", "");
      const count = resolved.loadOrder.length;
      back.textContent = count > 0 ? `View pack (${count} mod${count === 1 ? "" : "s"}) →` : "Open Pack Builder →";
      sidebarSlot.replaceChildren(btn, back);
    }

    syncPackUrlAndLinks(state, catalog);
  };

  render();
  window.addEventListener("pageshow", () => {
    state = readInitialPackState(catalog);
    render();
  });
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
