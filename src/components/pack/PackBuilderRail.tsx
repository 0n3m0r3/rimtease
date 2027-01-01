import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import catalogData from "../../data/packs.json";
import {
  applyPreset,
  formatLoadOrderText,
  formatRimSortXml,
  resolvePack,
  toggleSelectedMod,
} from "../../lib/pack-core.mjs";
import {
  copyTextToClipboard,
  readInitialPackState,
  renderPackToggleButton,
  saveStoredPackState,
  syncPackUrlAndLinks,
  type PackState,
} from "../../lib/pack-store";

const MAX_SUGGESTIONS = 6;
const catalog = catalogData as any;

function SvgIcon({
  className,
  d,
  strokeWidth = 2,
  rect,
}: {
  className: string;
  d: string;
  strokeWidth?: number;
  rect?: { x: number; y: number; width: number; height: number; rx: number };
}) {
  return (
    <svg
      class={className}
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width={strokeWidth}
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={d} />
      {rect && <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} rx={rect.rx} />}
    </svg>
  );
}

function matchesPreset(selected: string[], preset: any): boolean {
  const presetMods = new Set(applyPreset(catalog, preset.id));
  if (selected.length !== presetMods.size) return false;
  return selected.every(id => presetMods.has(id));
}

export default function PackBuilderRail() {
  const modById = useMemo(
    () => new Map<string, any>(catalog.mods.map((m: any) => [m.id, m])),
    []
  );
  const dlcById = useMemo(
    () => new Map<string, any>(catalog.dlcs.map((d: any) => [d.id, d])),
    []
  );

  const [state, setState] = useState<PackState>({ selected: [], ownedDlcs: null });
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [optOpen, setOptOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean }>({ text: "", isError: false });
  const timerRef = useRef<number | undefined>(undefined);
  const shareUrlRef = useRef<string>("");

  const showFeedback = (text: string, isError = false) => {
    setFeedback({ text, isError });
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setFeedback({ text: "", isError: false }), 3200);
  };

  const commitState = (next: PackState) => {
    setState(next);
    saveStoredPackState(next);
    shareUrlRef.current = syncPackUrlAndLinks(next, catalog).href;
  };

  useEffect(() => {
    const initial = readInitialPackState(catalog);
    setState(initial);
    shareUrlRef.current = syncPackUrlAndLinks(initial, catalog).href;
    setHydrated(true);

    const onPageshow = () => {
      const reloaded = readInitialPackState(catalog);
      setState(reloaded);
      shareUrlRef.current = syncPackUrlAndLinks(reloaded, catalog).href;
    };
    window.addEventListener("pageshow", onPageshow);
    return () => window.removeEventListener("pageshow", onPageshow);
  }, []);

  const resolved = useMemo(
    () => resolvePack(catalog, state.selected, state.ownedDlcs),
    [state.selected, state.ownedDlcs]
  );

  // Keep every [data-mod-card] button synchronized with the Preact state
  useEffect(() => {
    if (!hydrated) return;
    document.querySelectorAll<HTMLElement>("[data-mod-card]").forEach(card => {
      const modId = card.dataset.modCard;
      if (!modId || !modById.has(modId)) return;
      const copy = card.querySelector(".rt-card-copy");
      if (!copy) return;
      let actions = copy.querySelector<HTMLElement>(".rt-card-actions");
      if (!actions) {
        const more = copy.querySelector(".rt-card-more");
        actions = document.createElement("div");
        actions.className = "rt-card-actions";
        if (more) {
          copy.insertBefore(actions, more);
          actions.append(more);
        } else {
          copy.append(actions);
        }
      }
      const existing = actions.querySelector(".rt-pack-toggle");
      const btn = renderPackToggleButton(modId, resolved, () => {
        commitState({
          ...state,
          selected: toggleSelectedMod(catalog, state.selected, modId),
        });
      });
      if (existing) existing.replaceWith(btn);
      else actions.append(btn);
    });
  }, [hydrated, resolved, state]);

  const setOwnedDlcs = (nextDlcs: string[] | null) => {
    commitState({ ...state, ownedDlcs: nextDlcs });
  };

  const handleToggleDlc = (dlcId: string) => {
    const allIds: string[] = catalog.dlcs.map((d: any) => d.id);
    if (state.ownedDlcs === null) {
      setOwnedDlcs([dlcId]);
      return;
    }
    const next = new Set<string>(state.ownedDlcs);
    if (next.has(dlcId)) next.delete(dlcId);
    else next.add(dlcId);
    setOwnedDlcs(allIds.filter(id => next.has(id)));
  };

  const handleExportXml = () => {
    if (!resolved.loadOrder.length) return;
    const xml = formatRimSortXml(resolved, catalog);
    const blob = new Blob([xml], { type: "application/xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ModsConfig.xml";
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showFeedback(`Exported ModsConfig.xml (${resolved.loadOrder.length} mods)`);
  };

  const handleCopyOrder = async () => {
    if (!resolved.loadOrder.length) return;
    const ok = await copyTextToClipboard(formatLoadOrderText(resolved, catalog));
    showFeedback(ok ? "Load order copied" : "Copy failed", !ok);
  };

  const handleShare = async () => {
    const shareUrl = syncPackUrlAndLinks(state, catalog).href;
    const ok = await copyTextToClipboard(shareUrl);
    showFeedback(ok ? "Share link copied" : "Copy failed", !ok);
  };

  const count = resolved.loadOrder.length;
  const presets: any[] = catalog.presets || [];
  const missingSet = new Set<string>(resolved.missingDlcs);
  const requiredDlcSet = new Set<string>(resolved.requiredDlcs);
  const ownedSet = state.ownedDlcs === null ? null : new Set<string>(state.ownedDlcs);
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

  const shownOptionals: string[] = resolved.recommendedOptional.slice(0, MAX_SUGGESTIONS);
  const overflowCount = resolved.recommendedOptional.length - shownOptionals.length;

  return (
    <aside
      id="pack-builder"
      class={`rt-pack-panel${count === 0 ? " is-empty" : ""}`}
      data-drawer-open={String(drawerOpen)}
      aria-labelledby="pack-builder-title"
    >
      <button
        type="button"
        class="rt-pack-drawer-toggle"
        aria-expanded={drawerOpen}
        aria-controls="pack-builder-body"
        onClick={() => setDrawerOpen(v => !v)}
      >
        <span class="rt-pack-drawer-title">
          <span class="rt-pack-drawer-label">
            {count > 0 ? `Your pack · ${count} ${count === 1 ? "mod" : "mods"}` : "Your pack · Empty"}
          </span>
          {resolved.missingDlcs.length > 0 && (
            <span class="rt-pack-drawer-alert">{resolved.missingDlcs.length} missing DLC</span>
          )}
        </span>
        <span class="rt-pack-drawer-chevron" aria-hidden="true">{drawerOpen ? "▾" : "▴"}</span>
      </button>

      <div class="rt-pack-body" id="pack-builder-body">
        <div class="rt-pack-header">
          <div class="rt-pack-header-top">
            <div class="rt-pack-header-title">
              <h2 id="pack-builder-title">Your pack</h2>
              <span class={`rt-pack-count${count > 0 ? " is-active" : ""}`} role="status" aria-live="polite">
                {count === 0 ? "Empty" : `${count} ${count === 1 ? "mod" : "mods"}`}
              </span>
            </div>
            {state.selected.length > 0 && (
              <button
                type="button"
                class="rt-pack-clear-btn"
                title="Remove all mods from your pack"
                onClick={() => {
                  commitState({ ...state, selected: [] });
                  showFeedback("Pack cleared");
                }}
              >
                Clear
              </button>
            )}
          </div>
          {count > 0 && (
            <div class="rt-pack-summary">
              <div class="rt-pack-stats">
                <span class="rt-pack-stat">
                  <span class="rt-pack-dot is-picked" aria-hidden="true" />
                  <span>{resolved.selected.length} picked</span>
                </span>
                {resolved.autoRequired.length > 0 && (
                  <span class="rt-pack-stat">
                    <span class="rt-pack-dot is-auto" aria-hidden="true" />
                    <span>{resolved.autoRequired.length} auto</span>
                  </span>
                )}
              </div>
              {resolved.missingDlcs.length > 0 ? (
                <span class="rt-pack-stat-alert">{resolved.missingDlcs.length} missing DLC</span>
              ) : resolved.requiredDlcs.length > 0 ? (
                <span
                  class="rt-pack-stat-dlc"
                  title={`Requires: ${resolved.requiredDlcs.map((id: string) => dlcById.get(id)?.name || id).join(", ")}`}
                >
                  {resolved.requiredDlcs.map((id: string) => dlcById.get(id)?.name || id).join(", ")}
                </span>
              ) : null}
            </div>
          )}
        </div>

        <div class="rt-pack-dlc-bar" role="group" aria-label="Owned DLCs">
          <div class="rt-pack-dlc-bar-head">
            <div class="rt-pack-dlc-bar-left">
              <span class="rt-pack-label">Owned DLCs</span>
              <span class={`rt-pack-dlc-status${dlcStatusClass}`}>{dlcStatusText}</span>
            </div>
            <div class="rt-pack-mini-actions">
              <button type="button" class="rt-pack-mini-btn" onClick={() => setOwnedDlcs(catalog.dlcs.map((d: any) => d.id))}>All</button>
              <button type="button" class="rt-pack-mini-btn" onClick={() => setOwnedDlcs([])}>None</button>
              {state.ownedDlcs !== null && (
                <button type="button" class="rt-pack-mini-btn" onClick={() => setOwnedDlcs(null)}>Reset</button>
              )}
            </div>
          </div>
          <div class="rt-pack-dlc-chips">
            {catalog.dlcs.map((dlc: any) => {
              const isOwned = ownedSet ? ownedSet.has(dlc.id) : false;
              const isMissing = missingSet.has(dlc.id);
              const isNeeded = requiredDlcSet.has(dlc.id);
              const cls = [
                "rt-pack-dlc-chip",
                `is-${dlc.id}`,
                isOwned ? "is-owned" : "",
                isMissing ? "is-missing" : "",
                isNeeded ? "is-needed" : "",
                ownedSet === null ? "is-unset" : "",
              ].filter(Boolean).join(" ");
              return (
                <button
                  key={dlc.id}
                  type="button"
                  role="checkbox"
                  aria-checked={ownedSet === null ? "mixed" : String(isOwned)}
                  class={cls}
                  title={
                    isMissing
                      ? `${dlc.fullName} — required by pack, not owned`
                      : isNeeded
                        ? `${dlc.fullName} — required by pack`
                        : dlc.fullName
                  }
                  onClick={() => handleToggleDlc(dlc.id)}
                >
                  {isMissing ? (
                    <SvgIcon
                      className="rt-pack-dlc-chip-icon is-missing"
                      d="M8 2.2L14.2 13.4H1.8Z M8 6.4v3.4 M8 11.7h.01"
                      strokeWidth={1.9}
                    />
                  ) : isOwned ? (
                    <SvgIcon
                      className="rt-pack-dlc-chip-icon is-owned"
                      d="M3 8.5L6.4 11.8L13 4.5"
                      strokeWidth={2.4}
                    />
                  ) : (
                    <span class="rt-pack-dlc-chip-dot" aria-hidden="true" />
                  )}
                  <span>{dlc.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div class="rt-pack-scroll">
          {count === 0 ? (
            <>
              <div class="rt-pack-empty-hero">
                <p class="rt-pack-empty-title">Build a load order</p>
                <p class="rt-pack-empty-desc">
                  Add mods from the catalogue or start from a curated preset. Dependencies resolve automatically.
                </p>
              </div>
              <div class="rt-pack-preset-cards" aria-label="Starter presets">
                {presets.map((preset: any) => {
                  const presetCount = resolvePack(catalog, applyPreset(catalog, preset.id), state.ownedDlcs).loadOrder.length;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      class="rt-pack-preset-card"
                      onClick={() => {
                        commitState({ ...state, selected: applyPreset(catalog, preset.id) });
                        showFeedback(`Loaded ${preset.label}`);
                      }}
                    >
                      <div class="rt-pack-preset-card-top">
                        <span class="rt-pack-preset-name">{preset.label}</span>
                        <span class="rt-pack-preset-count">{presetCount} mods</span>
                      </div>
                      <span class="rt-pack-preset-desc">{preset.description}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {resolved.missingDlcs.length > 0 && (
                <div class="rt-pack-warning" role="alert">
                  <SvgIcon
                    className="rt-pack-warning-icon"
                    d="M8 2.2L14.2 13.4H1.8Z M8 6.4v3.4 M8 11.7h.01"
                    strokeWidth={1.8}
                  />
                  <div class="rt-pack-warning-copy">
                    <strong>Missing DLC:</strong>{" "}
                    <span>{resolved.missingDlcs.map((id: string) => dlcById.get(id)?.name || id).join(", ")}</span>
                  </div>
                </div>
              )}

              <section class="rt-pack-section" aria-label="Resolved load order">
                <div class="rt-pack-section-head">
                  <span class="rt-pack-label">Load order · RW {catalog.gameVersion}</span>
                </div>
                <ol class="rt-pack-order">
                  {resolved.loadOrder.map((id: string, idx: number) => {
                    const mod = modById.get(id);
                    if (!mod) return null;
                    const isPicked = resolved.selected.includes(id);
                    const reqBy: string[] = resolved.requiredBy[id] || [];
                    const dlcTags = (mod.requiresDlc || []).filter((d: string) => dlcById.has(d));
                    return (
                      <li key={id} class={`rt-pack-item ${isPicked ? "is-picked" : "is-auto"}`}>
                        <span class="rt-pack-index" aria-hidden="true">{idx + 1}</span>
                        {isPicked ? (
                          <span class="rt-pack-origin is-picked" title="Picked by you" aria-label="Picked">
                            <SvgIcon className="rt-pack-origin-svg" d="M3 8.5L6.4 11.8L13 4.5" strokeWidth={2.4} />
                          </span>
                        ) : (
                          <span
                            class="rt-pack-origin is-auto"
                            title={reqBy.length ? `Required by ${reqBy.join(", ")}` : "Required dependency"}
                            aria-label="Auto-required"
                          >
                            <SvgIcon
                              className="rt-pack-origin-svg"
                              d="M5.2 7V5.3a2.8 2.8 0 0 1 5.6 0V7"
                              strokeWidth={1.8}
                              rect={{ x: 3.5, y: 7, width: 9, height: 6.5, rx: 1.2 }}
                            />
                          </span>
                        )}
                        <div class="rt-pack-item-main">
                          {mod.page ? (
                            <a class="rt-pack-item-name" href={mod.page} data-mod-link title={mod.name}>
                              {mod.name}
                            </a>
                          ) : (
                            <a
                              class="rt-pack-item-name"
                              href={mod.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={mod.name}
                            >
                              {mod.name}
                            </a>
                          )}
                          {dlcTags.map((d: string) => {
                            const dlcName = dlcById.get(d)?.name || d;
                            const isMissing = missingSet.has(d);
                            return (
                              <span
                                key={d}
                                class={`rt-pack-dlc-tag is-${d}${isMissing ? " is-missing" : ""}`}
                                title={isMissing ? `${dlcName} is missing` : `Requires ${dlcName} DLC`}
                              >
                                {isMissing && (
                                  <SvgIcon
                                    className="rt-pack-dlc-tag-icon"
                                    d="M8 2.2L14.2 13.4H1.8Z M8 6.4v3.4 M8 11.7h.01"
                                    strokeWidth={2}
                                  />
                                )}
                                <span>{dlcName}</span>
                              </span>
                            );
                          })}
                        </div>
                        <div class="rt-pack-item-end">
                          {isPicked && reqBy.length === 0 ? (
                            <button
                              type="button"
                              class="rt-pack-remove"
                              aria-label={`Remove ${mod.name} from pack`}
                              title={`Remove ${mod.name}`}
                              onClick={() => {
                                commitState({
                                  ...state,
                                  selected: toggleSelectedMod(catalog, state.selected, id),
                                });
                              }}
                            >
                              <SvgIcon className="rt-pack-remove-svg" d="M4 4L12 12M12 4L4 12" strokeWidth={2.2} />
                            </button>
                          ) : reqBy.length > 0 ? (
                            <span class="rt-pack-dep-tag" title={`Required by ${reqBy.join(", ")}`}>
                              ↳ {reqBy.length}
                            </span>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section class="rt-pack-presets-bar" aria-label="Switch preset">
                <span class="rt-pack-label">Presets</span>
                <div class="rt-pack-preset-pills">
                  {presets.map((preset: any) => {
                    const active = matchesPreset(state.selected, preset);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        class={`rt-pack-preset-pill${active ? " is-active" : ""}`}
                        aria-pressed={active}
                        title={preset.description}
                        onClick={() => {
                          commitState({ ...state, selected: applyPreset(catalog, preset.id) });
                          showFeedback(`Loaded ${preset.label}`);
                        }}
                      >
                        {preset.pillLabel || preset.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {shownOptionals.length > 0 && (
                <details
                  class="rt-pack-opt-drawer"
                  open={optOpen}
                  onToggle={(e: Event) => setOptOpen((e.currentTarget as HTMLDetailsElement).open)}
                >
                  <summary class="rt-pack-opt-summary">
                    <span class="rt-pack-label">Pairs well with</span>
                    <span class="rt-pack-opt-summary-right">
                      <span class="rt-pack-opt-count">{resolved.recommendedOptional.length}</span>
                      <SvgIcon className="rt-pack-dlc-chevron" d="M4 6.2L8 10.2L12 6.2" strokeWidth={2} />
                    </span>
                  </summary>
                  <div class="rt-pack-opt-body">
                    <div class="rt-pack-opt-list">
                      {shownOptionals.map(optId => {
                        const optMod = modById.get(optId);
                        if (!optMod) return null;
                        return (
                          <button
                            key={optId}
                            type="button"
                            class="rt-pack-opt-btn"
                            title={`Add optional pairing: ${optMod.name}`}
                            onClick={() => {
                              commitState({
                                ...state,
                                selected: toggleSelectedMod(catalog, state.selected, optId),
                              });
                            }}
                          >
                            <SvgIcon className="rt-pack-opt-svg" d="M8 3.25V12.75M3.25 8H12.75" strokeWidth={2.3} />
                            <span>{optMod.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    {overflowCount > 0 && (
                      <span class="rt-pack-opt-more">+{overflowCount} more in catalogue</span>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
        </div>

        {count === 0 ? (
          <div class="rt-pack-footer is-idle">
            <p class="rt-pack-footer-idle">RimWorld {catalog.gameVersion} · Dependencies auto-resolve</p>
          </div>
        ) : (
          <div class="rt-pack-footer">
            <button
              type="button"
              class={`rt-pack-zip-primary${resolved.downloadable ? " is-ready" : ""}`}
              disabled={!resolved.downloadable}
              title={`No releases yet for RimWorld ${catalog.gameVersion} — export RimSort XML or copy load order below`}
            >
              <SvgIcon className="rt-pack-btn-svg" d="M8 2.5v7.6M4.9 7.3L8 10.4l3.1-3.1M2.5 13h11" strokeWidth={1.85} />
              <span>Download pack (.zip)</span>
              {!resolved.downloadable && <span class="rt-pack-soon-tag">Soon</span>}
            </button>
            <div class="rt-pack-util-row">
              <button
                type="button"
                class="rt-pack-sec-btn"
                title="Download RimWorld ModsConfig.xml / RimSort modlist"
                onClick={handleExportXml}
              >
                <SvgIcon className="rt-pack-btn-svg" d="M5.3 4.5L2.5 8l2.8 3.5M10.7 4.5L13.5 8l-2.8 3.5M9.1 3L6.9 13" strokeWidth={1.65} />
                <span>RimSort XML</span>
              </button>
              <button
                type="button"
                class="rt-pack-sec-btn"
                title="Copy numbered load order"
                onClick={handleCopyOrder}
              >
                <SvgIcon
                  className="rt-pack-btn-svg"
                  d="M10.5 3.5H12a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1h1.5"
                  strokeWidth={1.65}
                  rect={{ x: 5.5, y: 2, width: 5, height: 2.6, rx: 0.7 }}
                />
                <span>Copy order</span>
              </button>
              <button
                type="button"
                class="rt-pack-sec-btn"
                title="Copy shareable pack URL"
                onClick={handleShare}
              >
                <SvgIcon
                  className="rt-pack-btn-svg"
                  d="M6.8 9.2l2.4-2.4M8.9 4.7l1.2-1.2a2.6 2.6 0 0 1 3.7 3.7l-1.2 1.2M7.1 11.3l-1.2 1.2a2.6 2.6 0 0 1-3.7-3.7l1.2-1.2"
                  strokeWidth={1.65}
                />
                <span>Share</span>
              </button>
            </div>
            {feedback.text && (
              <p class={`rt-pack-feedback${feedback.isError ? " is-error" : ""}`} role="status" aria-live="polite">
                {feedback.text}
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
