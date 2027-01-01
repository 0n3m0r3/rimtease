import { initCatalog } from "./catalog-filter.mjs";
import { initCoverMode } from "./cover-mode.mjs";
import { copyTextToClipboard, initModPackButtons } from "./pack-store";

const AGE_KEY = "rt-age-verified-v1";
const THEME_KEY = "theme";

function isAgeVerified(): boolean {
  try {
    return localStorage.getItem(AGE_KEY) === "yes" || sessionStorage.getItem(AGE_KEY) === "yes";
  } catch {
    return false;
  }
}

function saveAgeVerified(): void {
  try { localStorage.setItem(AGE_KEY, "yes"); } catch {}
  try { sessionStorage.setItem(AGE_KEY, "yes"); } catch {}
}

function initAgeGate(): void {
  if (isAgeVerified()) return;
  const logoSrc = document.querySelector<HTMLImageElement>("#logo")?.getAttribute("src") || "";
  const backgroundEls = [...document.querySelectorAll<HTMLElement>("body > header, body > main, body > footer, #search-results")];
  const prevInert = new Map<HTMLElement, boolean>();
  for (const el of backgroundEls) {
    prevInert.set(el, el.inert);
    el.inert = true;
  }
  document.documentElement.classList.add("rt-age-locked");

  const backdrop = document.createElement("div");
  backdrop.className = "rt-age-backdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-labelledby", "rt-age-title");
  backdrop.setAttribute("aria-describedby", "rt-age-desc");

  const modal = document.createElement("div");
  modal.className = "rt-age-modal";
  const head = document.createElement("div");
  head.className = "rt-age-head";
  if (logoSrc) {
    const img = document.createElement("img");
    img.src = logoSrc;
    img.alt = "";
    img.width = 32;
    img.height = 32;
    head.append(img);
  }
  const kicker = document.createElement("span");
  kicker.className = "rt-kicker";
  kicker.textContent = "Adult content · 18+";
  head.append(kicker);

  const title = document.createElement("h2");
  title.id = "rt-age-title";
  title.textContent = "Are you 18 or older?";

  const desc = document.createElement("p");
  desc.id = "rt-age-desc";
  desc.textContent =
    "RimTease is an unofficial 18+ RimWorld mod collection containing adult themes, suggestive illustrations and mature gameplay documentation. By entering, you confirm that you are at least 18 years old (or the age of majority in your jurisdiction).";

  const actions = document.createElement("div");
  actions.className = "rt-age-actions";
  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "rt-age-confirm";
  confirmBtn.textContent = "Yes, I am 18 or older";
  const leaveBtn = document.createElement("button");
  leaveBtn.type = "button";
  leaveBtn.className = "rt-age-leave";
  leaveBtn.textContent = "No, leave site";
  actions.append(confirmBtn, leaveBtn);
  modal.append(head, title, desc, actions);
  backdrop.append(modal);
  document.body.append(backdrop);

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  document.addEventListener("keydown", onKeydown, true);

  confirmBtn.addEventListener("click", () => {
    saveAgeVerified();
    document.removeEventListener("keydown", onKeydown, true);
    document.documentElement.classList.remove("rt-age-locked");
    for (const el of backgroundEls) el.inert = Boolean(prevInert.get(el));
    backdrop.remove();
  });

  leaveBtn.addEventListener("click", () => {
    title.textContent = "Access restricted";
    desc.textContent = "This site is reserved for adults (18+). You can return to the official RimWorld website below.";
    const exitLink = document.createElement("a");
    exitLink.className = "rt-age-leave rt-age-exit-link";
    exitLink.href = "https://rimworldgame.com/";
    exitLink.rel = "noopener noreferrer";
    exitLink.textContent = "Go to rimworldgame.com";
    actions.replaceChildren(exitLink);
    exitLink.focus();
  });

  confirmBtn.focus();
}

function initThemeSwitcher(): void {
  const toggle = document.querySelector<HTMLButtonElement>("[data-theme-toggle]");
  const menu = document.querySelector<HTMLElement>("[data-theme-menu]");
  const navToggle = document.querySelector<HTMLButtonElement>("[data-nav-toggle]");
  const navPanel = document.querySelector<HTMLElement>("#navpanel");

  navToggle?.addEventListener("click", () => {
    const open = navPanel?.classList.toggle("is-open") ?? false;
    navToggle.setAttribute("aria-expanded", String(open));
  });

  if (!toggle || !menu) return;

  const applyTheme = (choice: string) => {
    const resolved = choice === "auto"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : choice;
    document.documentElement.setAttribute("data-bs-theme", resolved);
    toggle.querySelectorAll<SVGElement>("[data-theme-icon]").forEach(icon => {
      icon.toggleAttribute("hidden", icon.dataset.themeIcon !== choice);
    });
    menu.querySelectorAll<HTMLButtonElement>("[data-theme-value]").forEach(btn => {
      const active = btn.dataset.themeValue === choice;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };

  let saved = "dark";
  try { saved = localStorage.getItem(THEME_KEY) || "dark"; } catch {}
  applyTheme(saved);

  const closeMenu = () => {
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  };

  toggle.addEventListener("click", event => {
    event.stopPropagation();
    const nextOpen = menu.hidden;
    menu.hidden = !nextOpen;
    toggle.setAttribute("aria-expanded", String(nextOpen));
  });

  menu.addEventListener("click", event => {
    const btn = (event.target as Element).closest?.<HTMLButtonElement>("[data-theme-value]");
    if (!btn) return;
    const val = btn.dataset.themeValue || "auto";
    try { localStorage.setItem(THEME_KEY, val); } catch {}
    applyTheme(val);
    closeMenu();
  });

  document.addEventListener("click", event => {
    if (!menu.hidden && !menu.contains(event.target as Node) && event.target !== toggle) {
      closeMenu();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !menu.hidden) closeMenu();
  });
}

function initPagefindSearch(): void {
  const input = document.querySelector<HTMLInputElement>("#search-query");
  const resultsEl = document.querySelector<HTMLElement>("#search-results");
  if (!input || !resultsEl) return;

  const relRoot = document.body.dataset.relRoot || "";
  let pagefind: any = null;
  let loadPromise: Promise<any> | null = null;
  let activeSeq = 0;

  const ensureLoaded = async () => {
    if (pagefind) return pagefind;
    if (!loadPromise) {
      loadPromise = (async () => {
        try {
          const modUrl = new URL(`${relRoot}pagefind/pagefind.js`, location.href).href;
          const mod = await import(/* @vite-ignore */ modUrl);
          await mod.init();
          pagefind = mod;
          return mod;
        } catch {
          return null;
        }
      })();
    }
    return loadPromise;
  };

  const closeResults = () => {
    resultsEl.hidden = true;
    resultsEl.replaceChildren();
  };

  const renderResults = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) {
      closeResults();
      return;
    }
    const seq = ++activeSeq;
    const pf = await ensureLoaded();
    if (seq !== activeSeq) return;
    if (!pf) {
      resultsEl.hidden = false;
      const p = document.createElement("p");
      p.className = "rt-search-empty";
      p.textContent = "Search index is built during npm run build.";
      resultsEl.replaceChildren(p);
      return;
    }

    const search = await pf.search(q);
    if (seq !== activeSeq) return;
    const items = await Promise.all(search.results.slice(0, 12).map((r: any) => r.data()));
    if (seq !== activeSeq) return;

    const header = document.createElement("div");
    header.className = "rt-search-head";
    const countSpan = document.createElement("span");
    countSpan.textContent = items.length
      ? `${items.length}${search.results.length > 12 ? `+ of ${search.results.length}` : ""} results for "${q}"`
      : `No results for "${q}"`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "rt-search-close";
    closeBtn.setAttribute("aria-label", "Close search results");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      input.value = "";
      closeResults();
    });
    header.append(countSpan, closeBtn);

    const list = document.createElement("ul");
    list.className = "rt-search-list";
    for (const item of items) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      const cleanUrl = String(item.url || "").replace(/^\/+/, "");
      a.href = `${relRoot}${cleanUrl}`;
      const strong = document.createElement("strong");
      strong.textContent = item.meta?.title || cleanUrl;
      const excerpt = document.createElement("p");
      excerpt.innerHTML = item.excerpt || "";
      a.append(strong, excerpt);
      li.append(a);
      list.append(li);
    }

    resultsEl.hidden = false;
    resultsEl.replaceChildren(header, ...(items.length ? [list] : []));
  };

  let timer: number | undefined;
  input.addEventListener("focus", () => { ensureLoaded(); });
  input.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => renderResults(input.value), 120);
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      input.value = "";
      closeResults();
    }
  });
  document.addEventListener("click", event => {
    if (!resultsEl.hidden && !resultsEl.contains(event.target as Node) && event.target !== input) {
      closeResults();
    }
  });
}

function initDocsDrawer(): void {
  const toggle = document.querySelector<HTMLButtonElement>("[data-docs-drawer-toggle]");
  const sidebar = document.querySelector<HTMLElement>("[data-docs-sidebar]");
  const closeBtn = document.querySelector<HTMLButtonElement>("[data-docs-drawer-close]");
  const filter = document.querySelector<HTMLInputElement>("[data-docs-filter]");

  if (toggle && sidebar) {
    toggle.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    closeBtn?.addEventListener("click", () => {
      sidebar.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  }
  if (filter && sidebar) {
    filter.addEventListener("input", () => {
      const q = filter.value.toLowerCase().trim();
      sidebar.querySelectorAll<HTMLLIElement>("li").forEach(li => {
        const text = li.textContent?.toLowerCase() || "";
        li.hidden = Boolean(q && !text.includes(q));
      });
    });
  }
}

function initVePrecepts(): void {
  document.querySelectorAll("[data-ve-precept]").forEach(card => {
    const buttons = [...card.querySelectorAll<HTMLButtonElement>("[data-ve-lvl]")];
    const panels = [...card.querySelectorAll<HTMLElement>("[data-ve-panel]")];
    if (!buttons.length || !panels.length) return;
    buttons.forEach(btn => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.veLvl;
        buttons.forEach(other => {
          const active = other === btn;
          other.classList.toggle("on", active);
          other.setAttribute("aria-pressed", String(active));
        });
        panels.forEach(panel => { panel.hidden = panel.dataset.vePanel !== target; });
      });
    });
  });
}

function initVeCarousels(): void {
  document.querySelectorAll<HTMLElement>("[data-ve-carousel]").forEach(root => {
    const track = root.querySelector<HTMLElement>("[data-ve-track]");
    const viewport = root.querySelector<HTMLElement>(".ve-carousel-viewport");
    const slides = [...root.querySelectorAll<HTMLElement>("[data-ve-slide]")];
    const thumbs = [...root.querySelectorAll<HTMLButtonElement>("[data-ve-thumb]")];
    const dots = [...root.querySelectorAll<HTMLButtonElement>("[data-ve-dot]")];
    const progressFill = root.querySelector<HTMLElement>("[data-ve-progress]");
    const prevBtn = root.querySelector<HTMLButtonElement>("[data-ve-prev]");
    const nextBtn = root.querySelector<HTMLButtonElement>("[data-ve-next]");
    const counter = root.querySelector<HTMLElement>("[data-ve-counter]");
    const caption = root.querySelector<HTMLElement>("[data-ve-caption-out], .ve-carousel-cap [data-ve-caption]");
    if (!slides.length) return;
    let index = Math.max(0, slides.findIndex(s => s.classList.contains("is-active") || !s.hidden));

    const show = (nextIndex: number) => {
      index = ((nextIndex % slides.length) + slides.length) % slides.length;
      if (track) {
        track.style.transform = `translate3d(${-index * 100}%, 0, 0)`;
        slides.forEach((slide, i) => {
          const active = i === index;
          slide.hidden = false;
          slide.classList.toggle("is-active", active);
          slide.setAttribute("aria-hidden", active ? "false" : "true");
        });
      } else {
        slides.forEach((slide, i) => { slide.hidden = i !== index; });
      }
      thumbs.forEach((thumb, i) => {
        const active = i === index;
        thumb.classList.toggle("on", active);
        thumb.setAttribute("aria-selected", String(active));
      });
      dots.forEach((dot, i) => {
        const active = i === index;
        dot.classList.toggle("on", active);
        dot.setAttribute("aria-selected", String(active));
      });
      if (progressFill) {
        progressFill.style.width = `${100 / slides.length}%`;
        progressFill.style.transform = `translate3d(${index * 100}%, 0, 0)`;
      }
      if (counter) counter.textContent = `${String(index + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
      if (caption) caption.textContent = slides[index].dataset.veCaption || "";
    };

    prevBtn?.addEventListener("click", () => show(index - 1));
    nextBtn?.addEventListener("click", () => show(index + 1));
    thumbs.forEach((thumb, i) => thumb.addEventListener("click", () => show(i)));
    dots.forEach((dot, i) => dot.addEventListener("click", () => show(i)));
    root.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft") { event.preventDefault(); show(index - 1); }
      else if (event.key === "ArrowRight") { event.preventDefault(); show(index + 1); }
    });

    if (track && viewport && slides.length > 1) {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let dx = 0;
      let lockedHoriz = false;
      let pointerId: number | null = null;

      viewport.addEventListener("pointerdown", event => {
        if ((event.target as Element).closest("button, a")) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        dragging = true;
        lockedHoriz = false;
        pointerId = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        dx = 0;
        viewport.setPointerCapture?.(pointerId);
      });
      viewport.addEventListener("pointermove", event => {
        if (!dragging || event.pointerId !== pointerId) return;
        const moveX = event.clientX - startX;
        const moveY = event.clientY - startY;
        if (!lockedHoriz) {
          if (Math.abs(moveX) < 6 && Math.abs(moveY) < 6) return;
          if (Math.abs(moveY) > Math.abs(moveX)) { dragging = false; return; }
          lockedHoriz = true;
          track.classList.add("is-dragging");
        }
        dx = moveX;
        event.preventDefault();
        const width = viewport.clientWidth || 1;
        track.style.transform = `translate3d(${-index * 100 + (dx / width) * 100}%, 0, 0)`;
        if (progressFill) {
          progressFill.classList.add("is-dragging");
          progressFill.style.transform = `translate3d(${(index - dx / width) * 100}%, 0, 0)`;
        }
      });
      const endDrag = (event: PointerEvent) => {
        if (!dragging || (pointerId !== null && event.pointerId !== pointerId)) return;
        dragging = false;
        track.classList.remove("is-dragging");
        progressFill?.classList.remove("is-dragging");
        const width = viewport.clientWidth || 1;
        const threshold = Math.max(42, width * 0.14);
        if (lockedHoriz && Math.abs(dx) > threshold) show(dx < 0 ? index + 1 : index - 1);
        else show(index);
        dx = 0;
        lockedHoriz = false;
        pointerId = null;
      };
      viewport.addEventListener("pointerup", endDrag);
      viewport.addEventListener("pointercancel", endDrag);
    }

    show(index);
  });
}

function initModTabs(): void {
  document.querySelectorAll<HTMLElement>("[data-rt-mod-tabs]").forEach(root => {
    const tabs = [...root.querySelectorAll<HTMLButtonElement>("[data-rt-tab]")];
    const panels = [...root.querySelectorAll<HTMLElement>("[data-rt-panel]")];
    const tabbar = root.querySelector<HTMLElement>(".rt-rw-tabbar");
    if (!tabs.length || !panels.length) return;
    const validIds = new Set(panels.map(p => p.dataset.rtPanel));

    const activate = (tabId: string | undefined, opts: { scroll?: boolean; focus?: boolean } = {}) => {
      if (!tabId || !validIds.has(tabId)) return false;
      tabs.forEach(tab => {
        const active = tab.dataset.rtTab === tabId;
        tab.classList.toggle("on", active);
        tab.setAttribute("aria-selected", String(active));
        tab.setAttribute("tabindex", active ? "0" : "-1");
        if (active && opts.focus) tab.focus();
      });
      panels.forEach(panel => { panel.hidden = panel.dataset.rtPanel !== tabId; });
      if (opts.scroll && tabbar) tabbar.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    };

    const activateForHash = (rawHash: string, scroll = true) => {
      if (!rawHash || rawHash.length < 2) return false;
      let id: string;
      try { id = decodeURIComponent(rawHash.slice(1)); } catch { return false; }
      const target = document.getElementById(id);
      if (!target) return false;
      const panel = target.closest<HTMLElement>("[data-rt-panel]");
      if (!panel || !root.contains(panel)) return false;
      activate(panel.dataset.rtPanel, { scroll: false });
      if (scroll) window.requestAnimationFrame(() => target.scrollIntoView({ behavior: "smooth", block: "start" }));
      return true;
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => activate(tab.dataset.rtTab, { scroll: false }));
      tab.addEventListener("keydown", event => {
        let nextIndex = -1;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        if (nextIndex >= 0) {
          event.preventDefault();
          activate(tabs[nextIndex].dataset.rtTab, { scroll: false, focus: true });
        }
      });
    });

    root.closest(".rt-mod-page")?.querySelectorAll<HTMLButtonElement>("[data-rt-jump-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const tabId = btn.dataset.rtJumpTab;
        const era = btn.dataset.rtJumpEra;
        const hashTarget = btn.dataset.rtJumpHash;
        activate(tabId, { scroll: !hashTarget });
        if (era) {
          const panel = root.querySelector(`[data-rt-panel="${tabId}"]`);
          panel?.querySelector<HTMLButtonElement>(`[data-rw-era-btn="${era}"]`)?.click();
        }
        if (hashTarget) window.requestAnimationFrame(() => activateForHash(hashTarget, true));
      });
    });

    root.closest(".rt-mod-page")?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link => {
      link.addEventListener("click", event => {
        const href = link.getAttribute("href");
        if (href && activateForHash(href, true)) {
          event.preventDefault();
          if (location.hash !== href) history.replaceState(null, "", href);
        }
      });
    });

    window.addEventListener("hashchange", () => activateForHash(location.hash, true));
    if (location.hash) activateForHash(location.hash, true);
  });
}

function initRwInspectors(): void {
  document.querySelectorAll<HTMLElement>("[data-rw-inspector]").forEach(root => {
    const triggers = [...root.querySelectorAll<HTMLButtonElement>("[data-rw-trigger]")];
    const panes = [...root.querySelectorAll<HTMLElement>("[data-rw-pane]")];
    if (!triggers.length || !panes.length) return;

    const select = (key: string | undefined) => {
      if (!key) return;
      triggers.forEach(btn => {
        const active = btn.dataset.rwTrigger === key;
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      panes.forEach(pane => { pane.hidden = pane.dataset.rwPane !== key; });
    };

    const syncVisible = () => {
      const current = triggers.find(btn => btn.classList.contains("is-selected") && !btn.hidden);
      if (current) { select(current.dataset.rwTrigger); return; }
      const firstVisible = triggers.find(btn => !btn.hidden);
      if (firstVisible) select(firstVisible.dataset.rwTrigger);
      else {
        triggers.forEach(btn => { btn.classList.remove("is-selected"); btn.setAttribute("aria-pressed", "false"); });
        panes.forEach(pane => { pane.hidden = true; });
      }
    };

    triggers.forEach(btn => btn.addEventListener("click", () => select(btn.dataset.rwTrigger)));
    root.addEventListener("rw:sync-selection", syncVisible);
    syncVisible();
  });
}

function initRwPolicyTabs(): void {
  document.querySelectorAll("[data-rw-policy-group]").forEach(group => {
    const btns = [...group.querySelectorAll<HTMLButtonElement>("[data-rw-policy-btn]")];
    const panels = [...group.querySelectorAll<HTMLElement>("[data-rw-policy-panel]")];
    if (!btns.length || !panels.length) return;
    const select = (key: string | undefined) => {
      btns.forEach(btn => {
        const active = btn.dataset.rwPolicyBtn === key;
        btn.classList.toggle("on", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      panels.forEach(panel => { panel.hidden = panel.dataset.rwPolicyPanel !== key; });
    };
    btns.forEach(btn => btn.addEventListener("click", () => select(btn.dataset.rwPolicyBtn)));
    const initial = btns.find(btn => btn.classList.contains("on")) || btns[0];
    if (initial) select(initial.dataset.rwPolicyBtn);
  });
}

function initRwEraFilter(): void {
  document.querySelectorAll("[data-rw-era-scope]").forEach(scope => {
    const btns = [...scope.querySelectorAll<HTMLButtonElement>("[data-rw-era-btn]")];
    const items = [...scope.querySelectorAll<HTMLElement>("[data-rw-era]")];
    const countEl = scope.querySelector<HTMLElement>("[data-rw-era-count]");
    const defaultCount = countEl ? countEl.textContent : "";
    if (!btns.length || !items.length) return;
    const apply = (era: string | undefined) => {
      btns.forEach(btn => {
        const active = btn.dataset.rwEraBtn === era;
        btn.classList.toggle("on", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      let visibleCount = 0;
      items.forEach(item => {
        const eras = (item.dataset.rwEra || "").split(/\s+/).filter(Boolean);
        const show = era === "all" || (era ? eras.includes(era) : true);
        item.hidden = !show;
        if (show) visibleCount += 1;
      });
      if (countEl) countEl.textContent = era === "all" ? defaultCount : `${visibleCount} shown`;
      scope.querySelectorAll("[data-rw-inspector]").forEach(insp => insp.dispatchEvent(new CustomEvent("rw:sync-selection")));
    };
    btns.forEach(btn => btn.addEventListener("click", () => apply(btn.dataset.rwEraBtn)));
    const initial = btns.find(btn => btn.classList.contains("on")) || btns[0];
    if (initial) apply(initial.dataset.rwEraBtn);
  });
}

function initVePoseFilters(): void {
  document.querySelectorAll<HTMLElement>("[data-ve-pose-section]").forEach(section => {
    const tabs = [...section.querySelectorAll<HTMLButtonElement>("[data-ve-pose-tab]")];
    const cards = [...section.querySelectorAll<HTMLElement>("[data-pose-cat]")];
    if (!tabs.length || !cards.length) return;
    const isInspector = section.hasAttribute("data-rw-inspector") || Boolean(section.querySelector("[data-rw-inspector]"));
    const syncOddSpan = () => {
      if (isInspector) return;
      cards.forEach(card => card.classList.remove("is-wide"));
      const visible = cards.filter(card => !card.hidden);
      if (visible.length > 1 && visible.length % 2 === 1) visible[visible.length - 1].classList.add("is-wide");
    };
    const syncInspectors = () => {
      if (section.matches("[data-rw-inspector]")) section.dispatchEvent(new CustomEvent("rw:sync-selection"));
      section.querySelectorAll("[data-rw-inspector]").forEach(insp => insp.dispatchEvent(new CustomEvent("rw:sync-selection")));
    };
    syncOddSpan();
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.vePoseTab;
        tabs.forEach(other => {
          const active = other === tab;
          other.classList.toggle("on", active);
          other.setAttribute("aria-pressed", String(active));
        });
        cards.forEach(card => { card.hidden = target !== "all" && card.dataset.poseCat !== target; });
        syncOddSpan();
        syncInspectors();
      });
    });
  });
}

function initCopyButtons(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-copy-load-order]").forEach(btn => {
    const labelEl = btn.querySelector("[data-copy-label]") || btn;
    const defaultLabel = labelEl.textContent || "Copy load order";
    let timer: number | undefined;
    btn.addEventListener("click", async () => {
      let text = (btn.dataset.copyLoadOrder || "").replace(/\\n/g, "\n").trim();
      if (!text) {
        const list = btn.closest(".rt-sidebar-block")?.querySelector("[data-load-order-list]");
        if (list) {
          text = [...list.querySelectorAll("li")]
            .map(li => (li.querySelector("strong, a")?.textContent || li.textContent || "").trim())
            .filter(Boolean)
            .join("\n");
        }
      }
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      if (timer) window.clearTimeout(timer);
      labelEl.textContent = ok ? "Copied ✓" : "Copy failed";
      btn.classList.toggle("is-copied", ok);
      timer = window.setTimeout(() => { labelEl.textContent = defaultLabel; btn.classList.remove("is-copied"); }, 2200);
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-copy-text]").forEach(btn => {
    const labelEl = btn.querySelector("[data-copy-label]") || btn;
    const defaultLabel = labelEl.textContent || "Copy";
    let timer: number | undefined;
    btn.addEventListener("click", async () => {
      const text = (btn.dataset.copyText || "").trim();
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      if (timer) window.clearTimeout(timer);
      labelEl.textContent = ok ? "Copied ✓" : "Copy failed";
      btn.classList.toggle("is-copied", ok);
      timer = window.setTimeout(() => { labelEl.textContent = defaultLabel; btn.classList.remove("is-copied"); }, 1800);
    });
  });
}

initAgeGate();
initThemeSwitcher();
initCoverMode();
initPagefindSearch();
initCatalog();
initModPackButtons();
initDocsDrawer();
initVePrecepts();
initVeCarousels();
initModTabs();
initRwInspectors();
initRwPolicyTabs();
initRwEraFilter();
initVePoseFilters();
initCopyButtons();
