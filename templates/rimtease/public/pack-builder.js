import {
  applyPreset,
  decodePackQuery,
  encodePackQuery,
  formatLoadOrderText,
  formatRimSortXml,
  resolvePack,
  toggleSelectedMod
} from "./pack-core.js";

const STORAGE_KEY = "rt-pack-state-v1";
const PACK_PARAM_KEYS = ["pack", "dlcs"];

// Phase 2 hook: wire verified release archives from Cloudflare R2 or a same-origin /api/pack streamer.
export async function downloadPackZip(resolved, catalog) {
  if (!resolved.downloadable) {
    throw new Error(`No verified releases are available yet for RimWorld ${catalog.gameVersion}.`);
  }
  throw new Error("ZIP assembly is not enabled in this preview build.");
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "disabled") node.disabled = Boolean(value);
    else if (key.startsWith("data-")) node.setAttribute(key, String(value));
    else node.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) {
      node.append(child);
    }
  }
  return node;
}

function loadStoredState(catalog) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { selected: [], ownedDlcs: null };
    const parsed = JSON.parse(raw);
    const validMods = new Set(catalog.mods.map(m => m.id));
    const validDlcs = new Set(catalog.dlcs.map(d => d.id));
    const selected = Array.isArray(parsed.selected)
      ? parsed.selected.filter(id => validMods.has(id))
      : [];
    const ownedDlcs = Array.isArray(parsed.ownedDlcs)
      ? parsed.ownedDlcs.filter(id => validDlcs.has(id))
      : null;
    return { selected, ownedDlcs };
  } catch {
    return { selected: [], ownedDlcs: null };
  }
}

function saveStoredState(state) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
      selected: state.selected,
      ownedDlcs: state.ownedDlcs
    }));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function readInitialState(catalog) {
  const decoded = decodePackQuery(location.search, catalog);
  if (decoded.hasPackParam || decoded.hasDlcsParam) {
    return {
      selected: decoded.selected,
      ownedDlcs: decoded.ownedDlcs
    };
  }
  return loadStoredState(catalog);
}

function syncUrlAndLinks(state, catalog) {
  const url = new URL(location.href);
  const packParams = encodePackQuery(state.selected, state.ownedDlcs, catalog);
  for (const key of PACK_PARAM_KEYS) {
    const value = packParams.get(key);
    if (value !== null) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);

  for (const link of document.querySelectorAll("[data-mod-link], [data-catalog-back]")) {
    let target;
    try {
      target = new URL(link.href, location.href);
    } catch {
      continue;
    }
    if (target.origin !== location.origin) continue;
    for (const key of PACK_PARAM_KEYS) {
      const value = packParams.get(key);
      if (value !== null) target.searchParams.set(key, value);
      else target.searchParams.delete(key);
    }
    link.href = target.href;
  }
  return url;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgIcon(className, pathData, strokeWidth = 2.4, extra = null) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(strokeWidth));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathData);
  svg.append(path);
  if (extra) {
    const node = document.createElementNS(SVG_NS, extra.tag);
    for (const [k, v] of Object.entries(extra.attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.append(node);
  }
  return svg;
}

function formatToggleLabel(modId, resolved) {
  const requiredBy = resolved.requiredBy[modId] || [];
  const isPicked = resolved.selected.includes(modId);
  if (requiredBy.length > 0) {
    const label = `Required by ${requiredBy.join(", ")}`;
    return {
      text: label,
      title: isPicked
        ? `Picked, and required by ${requiredBy.join(", ")}. Remove dependent mods first.`
        : `Automatically included because ${requiredBy.join(", ")} needs it.`,
      disabled: true,
      pressed: true,
      state: "required"
    };
  }
  if (isPicked) {
    return {
      text: "In pack",
      hoverText: "Remove",
      title: "Click to remove from your pack",
      disabled: false,
      pressed: true,
      state: "picked"
    };
  }
  return {
    text: "Add to pack",
    title: "Add this mod and its required dependencies to your pack",
    disabled: false,
    pressed: false,
    state: "idle"
  };
}

function applyToggleState(button, modId, resolved) {
  const info = formatToggleLabel(modId, resolved);
  const iconWrap = el("span", { className: "rt-pack-icon", "aria-hidden": "true" });
  if (info.state === "picked") {
    iconWrap.append(
      createSvgIcon("rt-pack-svg-check", "M3 8.5L6.4 11.8L13 4.5"),
      createSvgIcon("rt-pack-svg-remove", "M4 4L12 12M12 4L4 12")
    );
  } else if (info.state === "required") {
    iconWrap.append(
      createSvgIcon("rt-pack-svg-lock", "M5.2 7V5.3a2.8 2.8 0 0 1 5.6 0V7", 1.8, {
        tag: "rect",
        attrs: { x: 3.5, y: 7, width: 9, height: 6.5, rx: 1.2 }
      })
    );
  } else {
    iconWrap.append(
      createSvgIcon("rt-pack-svg-plus", "M8 3.25V12.75M3.25 8H12.75")
    );
  }

  let labelNode;
  if (info.state === "picked") {
    labelNode = el("span", { className: "rt-pack-toggle-label rt-pack-toggle-label-swap" }, [
      el("span", { className: "rt-pack-toggle-label-default", text: info.text }),
      el("span", { className: "rt-pack-toggle-label-hover", "aria-hidden": "true", text: info.hoverText })
    ]);
  } else {
    labelNode = el("span", { className: "rt-pack-toggle-label", text: info.text });
  }

  button.replaceChildren(iconWrap, labelNode);
  button.title = info.title;
  button.disabled = info.disabled;
  button.setAttribute("aria-pressed", String(info.pressed));
  button.dataset.packState = info.state;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = el("textarea", {
    "aria-hidden": "true",
    style: "position:fixed;left:-9999px;top:0;"
  });
  area.value = text;
  document.body.append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("Clipboard unavailable");
}

function downloadTextFile(filename, text, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = el("a", { href: url, download: filename });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function rankRecommendedOptional(resolved, catalog) {
  const modById = new Map(catalog.mods.map(m => [m.id, m]));
  const counts = new Map();
  for (const activeId of resolved.loadOrder) {
    for (const optId of modById.get(activeId)?.optional || []) {
      if (resolved.recommendedOptional.includes(optId)) {
        counts.set(optId, (counts.get(optId) || 0) + 1);
      }
    }
  }
  return [...resolved.recommendedOptional].sort((a, b) => {
    const diff = (counts.get(b) || 0) - (counts.get(a) || 0);
    if (diff !== 0) return diff;
    return (modById.get(a).order - modById.get(b).order) || a.localeCompare(b);
  });
}

function matchesPreset(selected, preset, catalog) {
  const normalized = applyPreset(catalog, preset.id);
  return normalized.length === selected.length && normalized.every((id, idx) => id === selected[idx]);
}

function resolveCatalogHref(path, currentParams) {
  if (!path) return null;
  const base = new URL(path, location.href);
  if (base.origin === location.origin) {
    base.search = currentParams.toString();
  }
  return base.href;
}

function setupIndexCards(catalogRoot, onToggle) {
  const cards = [...catalogRoot.querySelectorAll("[data-mod-card]")];
  const buttons = new Map();
  for (const card of cards) {
    const modId = card.dataset.modCard;
    const copy = card.querySelector(".rt-card-copy");
    const more = card.querySelector(".rt-card-more");
    if (!copy || !more) continue;
    let actions = copy.querySelector(".rt-card-actions");
    if (!actions) {
      actions = el("div", { className: "rt-card-actions" });
      more.replaceWith(actions);
      actions.append(more);
    }
    const button = el("button", {
      type: "button",
      className: "rt-pack-toggle",
      "data-pack-toggle": modId,
      text: "Add to pack"
    });
    button.addEventListener("click", () => onToggle(modId));
    actions.append(button);
    buttons.set(modId, button);
  }
  return { cards, buttons };
}

function setupModPageControls(modPage, onToggle) {
  const modId = modPage.dataset.mod;
  const heading = modPage.querySelector(".rt-mod-heading");
  const downloadBtn = heading?.querySelector(".rt-download-button");
  if (!heading) return null;

  const hideMastheadToggle = heading.hasAttribute("data-no-masthead-pack")
    && !!modPage.querySelector("[data-sidebar-pack-slot]");
  let toggleBtn = null;
  if (!hideMastheadToggle) {
    let ctaRow = heading.querySelector(".rt-mod-cta-row");
    if (!ctaRow) {
      ctaRow = el("div", { className: "rt-mod-cta-row" });
      if (downloadBtn) downloadBtn.replaceWith(ctaRow);
      else heading.append(ctaRow);
    }
    toggleBtn = el("button", {
      type: "button",
      className: "rt-pack-toggle rt-pack-toggle-lg",
      "data-pack-toggle": modId,
      text: "Add to pack"
    });
    toggleBtn.addEventListener("click", () => onToggle(modId));
    ctaRow.append(toggleBtn);
    if (downloadBtn) ctaRow.append(downloadBtn);
  }

  const existingBack = modPage.querySelector("[data-catalog-back]");
  const hideMastheadSummary = heading.hasAttribute("data-no-pack-summary");
  let summaryLink = null;
  if (existingBack && !hideMastheadSummary) {
    summaryLink = el("a", {
      className: "rt-pack-summary-link",
      href: existingBack.href,
      "data-catalog-back": ""
    });
    heading.append(summaryLink);
  }

  let sidebarToggleBtn = null;
  let sidebarSummaryLink = null;
  const sidebarSlot = modPage.querySelector("[data-sidebar-pack-slot]");
  if (sidebarSlot) {
    sidebarToggleBtn = el("button", {
      type: "button",
      className: "rt-pack-toggle rt-pack-toggle-lg rt-side-pack-btn",
      "data-pack-toggle": modId,
      text: "Add to pack"
    });
    sidebarToggleBtn.addEventListener("click", () => onToggle(modId));
    sidebarSummaryLink = el("a", {
      className: "rt-side-pack-link",
      href: existingBack?.href || "../index.html#the-mods",
      "data-catalog-back": ""
    });
    sidebarSlot.replaceChildren(sidebarToggleBtn, sidebarSummaryLink);
  }

  return {
    modId,
    toggleBtns: [toggleBtn, sidebarToggleBtn].filter(Boolean),
    summaryLinks: [summaryLink, sidebarSummaryLink].filter(Boolean)
  };
}

function renderPanel(panel, state, resolved, catalog, shareUrl, handlers, feedbackState, uiState) {
  const prevScroll = panel.querySelector(".rt-pack-scroll")?.scrollTop || 0;
  const modById = new Map(catalog.mods.map(m => [m.id, m]));
  const dlcById = new Map(catalog.dlcs.map(d => [d.id, d]));
  const count = resolved.loadOrder.length;
  const isOpen = panel.dataset.drawerOpen === "true";
  const missingSet = new Set(resolved.missingDlcs);
  const requiredDlcSet = new Set(resolved.requiredDlcs);
  const ownedSet = state.ownedDlcs === null ? null : new Set(state.ownedDlcs);

  // Mobile bottom-drawer toggle bar
  const drawerMissingBadge = resolved.missingDlcs.length > 0
    ? el("span", {
      className: "rt-pack-drawer-alert",
      text: `${resolved.missingDlcs.length} missing DLC`
    })
    : null;

  const drawerToggle = el("button", {
    type: "button",
    className: "rt-pack-drawer-toggle",
    "aria-expanded": String(isOpen),
    "aria-controls": "pack-builder-body"
  }, [
    el("span", { className: "rt-pack-drawer-title" }, [
      el("span", {
        className: "rt-pack-drawer-label",
        text: count > 0 ? `Your pack · ${count} ${count === 1 ? "mod" : "mods"}` : "Your pack · Empty"
      }),
      drawerMissingBadge
    ]),
    el("span", {
      className: "rt-pack-drawer-chevron",
      "aria-hidden": "true",
      text: isOpen ? "▾" : "▴"
    })
  ]);
  drawerToggle.addEventListener("click", () => {
    panel.dataset.drawerOpen = String(!isOpen);
    handlers.rerender();
  });

  // A. Pinned RimWorld header
  const clearBtn = state.selected.length > 0
    ? el("button", {
      type: "button",
      className: "rt-pack-clear-btn",
      title: "Remove all mods from your pack",
      text: "Clear"
    })
    : null;
  if (clearBtn) clearBtn.addEventListener("click", handlers.clear);

  const headerTop = el("div", { className: "rt-pack-header-top" }, [
    el("div", { className: "rt-pack-header-title" }, [
      el("h2", { id: "pack-builder-title", text: "Your pack" }),
      el("span", {
        className: "rt-pack-count" + (count > 0 ? " is-active" : ""),
        role: "status",
        "aria-live": "polite",
        text: count === 0 ? "Empty" : `${count} ${count === 1 ? "mod" : "mods"}`
      })
    ]),
    clearBtn
  ]);

  let summaryRow = null;
  if (count > 0) {
    const summaryParts = [
      el("span", { className: "rt-pack-stat" }, [
        el("span", { className: "rt-pack-dot is-picked", "aria-hidden": "true" }),
        el("span", { text: `${resolved.selected.length} picked` })
      ])
    ];
    if (resolved.autoRequired.length > 0) {
      summaryParts.push(el("span", { className: "rt-pack-stat" }, [
        el("span", { className: "rt-pack-dot is-auto", "aria-hidden": "true" }),
        el("span", { text: `${resolved.autoRequired.length} auto` })
      ]));
    }
    let dlcSummary = null;
    if (resolved.missingDlcs.length > 0) {
      dlcSummary = el("span", {
        className: "rt-pack-stat-alert",
        text: `${resolved.missingDlcs.length} missing DLC`
      });
    } else if (resolved.requiredDlcs.length > 0) {
      dlcSummary = el("span", {
        className: "rt-pack-stat-dlc",
        title: `Requires: ${resolved.requiredDlcs.map(id => dlcById.get(id)?.name || id).join(", ")}`,
        text: resolved.requiredDlcs.map(id => dlcById.get(id)?.name || id).join(", ")
      });
    }
    summaryRow = el("div", { className: "rt-pack-summary" }, [
      el("div", { className: "rt-pack-stats" }, summaryParts),
      dlcSummary
    ]);
  }

  const header = el("div", { className: "rt-pack-header" }, [headerTop, summaryRow]);

  // B. Pinned Owned DLCs bar directly under header (always accessible without scrolling)
  const dlcStatusClass = resolved.missingDlcs.length > 0
    ? " is-missing"
    : state.ownedDlcs === null
      ? ""
      : " is-set";
  const dlcStatusText = resolved.missingDlcs.length > 0
    ? `${resolved.missingDlcs.length} missing`
    : state.ownedDlcs === null
      ? "Not set"
      : `${state.ownedDlcs.length}/${catalog.dlcs.length}`;

  const allDlcsBtn = el("button", { type: "button", className: "rt-pack-mini-btn", text: "All" });
  allDlcsBtn.addEventListener("click", () => handlers.setDlcs(catalog.dlcs.map(d => d.id)));
  const noneDlcsBtn = el("button", { type: "button", className: "rt-pack-mini-btn", text: "None" });
  noneDlcsBtn.addEventListener("click", () => handlers.setDlcs([]));
  const resetDlcsBtn = state.ownedDlcs !== null
    ? el("button", { type: "button", className: "rt-pack-mini-btn", text: "Reset" })
    : null;
  if (resetDlcsBtn) resetDlcsBtn.addEventListener("click", () => handlers.setDlcs(null));

  const dlcChips = catalog.dlcs.map(dlc => {
    const isOwned = ownedSet ? ownedSet.has(dlc.id) : false;
    const isMissing = missingSet.has(dlc.id);
    const isNeeded = requiredDlcSet.has(dlc.id);
    const checkedState = ownedSet === null ? "mixed" : String(isOwned);
    const chip = el("button", {
      type: "button",
      role: "checkbox",
      "aria-checked": checkedState,
      className: `rt-pack-dlc-chip is-${dlc.id}`
        + (isOwned ? " is-owned" : "")
        + (isMissing ? " is-missing" : "")
        + (isNeeded ? " is-needed" : "")
        + (ownedSet === null ? " is-unset" : ""),
      title: isMissing
        ? `${dlc.fullName} — required by your pack (click to mark owned)`
        : isNeeded
          ? `${dlc.fullName} — required by your pack`
          : `${dlc.fullName} — click to toggle owned`
    }, [
      el("span", { className: "rt-pack-dlc-chip-dot", "aria-hidden": "true" }),
      el("span", { className: "rt-pack-dlc-chip-name", text: dlc.name })
    ]);
    chip.addEventListener("click", () => handlers.toggleDlc(dlc.id));
    return chip;
  });

  const dlcBar = el("div", { className: "rt-pack-dlc-bar" }, [
    el("div", { className: "rt-pack-dlc-bar-head" }, [
      el("div", { className: "rt-pack-dlc-bar-left" }, [
        el("span", { className: "rt-pack-label", text: "Owned DLCs" }),
        el("span", { className: "rt-pack-dlc-status" + dlcStatusClass, text: dlcStatusText })
      ]),
      el("div", { className: "rt-pack-mini-actions" }, [allDlcsBtn, noneDlcsBtn, resetDlcsBtn])
    ]),
    el("div", { className: "rt-pack-dlc-chips", role: "group", "aria-label": "Owned RimWorld DLCs" }, dlcChips)
  ]);

  // C. Scrollable middle pane
  const scrollChildren = [];

  if (count === 0) {
    const presetCards = (catalog.presets || []).map(preset => {
      const resolvedPreset = resolvePack(catalog, applyPreset(catalog, preset.id));
      const total = resolvedPreset.loadOrder.length;
      const card = el("button", {
        type: "button",
        className: "rt-pack-preset-card"
      }, [
        el("div", { className: "rt-pack-preset-card-top" }, [
          el("span", { className: "rt-pack-preset-name", text: preset.label }),
          el("span", { className: "rt-pack-preset-count", text: `${total} ${total === 1 ? "mod" : "mods"}` })
        ]),
        el("span", { className: "rt-pack-preset-desc", text: preset.description })
      ]);
      card.addEventListener("click", () => handlers.applyPreset(preset.id));
      return card;
    });

    scrollChildren.push(
      el("div", { className: "rt-pack-empty-hero" }, [
        el("p", {
          className: "rt-pack-empty-desc",
          text: "Start from a preset or click Add to pack on any mod:"
        })
      ]),
      el("div", { className: "rt-pack-preset-cards", "aria-label": "Starter presets" }, presetCards)
    );
  } else {
    if (resolved.missingDlcs.length > 0) {
      const names = resolved.missingDlcs.map(id => dlcById.get(id)?.name || id).join(", ");
      scrollChildren.push(el("div", { className: "rt-pack-warning", role: "alert" }, [
        createSvgIcon("rt-pack-warning-icon", "M8 2.2L14 13H2L8 2.2zM8 6.3v3M8 11.2v.15", 1.7),
        el("div", { className: "rt-pack-warning-copy" }, [
          el("strong", { text: `Missing DLC: ${names}` }),
          el("span", { text: "Toggle owned DLCs above or remove the DLC mod." })
        ])
      ]));
    }

    const orderItems = resolved.loadOrder.map((id, idx) => {
      const mod = modById.get(id);
      const isPicked = resolved.selected.includes(id);
      const reqBy = resolved.requiredBy[id] || [];
      const linkHref = mod.page
        ? resolveCatalogHref(mod.page, shareUrl.searchParams)
        : mod.externalUrl;

      const originIcon = isPicked
        ? el("span", { className: "rt-pack-origin is-picked", title: "Picked by you", "aria-label": "Picked" }, [
          createSvgIcon("rt-pack-origin-svg", "M3 8.5L6.4 11.8L13 4.5", 2.4)
        ])
        : el("span", {
          className: "rt-pack-origin is-auto",
          title: reqBy.length ? `Required by ${reqBy.join(", ")}` : "Required dependency",
          "aria-label": "Auto-required"
        }, [
          createSvgIcon("rt-pack-origin-svg", "M5.2 7V5.3a2.8 2.8 0 0 1 5.6 0V7", 1.8, {
            tag: "rect",
            attrs: { x: 3.5, y: 7, width: 9, height: 6.5, rx: 1.2 }
          })
        ]);

      const nameNode = linkHref
        ? el("a", {
          className: "rt-pack-item-name",
          href: linkHref,
          title: mod.name,
          ...(mod.page ? { "data-mod-link": "" } : { target: "_blank", rel: "noopener noreferrer" }),
          text: mod.name
        })
        : el("span", { className: "rt-pack-item-name", title: mod.name, text: mod.name });

      const dlcTags = (mod.requiresDlc || []).map(dlcId => {
        const dlcName = dlcById.get(dlcId)?.name || dlcId;
        const isMissing = missingSet.has(dlcId);
        return el("span", {
          className: `rt-pack-dlc-tag is-${dlcId}` + (isMissing ? " is-missing" : ""),
          title: isMissing ? `${dlcName} is missing` : `Requires ${dlcName} DLC`,
          text: dlcName
        });
      });

      let endControl = null;
      if (isPicked && reqBy.length === 0) {
        endControl = el("button", {
          type: "button",
          className: "rt-pack-remove",
          "aria-label": `Remove ${mod.name} from pack`,
          title: `Remove ${mod.name}`
        }, [createSvgIcon("rt-pack-remove-svg", "M4 4L12 12M12 4L4 12", 2.2)]);
        endControl.addEventListener("click", () => handlers.toggleMod(id));
      } else if (reqBy.length > 0) {
        endControl = el("span", {
          className: "rt-pack-dep-tag",
          title: `Required by ${reqBy.join(", ")}`,
          text: `↳ ${reqBy.length}`
        });
      }

      return el("li", { className: "rt-pack-item" + (isPicked ? " is-picked" : " is-auto") }, [
        el("span", { className: "rt-pack-index", "aria-hidden": "true", text: String(idx + 1) }),
        originIcon,
        el("div", { className: "rt-pack-item-main" }, [nameNode, ...dlcTags]),
        el("div", { className: "rt-pack-item-end" }, [endControl])
      ]);
    });

    scrollChildren.push(
      el("section", { className: "rt-pack-section", "aria-label": "Resolved load order" }, [
        el("div", { className: "rt-pack-section-head" }, [
          el("span", { className: "rt-pack-label", text: `Load order · RW ${catalog.gameVersion}` })
        ]),
        el("ol", { className: "rt-pack-order" }, orderItems)
      ])
    );

    const presetPills = (catalog.presets || []).map(preset => {
      const active = matchesPreset(state.selected, preset, catalog);
      const pill = el("button", {
        type: "button",
        className: "rt-pack-preset-pill" + (active ? " is-active" : ""),
        "aria-pressed": String(active),
        title: preset.description,
        text: preset.pillLabel || preset.label
      });
      pill.addEventListener("click", () => handlers.applyPreset(preset.id));
      return pill;
    });

    scrollChildren.push(
      el("section", { className: "rt-pack-presets-bar", "aria-label": "Switch preset" }, [
        el("span", { className: "rt-pack-label", text: "Presets" }),
        el("div", { className: "rt-pack-preset-pills" }, presetPills)
      ])
    );

    if (resolved.recommendedOptional.length > 0) {
      const ranked = rankRecommendedOptional(resolved, catalog);
      const shown = ranked.slice(0, 6);
      const overflowCount = ranked.length - shown.length;
      const optDrawer = el("details", { className: "rt-pack-opt-drawer" });
      if (uiState.optOpen) optDrawer.open = true;

      const optSummary = el("summary", { className: "rt-pack-opt-summary" }, [
        el("span", { className: "rt-pack-label", text: "Pairs well with" }),
        el("span", { className: "rt-pack-opt-summary-right" }, [
          el("span", { className: "rt-pack-opt-count", text: String(ranked.length) }),
          createSvgIcon("rt-pack-dlc-chevron", "M4 6.2L8 10.2L12 6.2", 2)
        ])
      ]);
      optSummary.addEventListener("click", () => {
        uiState.optOpen = !optDrawer.open;
      });

      const optButtons = shown.map(optId => {
        const optMod = modById.get(optId);
        const btn = el("button", {
          type: "button",
          className: "rt-pack-opt-btn",
          title: `Add optional pairing: ${optMod.name}`
        }, [
          createSvgIcon("rt-pack-opt-svg", "M8 3.25V12.75M3.25 8H12.75", 2.3),
          el("span", { text: optMod.name })
        ]);
        btn.addEventListener("click", () => handlers.toggleMod(optId));
        return btn;
      });

      const optBody = el("div", { className: "rt-pack-opt-body" }, [
        el("div", { className: "rt-pack-opt-list" }, optButtons),
        overflowCount > 0
          ? el("span", { className: "rt-pack-opt-more", text: `+${overflowCount} more in catalogue` })
          : null
      ]);

      optDrawer.append(optSummary, optBody);
      scrollChildren.push(optDrawer);
    }
  }

  const scrollArea = el("div", { className: "rt-pack-scroll" }, scrollChildren);

  // D. Compact 2-row pinned footer
  let footer;
  if (count === 0) {
    footer = el("div", { className: "rt-pack-footer is-idle" }, [
      el("p", {
        className: "rt-pack-footer-idle",
        text: `RimWorld ${catalog.gameVersion} · Dependencies auto-resolve`
      })
    ]);
  } else {
    const zipBtn = el("button", {
      type: "button",
      className: "rt-pack-zip-primary" + (resolved.downloadable ? " is-ready" : ""),
      disabled: !resolved.downloadable,
      title: resolved.downloadable
        ? "Download assembled pack (.zip)"
        : `No releases yet for RimWorld ${catalog.gameVersion} — export RimSort XML or copy load order below`
    }, [
      createSvgIcon("rt-pack-btn-svg", "M8 2.5v7.6M4.9 7.3L8 10.4l3.1-3.1M2.5 13h11", 1.85),
      el("span", { text: "Download pack (.zip)" }),
      resolved.downloadable ? null : el("span", { className: "rt-pack-soon-tag", text: "Soon" })
    ]);
    zipBtn.addEventListener("click", handlers.download);

    const xmlBtn = el("button", {
      type: "button",
      className: "rt-pack-sec-btn",
      title: "Download RimWorld ModsConfig.xml / RimSort modlist"
    }, [
      createSvgIcon("rt-pack-btn-svg", "M5.3 4.5L2.5 8l2.8 3.5M10.7 4.5L13.5 8l-2.8 3.5M9.1 3L6.9 13", 1.65),
      el("span", { text: "RimSort XML" })
    ]);
    xmlBtn.addEventListener("click", handlers.exportXml);

    const copyOrderBtn = el("button", {
      type: "button",
      className: "rt-pack-sec-btn",
      title: "Copy numbered load order"
    }, [
      createSvgIcon("rt-pack-btn-svg", "M10.5 3.5H12a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1h1.5", 1.65, {
        tag: "rect",
        attrs: { x: 5.5, y: 2, width: 5, height: 2.6, rx: 0.7 }
      }),
      el("span", { text: "Copy order" })
    ]);
    copyOrderBtn.addEventListener("click", handlers.copyOrder);

    const copyLinkBtn = el("button", {
      type: "button",
      className: "rt-pack-sec-btn",
      title: "Copy shareable pack URL"
    }, [
      createSvgIcon("rt-pack-btn-svg", "M6.8 9.2l2.4-2.4M8.9 4.7l1.2-1.2a2.6 2.6 0 0 1 3.7 3.7l-1.2 1.2M7.1 11.3l-1.2 1.2a2.6 2.6 0 0 1-3.7-3.7l1.2-1.2", 1.65),
      el("span", { text: "Share" })
    ]);
    copyLinkBtn.addEventListener("click", handlers.copyLink);

    const feedbackEl = el("p", {
      className: "rt-pack-feedback" + (feedbackState.isError ? " is-error" : ""),
      role: "status",
      "aria-live": "polite",
      text: feedbackState.text
    });

    footer = el("div", { className: "rt-pack-footer" }, [
      zipBtn,
      el("div", { className: "rt-pack-util-row" }, [xmlBtn, copyOrderBtn, copyLinkBtn]),
      feedbackState.text ? feedbackEl : null
    ]);
  }

  const body = el("div", { className: "rt-pack-body", id: "pack-builder-body" }, [
    header,
    dlcBar,
    scrollArea,
    footer
  ]);

  panel.replaceChildren(drawerToggle, body);
  panel.classList.toggle("is-empty", count === 0);
  if (prevScroll > 0) scrollArea.scrollTop = prevScroll;
}

export async function initPackBuilder() {
  const catalogRoot = document.querySelector(".rt-catalog");
  const modPage = document.querySelector(".rt-mod-page");
  const panel = document.querySelector("#pack-builder");
  if (!catalogRoot && !modPage) return;

  let catalog;
  try {
    const response = await fetch(new URL("./packs.json", import.meta.url));
    if (!response.ok) return;
    catalog = await response.json();
  } catch {
    return;
  }

  let state = readInitialState(catalog);
  let feedbackState = { text: "", isError: false };
  let feedbackTimer = null;
  const uiState = { optOpen: false };

  const showFeedback = (text, isError = false) => {
    feedbackState = { text, isError };
    if (feedbackTimer) clearTimeout(feedbackTimer);
    render();
    feedbackTimer = setTimeout(() => {
      feedbackState = { text: "", isError: false };
      render();
    }, 3200);
  };

  let indexUi = null;
  let modUi = null;

  const getShareUrl = () => syncUrlAndLinks(state, catalog);

  const render = () => {
    saveStoredState(state);
    const resolved = resolvePack(catalog, state.selected, state.ownedDlcs);
    const shareUrl = getShareUrl();

    if (indexUi) {
      for (const card of indexUi.cards) {
        const modId = card.dataset.modCard;
        const button = indexUi.buttons.get(modId);
        if (button) applyToggleState(button, modId, resolved);
        const isPicked = resolved.selected.includes(modId);
        const isRequired = Boolean(resolved.requiredBy[modId]?.length);
        card.classList.toggle("is-picked", isPicked && !isRequired);
        card.classList.toggle("is-required", isRequired);
      }
    }

    if (modUi) {
      for (const btn of modUi.toggleBtns) {
        applyToggleState(btn, modUi.modId, resolved);
      }
      const count = resolved.loadOrder.length;
      const summaryText = count > 0
        ? `Your pack · ${count} ${count === 1 ? "mod" : "mods"} →`
        : "Open Pack Builder →";
      for (const link of modUi.summaryLinks) {
        link.textContent = summaryText;
      }
    }

    if (panel) {
      renderPanel(panel, state, resolved, catalog, shareUrl, handlers, feedbackState, uiState);
    }
  };

  const handlers = {
    rerender: () => render(),
    toggleMod: modId => {
      state = {
        ...state,
        selected: toggleSelectedMod(catalog, state.selected, modId)
      };
      render();
    },
    applyPreset: presetId => {
      state = {
        ...state,
        selected: applyPreset(catalog, presetId)
      };
      render();
    },
    clear: () => {
      state = { ...state, selected: [] };
      render();
    },
    setDlcs: ownedDlcs => {
      state = { ...state, ownedDlcs };
      render();
    },
    toggleDlc: dlcId => {
      if (state.ownedDlcs === null) {
        state = { ...state, ownedDlcs: [dlcId] };
      } else {
        const next = new Set(state.ownedDlcs);
        if (next.has(dlcId)) next.delete(dlcId);
        else next.add(dlcId);
        state = {
          ...state,
          ownedDlcs: catalog.dlcs.map(d => d.id).filter(id => next.has(id))
        };
      }
      render();
    },
    copyLink: async () => {
      const shareUrl = getShareUrl();
      try {
        await copyText(shareUrl.href);
        showFeedback("Share link copied.");
      } catch {
        showFeedback("Copy failed. Copy the address bar URL instead.", true);
      }
    },
    copyOrder: async () => {
      const resolved = resolvePack(catalog, state.selected, state.ownedDlcs);
      try {
        await copyText(formatLoadOrderText(resolved, catalog));
        showFeedback("Load order copied.");
      } catch {
        showFeedback("Copy failed. Try Export JSON instead.", true);
      }
    },
    exportXml: () => {
      const resolved = resolvePack(catalog, state.selected, state.ownedDlcs);
      downloadTextFile("rimtease-modlist.xml", formatRimSortXml(resolved, catalog), "application/xml;charset=utf-8");
      showFeedback("Exported rimtease-modlist.xml.");
    },
    download: async () => {
      const resolved = resolvePack(catalog, state.selected, state.ownedDlcs);
      try {
        await downloadPackZip(resolved, catalog);
      } catch (err) {
        showFeedback(err.message || "Downloads are not available yet.", true);
      }
    }
  };

  if (catalogRoot) indexUi = setupIndexCards(catalogRoot, handlers.toggleMod);
  if (modPage) modUi = setupModPageControls(modPage, handlers.toggleMod);

  window.addEventListener("pageshow", () => {
    state = readInitialState(catalog);
    render();
  });

  render();
}
