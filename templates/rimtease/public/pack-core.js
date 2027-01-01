/**
 * Pure dependency resolution, URL encoding and export helpers for the RimTease pack builder.
 * Zero DOM dependencies so it runs identically in browsers and Node tests.
 */

function indexCatalog(catalog) {
  const modById = new Map(catalog.mods.map(mod => [mod.id, mod]));
  const dlcById = new Map(catalog.dlcs.map(dlc => [dlc.id, dlc]));
  const dlcOrder = new Map(catalog.dlcs.map((dlc, idx) => [dlc.id, idx]));
  return { modById, dlcById, dlcOrder };
}

function collectTransitiveRequires(modId, modById) {
  const visited = new Set();
  const stack = [...(modById.get(modId)?.requires || [])];
  while (stack.length > 0) {
    const depId = stack.pop();
    if (depId === modId || visited.has(depId) || !modById.has(depId)) continue;
    visited.add(depId);
    for (const nextId of modById.get(depId).requires || []) {
      if (!visited.has(nextId)) stack.push(nextId);
    }
  }
  return visited;
}

function normalizeOwnedDlcs(ownedDlcs, dlcById) {
  if (ownedDlcs === null || ownedDlcs === undefined) return null;
  const set = new Set();
  for (const id of ownedDlcs) {
    if (dlcById.has(id)) set.add(id);
  }
  return set;
}

function sortByOrder(ids, modById) {
  return [...ids].sort((a, b) => (modById.get(a).order - modById.get(b).order) || a.localeCompare(b));
}

function topoSort(activeIds, modById) {
  const inDegree = new Map();
  const outgoing = new Map();
  for (const id of activeIds) {
    inDegree.set(id, 0);
    outgoing.set(id, new Set());
  }
  for (const id of activeIds) {
    const mod = modById.get(id);
    const deps = new Set([...(mod.requires || []), ...(mod.loadAfter || [])]);
    for (const depId of deps) {
      if (depId === id || !activeIds.has(depId)) continue;
      if (!outgoing.get(depId).has(id)) {
        outgoing.get(depId).add(id);
        inDegree.set(id, inDegree.get(id) + 1);
      }
    }
  }

  const cmp = (a, b) => (modById.get(a).order - modById.get(b).order) || a.localeCompare(b);
  const ready = [...activeIds].filter(id => inDegree.get(id) === 0).sort(cmp);
  const ordered = [];

  while (ready.length > 0) {
    const current = ready.shift();
    ordered.push(current);
    for (const next of outgoing.get(current)) {
      const nextDegree = inDegree.get(next) - 1;
      inDegree.set(next, nextDegree);
      if (nextDegree === 0) {
        ready.push(next);
        ready.sort(cmp);
      }
    }
  }

  if (ordered.length !== activeIds.size) {
    const remaining = [...activeIds].filter(id => !ordered.includes(id));
    throw new Error(`Dependency cycle detected involving: ${remaining.join(", ")}`);
  }
  return ordered;
}

export function resolvePack(catalog, selectedIds = [], ownedDlcs = null) {
  const { modById, dlcById, dlcOrder } = indexCatalog(catalog);
  const selectedSet = new Set();
  for (const id of selectedIds || []) {
    if (modById.has(id)) selectedSet.add(id);
  }

  const selected = sortByOrder(selectedSet, modById);
  const activeIds = new Set(selectedSet);
  const requiredBySets = new Map();

  for (const selId of selected) {
    const selName = modById.get(selId).name;
    const deps = collectTransitiveRequires(selId, modById);
    for (const depId of deps) {
      activeIds.add(depId);
      if (!requiredBySets.has(depId)) requiredBySets.set(depId, []);
      const list = requiredBySets.get(depId);
      if (!list.includes(selName)) list.push(selName);
    }
  }

  const requiredBy = {};
  for (const [depId, names] of requiredBySets.entries()) {
    requiredBy[depId] = names;
  }

  const loadOrder = topoSort(activeIds, modById);
  const autoRequired = loadOrder.filter(id => !selectedSet.has(id));

  const dlcSet = new Set();
  for (const id of loadOrder) {
    for (const dlcId of modById.get(id).requiresDlc || []) {
      if (dlcById.has(dlcId)) dlcSet.add(dlcId);
    }
  }
  const requiredDlcs = [...dlcSet].sort((a, b) => dlcOrder.get(a) - dlcOrder.get(b));
  const ownedSet = normalizeOwnedDlcs(ownedDlcs, dlcById);
  const missingDlcs = ownedSet === null
    ? []
    : requiredDlcs.filter(dlcId => !ownedSet.has(dlcId));

  const optionalSet = new Set();
  for (const id of loadOrder) {
    for (const optId of modById.get(id).optional || []) {
      if (modById.has(optId) && !activeIds.has(optId)) {
        optionalSet.add(optId);
      }
    }
  }
  const recommendedOptional = sortByOrder(optionalSet, modById);

  const downloadable = loadOrder.length > 0 && loadOrder.every(id => {
    const release = modById.get(id).release;
    return Boolean(release && release.url && release.sha256);
  });

  return {
    selected,
    autoRequired,
    loadOrder,
    requiredBy,
    requiredDlcs,
    ownedDlcs: ownedSet === null ? null : catalog.dlcs.map(d => d.id).filter(id => ownedSet.has(id)),
    missingDlcs,
    recommendedOptional,
    downloadable
  };
}

export function toggleSelectedMod(catalog, selectedIds, modId) {
  const { modById } = indexCatalog(catalog);
  if (!modById.has(modId)) return sortByOrder(new Set((selectedIds || []).filter(id => modById.has(id))), modById);

  const resolved = resolvePack(catalog, selectedIds);
  const next = new Set(resolved.selected);
  if (next.has(modId)) {
    // Keep any mod that is transitively required by another directly picked mod.
    if (resolved.requiredBy[modId]?.length) {
      return resolved.selected;
    }
    next.delete(modId);
  } else {
    next.add(modId);
  }
  return sortByOrder(next, modById);
}

export function applyPreset(catalog, presetId) {
  const preset = (catalog.presets || []).find(item => item.id === presetId);
  if (!preset) return [];
  const { modById } = indexCatalog(catalog);
  return sortByOrder(new Set(preset.mods.filter(id => modById.has(id))), modById);
}

export function encodePackQuery(selectedIds = [], ownedDlcs = null, catalog = null) {
  const params = new URLSearchParams();
  const cleanSelected = [...new Set(selectedIds || [])].filter(Boolean);
  if (catalog) {
    const { modById } = indexCatalog(catalog);
    const valid = sortByOrder(new Set(cleanSelected.filter(id => modById.has(id))), modById);
    if (valid.length > 0) params.set("pack", valid.join(","));
  } else if (cleanSelected.length > 0) {
    params.set("pack", cleanSelected.join(","));
  }

  if (ownedDlcs !== null && ownedDlcs !== undefined) {
    const ownedList = [...new Set(ownedDlcs)].filter(Boolean);
    if (catalog) {
      const { dlcById } = indexCatalog(catalog);
      const ordered = catalog.dlcs.map(d => d.id).filter(id => dlcById.has(id) && ownedList.includes(id));
      params.set("dlcs", ordered.length > 0 ? ordered.join(",") : "none");
    } else {
      params.set("dlcs", ownedList.length > 0 ? ownedList.sort().join(",") : "none");
    }
  }
  return params;
}

export function decodePackQuery(input, catalog) {
  const params = input instanceof URLSearchParams ? input : new URLSearchParams(input || "");
  const { modById, dlcById } = indexCatalog(catalog);

  const rawPack = params.get("pack");
  const selectedSet = new Set();
  if (rawPack) {
    for (const part of rawPack.split(",")) {
      const id = part.trim();
      if (modById.has(id)) selectedSet.add(id);
    }
  }

  let ownedDlcs = null;
  if (params.has("dlcs")) {
    const rawDlcs = (params.get("dlcs") || "").trim().toLowerCase();
    if (rawDlcs === "none") {
      ownedDlcs = [];
    } else if (rawDlcs) {
      const matched = new Set();
      for (const part of rawDlcs.split(",")) {
        const id = part.trim();
        if (dlcById.has(id)) matched.add(id);
      }
      if (matched.size > 0) {
        ownedDlcs = catalog.dlcs.map(d => d.id).filter(id => matched.has(id));
      }
    }
  }

  return {
    selected: sortByOrder(selectedSet, modById),
    ownedDlcs,
    hasPackParam: params.has("pack"),
    hasDlcsParam: params.has("dlcs")
  };
}

export function formatLoadOrderText(resolved, catalog) {
  const { modById, dlcById } = indexCatalog(catalog);
  const header = [
    `RimTease pack (${catalog.mode} — RimWorld ${catalog.gameVersion})`,
    resolved.downloadable
      ? "Verified releases ready for download."
      : "No releases yet; example load order only."
  ];
  const lines = [`1. RimWorld ${catalog.gameVersion}`];
  resolved.loadOrder.forEach((id, idx) => {
    const mod = modById.get(id);
    const reqBy = resolved.requiredBy[id] || [];
    const tag = resolved.selected.includes(id)
      ? (reqBy.length ? ` [picked, required by ${reqBy.join(", ")}]` : " [picked]")
      : (reqBy.length ? ` [required by ${reqBy.join(", ")}]` : " [required]");
    lines.push(`${idx + 2}. ${mod.name} (${mod.packageId})${tag}`);
  });
  const footer = [];
  if (resolved.requiredDlcs.length > 0) {
    const missingSet = new Set(resolved.missingDlcs);
    const labels = resolved.requiredDlcs.map(dlcId => {
      const name = dlcById.get(dlcId)?.name || dlcId;
      return missingSet.has(dlcId) ? `${name} (missing)` : name;
    });
    footer.push(`Required DLCs: ${labels.join(", ")}`);
  }
  return footer.length > 0
    ? `${header.join("\n")}\n\n${lines.join("\n")}\n\n${footer.join("\n")}`
    : `${header.join("\n")}\n\n${lines.join("\n")}`;
}

export function formatRimSortXml(resolved, catalog) {
  const { modById, dlcById } = indexCatalog(catalog);
  const esc = value => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
  const activeIds = ["ludeon.rimworld"];
  for (const dlcId of resolved.requiredDlcs) {
    const pkg = dlcById.get(dlcId)?.packageId;
    if (pkg && !activeIds.includes(pkg)) activeIds.push(pkg);
  }
  for (const modId of resolved.loadOrder) {
    const pkg = modById.get(modId)?.packageId;
    if (pkg && !activeIds.includes(pkg)) activeIds.push(pkg);
  }
  const items = activeIds.map(pkg => `    <li>${esc(pkg)}</li>`).join("\n");
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<!-- RimTease pack (${esc(catalog.mode)} — RimWorld ${esc(catalog.gameVersion)}) -->`,
    "<ModsConfigData>",
    `  <version>${esc(catalog.gameVersion)}</version>`,
    "  <activeMods>",
    items,
    "  </activeMods>",
    "</ModsConfigData>"
  ].join("\n");
}

export function buildPackRecipe(resolved, catalog, shareUrl = null) {
  const { modById } = indexCatalog(catalog);
  const selectedSet = new Set(resolved.selected);
  return {
    schemaVersion: catalog.schemaVersion,
    mode: catalog.mode,
    gameVersion: catalog.gameVersion,
    generatedAt: new Date().toISOString(),
    shareUrl: shareUrl || null,
    downloadable: resolved.downloadable,
    selected: [...resolved.selected],
    autoRequired: [...resolved.autoRequired],
    requiredDlcs: [...resolved.requiredDlcs],
    ownedDlcs: resolved.ownedDlcs === null ? null : [...resolved.ownedDlcs],
    missingDlcs: [...resolved.missingDlcs],
    recommendedOptional: [...resolved.recommendedOptional],
    loadOrder: resolved.loadOrder.map(id => {
      const mod = modById.get(id);
      return {
        id: mod.id,
        name: mod.name,
        packageId: mod.packageId,
        folder: mod.folder,
        status: mod.status,
        origin: selectedSet.has(id) ? "picked" : "required",
        requiredBy: [...(resolved.requiredBy[id] || [])],
        release: mod.release
      };
    })
  };
}
