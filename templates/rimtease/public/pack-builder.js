import {
  applyPreset,
  buildPackRecipe,
  decodePackQuery,
  encodePackQuery,
  formatLoadOrderText,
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

function downloadJsonFile(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = el("a", { href: url, download: filename });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  if (!heading || !downloadBtn) return null;

  let ctaRow = heading.querySelector(".rt-mod-cta-row");
  if (!ctaRow) {
    ctaRow = el("div", { className: "rt-mod-cta-row" });
    downloadBtn.replaceWith(ctaRow);
  }
  const toggleBtn = el("button", {
    type: "button",
    className: "rt-pack-toggle rt-pack-toggle-lg",
    "data-pack-toggle": modId,
    text: "Add to pack"
  });
  toggleBtn.addEventListener("click", () => onToggle(modId));
  ctaRow.append(toggleBtn, downloadBtn);

  const existingBack = modPage.querySelector("[data-catalog-back]");
  let summaryLink = null;
  if (existingBack) {
    summaryLink = el("a", {
      className: "rt-pack-summary-link",
      href: existingBack.href,
      "data-catalog-back": ""
    });
    heading.append(summaryLink);
  }
  return { modId, toggleBtn, summaryLink };
}

function renderPanel(panel, state, resolved, catalog, shareUrl, handlers, feedbackState) {
  const modById = new Map(catalog.mods.map(m => [m.id, m]));
  const dlcById = new Map(catalog.dlcs.map(d => [d.id, d]));
  const count = resolved.loadOrder.length;
  const isOpen = panel.dataset.drawerOpen === "true";

  const drawerToggle = el("button", {
    type: "button",
    className: "rt-pack-drawer-toggle",
    "aria-expanded": String(isOpen),
    "aria-controls": "pack-builder-body"
  }, [
    el("span", {
      className: "rt-pack-drawer-label",
      text: count > 0 ? `Your pack · ${count} ${count === 1 ? "mod" : "mods"}` : "Your pack · Empty"
    }),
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

  const clearBtn = el("button", {
    type: "button",
    className: "rt-pack-link-btn",
    disabled: state.selected.length === 0,
    text: "Clear"
  });
  clearBtn.addEventListener("click", handlers.clear);

  const header = el("div", { className: "rt-pack-header" }, [
    el("div", {}, [
      el("span", { className: "rt-kicker", text: "Pack builder" }),
      el("h2", { id: "pack-builder-title", text: "Your pack" })
    ]),
    el("div", { className: "rt-pack-header-meta" }, [
      el("span", {
        className: "rt-pack-count",
        role: "status",
        "aria-live": "polite",
        text: count === 0 ? "0 mods" : `${count} ${count === 1 ? "mod" : "mods"}`
      }),
      clearBtn
    ])
  ]);

  const previewBanner = el("p", {
    className: "rt-pack-preview-note",
    text: "Preview only · Dependencies auto-resolve for RimWorld " + catalog.gameVersion + ". No releases yet."
  });

  const presetButtons = (catalog.presets || []).map(preset => {
    const active = matchesPreset(state.selected, preset, catalog);
    const btn = el("button", {
      type: "button",
      className: "rt-pack-pill" + (active ? " is-active" : ""),
      "aria-pressed": String(active),
      title: preset.description,
      text: preset.label
    });
    btn.addEventListener("click", () => handlers.applyPreset(preset.id));
    return btn;
  });

  const presetsSection = el("section", { className: "rt-pack-section", "aria-label": "Presets" }, [
    el("div", { className: "rt-pack-section-head" }, [
      el("span", { className: "rt-pack-label", text: "Quick presets" })
    ]),
    el("div", { className: "rt-pack-pills" }, presetButtons)
  ]);

  const allDlcsBtn = el("button", {
    type: "button",
    className: "rt-pack-mini-btn",
    text: "All"
  });
  allDlcsBtn.addEventListener("click", () => handlers.setDlcs(catalog.dlcs.map(d => d.id)));

  const noneDlcsBtn = el("button", {
    type: "button",
    className: "rt-pack-mini-btn",
    text: "None"
  });
  noneDlcsBtn.addEventListener("click", () => handlers.setDlcs([]));

  const resetDlcsBtn = state.ownedDlcs !== null
    ? el("button", {
      type: "button",
      className: "rt-pack-mini-btn",
      text: "Any"
    })
    : null;
  if (resetDlcsBtn) {
    resetDlcsBtn.addEventListener("click", () => handlers.setDlcs(null));
  }

  const missingSet = new Set(resolved.missingDlcs);
  const ownedSet = state.ownedDlcs === null ? null : new Set(state.ownedDlcs);

  const dlcPills = catalog.dlcs.map(dlc => {
    const isOwned = ownedSet ? ownedSet.has(dlc.id) : false;
    const isMissing = missingSet.has(dlc.id);
    const pill = el("button", {
      type: "button",
      className: "rt-pack-pill rt-pack-dlc-pill"
        + (isOwned ? " is-owned" : "")
        + (isMissing ? " is-missing" : ""),
      "aria-pressed": ownedSet ? String(isOwned) : "mixed",
      title: dlc.fullName,
      text: dlc.name
    });
    pill.addEventListener("click", () => handlers.toggleDlc(dlc.id));
    return pill;
  });

  const dlcHint = state.ownedDlcs === null
    ? "Optional: mark DLCs you own to flag missing requirements."
    : state.ownedDlcs.length === 0
      ? "Marked as owning no DLCs."
      : `${state.ownedDlcs.length} of ${catalog.dlcs.length} owned.`;

  const dlcSection = el("section", { className: "rt-pack-section", "aria-label": "Owned RimWorld DLCs" }, [
    el("div", { className: "rt-pack-section-head" }, [
      el("span", { className: "rt-pack-label", text: "My DLCs" }),
      el("div", { className: "rt-pack-mini-actions" }, [allDlcsBtn, noneDlcsBtn, resetDlcsBtn])
    ]),
    el("div", { className: "rt-pack-pills" }, dlcPills),
    el("p", { className: "rt-pack-hint", text: dlcHint })
  ]);

  let warningBanner = null;
  if (resolved.missingDlcs.length > 0) {
    const names = resolved.missingDlcs.map(id => dlcById.get(id)?.name || id).join(", ");
    warningBanner = el("div", {
      className: "rt-pack-warning",
      role: "alert"
    }, [
      el("strong", { text: "Missing DLC" + (resolved.missingDlcs.length > 1 ? "s" : "") + ": " + names }),
      el("span", { text: "Uncheck the DLC extension or update your owned DLCs above." })
    ]);
  }

  let orderContent;
  if (count === 0) {
    orderContent = el("p", {
      className: "rt-pack-empty",
      text: "Pick mods from the catalogue or start with a preset."
    });
  } else {
    const items = resolved.loadOrder.map((id, idx) => {
      const mod = modById.get(id);
      const isPicked = resolved.selected.includes(id);
      const reqBy = resolved.requiredBy[id] || [];
      const linkHref = mod.page
        ? resolveCatalogHref(mod.page, shareUrl.searchParams)
        : mod.externalUrl;

      const nameNode = linkHref
        ? el("a", {
          href: linkHref,
          ...(mod.page ? { "data-mod-link": "" } : { target: "_blank", rel: "noopener noreferrer" }),
          text: mod.name
        })
        : el("span", { text: mod.name });

      const badges = [];
      if (isPicked) {
        badges.push(el("span", { className: "rt-pack-badge is-picked", text: "Picked" }));
      }
      if (reqBy.length > 0) {
        badges.push(el("span", {
          className: "rt-pack-badge is-required",
          text: `Required by ${reqBy.join(", ")}`
        }));
      }
      for (const dlcId of mod.requiresDlc || []) {
        const dlcName = dlcById.get(dlcId)?.name || dlcId;
        badges.push(el("span", {
          className: "rt-pack-badge" + (missingSet.has(dlcId) ? " is-missing" : " is-dlc"),
          text: missingSet.has(dlcId) ? `${dlcName} missing` : dlcName
        }));
      }

      let removeBtn = null;
      if (isPicked && reqBy.length === 0) {
        removeBtn = el("button", {
          type: "button",
          className: "rt-pack-remove",
          "aria-label": `Remove ${mod.name} from pack`,
          title: `Remove ${mod.name}`,
          text: "×"
        });
        removeBtn.addEventListener("click", () => handlers.toggleMod(id));
      }

      return el("li", { className: "rt-pack-item" + (isPicked ? " is-picked" : " is-required") }, [
        el("span", { className: "rt-pack-index", "aria-hidden": "true", text: String(idx + 1) }),
        el("div", { className: "rt-pack-item-body" }, [
          el("div", { className: "rt-pack-item-title" }, [nameNode, removeBtn]),
          el("div", { className: "rt-pack-item-badges" }, badges)
        ])
      ]);
    });
    orderContent = el("ol", { className: "rt-pack-order" }, items);
  }

  const orderSection = el("section", { className: "rt-pack-section", "aria-label": "Resolved load order" }, [
    el("div", { className: "rt-pack-section-head" }, [
      el("span", { className: "rt-pack-label", text: "Load order" })
    ]),
    warningBanner,
    orderContent
  ]);

  let optionalSection = null;
  if (resolved.recommendedOptional.length > 0) {
    const optButtons = resolved.recommendedOptional.map(optId => {
      const optMod = modById.get(optId);
      const btn = el("button", {
        type: "button",
        className: "rt-pack-opt-btn",
        text: `+ Add ${optMod.name}`
      });
      btn.addEventListener("click", () => handlers.toggleMod(optId));
      return btn;
    });
    optionalSection = el("section", { className: "rt-pack-section", "aria-label": "Optional additions" }, [
      el("span", { className: "rt-pack-label", text: "Optional pairings" }),
      el("div", { className: "rt-pack-pills" }, optButtons)
    ]);
  }

  const copyLinkBtn = el("button", {
    type: "button",
    className: "rt-pack-action-btn",
    text: "Copy share link"
  });
  copyLinkBtn.addEventListener("click", handlers.copyLink);

  const copyOrderBtn = el("button", {
    type: "button",
    className: "rt-pack-action-btn",
    disabled: count === 0,
    text: "Copy load order"
  });
  copyOrderBtn.addEventListener("click", handlers.copyOrder);

  const exportBtn = el("button", {
    type: "button",
    className: "rt-pack-action-btn",
    disabled: count === 0,
    text: "Export JSON"
  });
  exportBtn.addEventListener("click", handlers.exportJson);

  const downloadBtn = el("button", {
    type: "button",
    className: "rt-pack-download-btn",
    disabled: !resolved.downloadable,
    title: resolved.downloadable ? "Download assembled ZIP" : "Preview only · No releases yet",
    text: "Download ZIP"
  });
  downloadBtn.addEventListener("click", handlers.download);

  const feedbackEl = el("p", {
    className: "rt-pack-feedback" + (feedbackState.isError ? " is-error" : ""),
    role: "status",
    "aria-live": "polite",
    text: feedbackState.text
  });

  const footer = el("div", { className: "rt-pack-footer" }, [
    el("div", { className: "rt-pack-actions-grid" }, [copyLinkBtn, copyOrderBtn, exportBtn]),
    downloadBtn,
    el("span", {
      className: "rt-pack-download-note",
      text: resolved.downloadable ? "Verified releases ready." : "Preview only · No releases yet"
    }),
    feedbackState.text ? feedbackEl : null
  ]);

  const body = el("div", { className: "rt-pack-body", id: "pack-builder-body" }, [
    header,
    previewBanner,
    presetsSection,
    dlcSection,
    orderSection,
    optionalSection,
    footer
  ]);

  panel.replaceChildren(drawerToggle, body);
  panel.classList.toggle("is-empty", count === 0);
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
      applyToggleState(modUi.toggleBtn, modUi.modId, resolved);
      if (modUi.summaryLink) {
        const count = resolved.loadOrder.length;
        modUi.summaryLink.textContent = count > 0
          ? `In your pack · ${count} ${count === 1 ? "mod" : "mods"} →`
          : "Your pack is empty · Open builder →";
      }
    }

    if (panel) {
      renderPanel(panel, state, resolved, catalog, shareUrl, handlers, feedbackState);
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
    exportJson: () => {
      const resolved = resolvePack(catalog, state.selected, state.ownedDlcs);
      const shareUrl = getShareUrl();
      downloadJsonFile("rimtease-pack.json", buildPackRecipe(resolved, catalog, shareUrl.href));
      showFeedback("Exported rimtease-pack.json.");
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
