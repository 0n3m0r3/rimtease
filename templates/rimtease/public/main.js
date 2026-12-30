import { initCatalog } from "./catalog.js";
import { initCoverMode } from "./cover-mode.js";
import { initPackBuilder } from "./pack-builder.js";

const AGE_KEY = "rt-age-verified-v1";

function isAgeVerified() {
  try {
    return localStorage.getItem(AGE_KEY) === "yes" || sessionStorage.getItem(AGE_KEY) === "yes";
  } catch {
    return false;
  }
}

function saveAgeVerified() {
  try {
    localStorage.setItem(AGE_KEY, "yes");
  } catch {
    // Fall back to sessionStorage when localStorage is unavailable.
  }
  try {
    sessionStorage.setItem(AGE_KEY, "yes");
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function initAgeGate() {
  if (isAgeVerified()) return;

  const logoSrc = document.querySelector("#logo")?.getAttribute("src") || "";
  const backgroundEls = [
    ...document.querySelectorAll("body > header, body > main, body > footer, #search-results")
  ];
  const prevInert = new Map();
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

  const onKeydown = event => {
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
    for (const el of backgroundEls) {
      el.inert = Boolean(prevInert.get(el));
    }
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

function initVePrecepts() {
  document.querySelectorAll("[data-ve-precept]").forEach(card => {
    const buttons = [...card.querySelectorAll("[data-ve-lvl]")];
    const panels = [...card.querySelectorAll("[data-ve-panel]")];
    if (!buttons.length || !panels.length) return;
    buttons.forEach(btn => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.veLvl;
        buttons.forEach(other => {
          const active = other === btn;
          other.classList.toggle("on", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        panels.forEach(panel => {
          panel.hidden = panel.dataset.vePanel !== target;
        });
      });
    });
  });
}

function initVeCarousels() {
  document.querySelectorAll("[data-ve-carousel]").forEach(root => {
    const track = root.querySelector("[data-ve-track]");
    const viewport = root.querySelector(".ve-carousel-viewport");
    const slides = [...root.querySelectorAll("[data-ve-slide]")];
    const thumbs = [...root.querySelectorAll("[data-ve-thumb]")];
    const dots = [...root.querySelectorAll("[data-ve-dot]")];
    const progressFill = root.querySelector("[data-ve-progress]");
    const prevBtn = root.querySelector("[data-ve-prev]");
    const nextBtn = root.querySelector("[data-ve-next]");
    const counter = root.querySelector("[data-ve-counter]");
    const caption = root.querySelector("[data-ve-caption-out], .ve-carousel-cap [data-ve-caption]");
    if (!slides.length) return;
    let index = Math.max(0, slides.findIndex(s => s.classList.contains("is-active") || !s.hidden));

    const show = nextIndex => {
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
        slides.forEach((slide, i) => {
          slide.hidden = i !== index;
        });
      }
      thumbs.forEach((thumb, i) => {
        const active = i === index;
        thumb.classList.toggle("on", active);
        thumb.setAttribute("aria-selected", active ? "true" : "false");
      });
      dots.forEach((dot, i) => {
        const active = i === index;
        dot.classList.toggle("on", active);
        dot.setAttribute("aria-selected", active ? "true" : "false");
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
    thumbs.forEach((thumb, i) => {
      thumb.addEventListener("click", () => show(i));
    });
    dots.forEach((dot, i) => {
      dot.addEventListener("click", () => show(i));
    });
    root.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        show(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        show(index + 1);
      }
    });

    if (track && viewport && slides.length > 1) {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let dx = 0;
      let lockedHoriz = false;
      let pointerId = null;

      viewport.addEventListener("pointerdown", event => {
        if (event.target.closest("button, a")) return;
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
          if (Math.abs(moveY) > Math.abs(moveX)) {
            dragging = false;
            return;
          }
          lockedHoriz = true;
          track.classList.add("is-dragging");
        }
        dx = moveX;
        event.preventDefault();
        const width = viewport.clientWidth || 1;
        const basePct = -index * 100;
        const offsetPct = (dx / width) * 100;
        track.style.transform = `translate3d(${basePct + offsetPct}%, 0, 0)`;
        if (progressFill) {
          progressFill.classList.add("is-dragging");
          progressFill.style.transform = `translate3d(${(index - dx / width) * 100}%, 0, 0)`;
        }
      });

      const endDrag = event => {
        if (!dragging || (pointerId !== null && event.pointerId !== pointerId)) return;
        dragging = false;
        track.classList.remove("is-dragging");
        progressFill?.classList.remove("is-dragging");
        const width = viewport.clientWidth || 1;
        const threshold = Math.max(42, width * 0.14);
        if (lockedHoriz && Math.abs(dx) > threshold) {
          show(dx < 0 ? index + 1 : index - 1);
        } else {
          show(index);
        }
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

function initModTabs() {
  document.querySelectorAll("[data-rt-mod-tabs]").forEach(root => {
    const tabs = [...root.querySelectorAll("[data-rt-tab]")];
    const panels = [...root.querySelectorAll("[data-rt-panel]")];
    const tabbar = root.querySelector(".rt-rw-tabbar");
    if (!tabs.length || !panels.length) return;

    const validIds = new Set(panels.map(p => p.dataset.rtPanel));

    const activate = (tabId, { scroll = false, focus = false } = {}) => {
      if (!validIds.has(tabId)) return false;
      tabs.forEach(tab => {
        const active = tab.dataset.rtTab === tabId;
        tab.classList.toggle("on", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
        if (active && focus) tab.focus();
      });
      panels.forEach(panel => {
        panel.hidden = panel.dataset.rtPanel !== tabId;
      });
      if (scroll && tabbar) {
        tabbar.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return true;
    };

    const activateForHash = (rawHash, { scroll = true } = {}) => {
      if (!rawHash || rawHash.length < 2) return false;
      let id;
      try { id = decodeURIComponent(rawHash.slice(1)); } catch { return false; }
      const target = document.getElementById(id);
      if (!target) return false;
      const panel = target.closest("[data-rt-panel]");
      if (!panel || !root.contains(panel)) return false;
      activate(panel.dataset.rtPanel, { scroll: false });
      if (scroll) {
        window.requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      return true;
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => {
        activate(tab.dataset.rtTab, { scroll: false });
      });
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

    root.closest(".rt-mod-page")?.querySelectorAll("[data-rt-jump-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const tabId = btn.dataset.rtJumpTab;
        const era = btn.dataset.rtJumpEra;
        const hashTarget = btn.dataset.rtJumpHash;
        activate(tabId, { scroll: !hashTarget });
        if (era) {
          const panel = root.querySelector(`[data-rt-panel="${tabId}"]`);
          const eraBtn = panel?.querySelector(`[data-rw-era-btn="${era}"]`);
          eraBtn?.click();
        }
        if (hashTarget) {
          window.requestAnimationFrame(() => {
            activateForHash(hashTarget, { scroll: true });
          });
        }
      });
    });

    root.closest(".rt-mod-page")?.querySelectorAll('a[href^="#"]').forEach(link => {
      link.addEventListener("click", event => {
        const href = link.getAttribute("href");
        if (activateForHash(href, { scroll: true })) {
          event.preventDefault();
          if (window.location.hash !== href) {
            history.replaceState(null, "", href);
          }
        }
      });
    });

    window.addEventListener("hashchange", () => activateForHash(window.location.hash, { scroll: true }));
    if (window.location.hash) {
      activateForHash(window.location.hash, { scroll: true });
    }
  });
}

function initRwInspectors() {
  document.querySelectorAll("[data-rw-inspector]").forEach(root => {
    const triggers = [...root.querySelectorAll("[data-rw-trigger]")];
    const panes = [...root.querySelectorAll("[data-rw-pane]")];
    if (!triggers.length || !panes.length) return;

    const select = key => {
      if (!key) return;
      triggers.forEach(btn => {
        const active = btn.dataset.rwTrigger === key;
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      panes.forEach(pane => {
        pane.hidden = pane.dataset.rwPane !== key;
      });
    };

    const syncVisible = () => {
      const current = triggers.find(btn => btn.classList.contains("is-selected") && !btn.hidden);
      if (current) {
        select(current.dataset.rwTrigger);
        return;
      }
      const firstVisible = triggers.find(btn => !btn.hidden);
      if (firstVisible) {
        select(firstVisible.dataset.rwTrigger);
      } else {
        triggers.forEach(btn => {
          btn.classList.remove("is-selected");
          btn.setAttribute("aria-pressed", "false");
        });
        panes.forEach(pane => { pane.hidden = true; });
      }
    };

    triggers.forEach(btn => {
      btn.addEventListener("click", () => {
        select(btn.dataset.rwTrigger);
      });
    });

    root.addEventListener("rw:sync-selection", syncVisible);
    syncVisible();
  });
}

function initRwPolicyTabs() {
  document.querySelectorAll("[data-rw-policy-group]").forEach(group => {
    const btns = [...group.querySelectorAll("[data-rw-policy-btn]")];
    const panels = [...group.querySelectorAll("[data-rw-policy-panel]")];
    if (!btns.length || !panels.length) return;

    const select = key => {
      btns.forEach(btn => {
        const active = btn.dataset.rwPolicyBtn === key;
        btn.classList.toggle("on", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      panels.forEach(panel => {
        panel.hidden = panel.dataset.rwPolicyPanel !== key;
      });
    };

    btns.forEach(btn => {
      btn.addEventListener("click", () => {
        select(btn.dataset.rwPolicyBtn);
      });
    });

    const initial = btns.find(btn => btn.classList.contains("on")) || btns[0];
    if (initial) select(initial.dataset.rwPolicyBtn);
  });
}

function initRwEraFilter() {
  document.querySelectorAll("[data-rw-era-scope]").forEach(scope => {
    const btns = [...scope.querySelectorAll("[data-rw-era-btn]")];
    const items = [...scope.querySelectorAll("[data-rw-era]")];
    const countEl = scope.querySelector("[data-rw-era-count]");
    const defaultCount = countEl ? countEl.textContent : "";
    if (!btns.length || !items.length) return;

    const apply = era => {
      btns.forEach(btn => {
        const active = btn.dataset.rwEraBtn === era;
        btn.classList.toggle("on", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      let visibleCount = 0;
      items.forEach(item => {
        const eras = (item.dataset.rwEra || "").split(/\s+/).filter(Boolean);
        const show = era === "all" || eras.includes(era);
        item.hidden = !show;
        if (show) visibleCount += 1;
      });
      if (countEl) {
        countEl.textContent = era === "all" ? defaultCount : `${visibleCount} shown`;
      }
      scope.querySelectorAll("[data-rw-inspector]").forEach(insp => {
        insp.dispatchEvent(new CustomEvent("rw:sync-selection"));
      });
    };

    btns.forEach(btn => {
      btn.addEventListener("click", () => apply(btn.dataset.rwEraBtn));
    });
    const initial = btns.find(btn => btn.classList.contains("on")) || btns[0];
    if (initial) apply(initial.dataset.rwEraBtn);
  });
}

function initVePoseFilters() {
  document.querySelectorAll("[data-ve-pose-section]").forEach(section => {
    const tabs = [...section.querySelectorAll("[data-ve-pose-tab]")];
    const cards = [...section.querySelectorAll("[data-pose-cat]")];
    if (!tabs.length || !cards.length) return;
    const isInspector = section.hasAttribute("data-rw-inspector") || Boolean(section.querySelector("[data-rw-inspector]"));
    const syncOddSpan = () => {
      if (isInspector) return;
      cards.forEach(card => card.classList.remove("is-wide"));
      const visible = cards.filter(card => !card.hidden);
      if (visible.length > 1 && visible.length % 2 === 1) {
        visible[visible.length - 1].classList.add("is-wide");
      }
    };
    const syncInspectors = () => {
      if (section.matches("[data-rw-inspector]")) {
        section.dispatchEvent(new CustomEvent("rw:sync-selection"));
      }
      section.querySelectorAll("[data-rw-inspector]").forEach(insp => {
        insp.dispatchEvent(new CustomEvent("rw:sync-selection"));
      });
    };
    syncOddSpan();
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.vePoseTab;
        tabs.forEach(other => {
          const active = other === tab;
          other.classList.toggle("on", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        cards.forEach(card => {
          card.hidden = target !== "all" && card.dataset.poseCat !== target;
        });
        syncOddSpan();
        syncInspectors();
      });
    });
  });
}

function initModScrollspy() {
  document.querySelectorAll("[data-rt-scrollspy]").forEach(nav => {
    const links = [...nav.querySelectorAll("a[href^='#']")];
    const items = links
      .map(link => {
        const id = decodeURIComponent(link.getAttribute("href").slice(1));
        const target = document.getElementById(id);
        return target ? { link, target } : null;
      })
      .filter(Boolean);
    if (!items.length) return;

    const setActive = activeLink => {
      items.forEach(({ link }) => {
        const isCurrent = link === activeLink;
        link.classList.toggle("is-active", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };

    const visible = new Set();
    const pickActive = () => {
      if (visible.size > 0) {
        const firstVisible = items.find(({ target }) => visible.has(target));
        if (firstVisible) {
          setActive(firstVisible.link);
          return;
        }
      }
      const threshold = window.innerHeight * 0.28;
      let current = items[0];
      for (const item of items) {
        if (item.target.getBoundingClientRect().top <= threshold) current = item;
        else break;
      }
      setActive(current.link);
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        pickActive();
      }, { rootMargin: "-15% 0px -70% 0px", threshold: 0 });
      items.forEach(({ target }) => observer.observe(target));
    }

    let rafId = 0;
    window.addEventListener("scroll", () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        pickActive();
      });
    }, { passive: true });
    window.addEventListener("hashchange", pickActive);
    pickActive();
  });
}

function initCopyLoadOrder() {
  document.querySelectorAll("[data-copy-load-order]").forEach(btn => {
    const labelEl = btn.querySelector("[data-copy-label]") || btn;
    const defaultLabel = labelEl.textContent;
    let timer = null;

    btn.addEventListener("click", async () => {
      let text = (btn.dataset.copyLoadOrder || "").replace(/\\n/g, "\n").trim();
      if (!text) {
        const list = btn.closest(".rt-sidebar-block")?.querySelector("[data-load-order-list]");
        if (list) {
          text = [...list.querySelectorAll("li")]
            .map(li => (li.querySelector("strong, a")?.textContent || li.textContent).trim())
            .filter(Boolean)
            .join("\n");
        }
      }
      if (!text) return;

      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.append(ta);
          ta.select();
          copied = document.execCommand("copy");
          ta.remove();
        } catch {
          copied = false;
        }
      }

      if (timer) clearTimeout(timer);
      labelEl.textContent = copied ? "Copied ✓" : "Copy failed";
      btn.classList.toggle("is-copied", copied);
      timer = setTimeout(() => {
        labelEl.textContent = defaultLabel;
        btn.classList.remove("is-copied");
      }, 2200);
    });
  });
}

function initCopyTextButtons() {
  document.querySelectorAll("[data-copy-text]").forEach(btn => {
    const labelEl = btn.querySelector("[data-copy-label]") || btn;
    const defaultLabel = labelEl.textContent;
    let timer = null;

    btn.addEventListener("click", async () => {
      const text = (btn.dataset.copyText || "").trim();
      if (!text) return;

      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.append(ta);
          ta.select();
          copied = document.execCommand("copy");
          ta.remove();
        } catch {
          copied = false;
        }
      }

      if (timer) clearTimeout(timer);
      labelEl.textContent = copied ? "Copied ✓" : "Copy failed";
      btn.classList.toggle("is-copied", copied);
      timer = setTimeout(() => {
        labelEl.textContent = defaultLabel;
        btn.classList.remove("is-copied");
      }, 1800);
    });
  });
}

export default {
  defaultTheme: "dark",
  showLightbox(image) {
    return !image.closest(".rt-catalog, .rt-mod-page, a") && image.naturalWidth > 200 && image.naturalHeight > 200;
  },
  start() {
    initAgeGate();
    initCatalog();
    initPackBuilder();
    const coverMode = initCoverMode();
    initVePrecepts();
    initVeCarousels();
    initModTabs();
    initRwInspectors();
    initRwPolicyTabs();
    initRwEraFilter();
    initVePoseFilters();
    initModScrollspy();
    initCopyLoadOrder();
    initCopyTextButtons();
    document.querySelector("#logo")?.setAttribute("alt", "");

    // DocFX renders and refreshes these controls after the start hook.
    const navbar = document.querySelector("#navbar");
    const labelControls = () => {
      coverMode.mount(navbar);
      navbar.querySelectorAll(".icons a[title]").forEach(control => {
        control.setAttribute("aria-label", control.title);
      });
      navbar.querySelectorAll(".icons i").forEach(icon => icon.setAttribute("aria-hidden", "true"));
      const theme = navbar.querySelector(".icons [data-bs-toggle='dropdown']");
      if (theme && !theme.hasAttribute("role")) {
        theme.setAttribute("role", "button");
        theme.setAttribute("tabindex", "0");
        theme.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            theme.click();
          }
        });
      }
    };
    if (navbar) {
      new MutationObserver(labelControls).observe(navbar, { childList: true, subtree: true });
      labelControls();
    }
  }
};
