import { initCatalog } from "./catalog.js";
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
    const slides = [...root.querySelectorAll("[data-ve-slide]")];
    const thumbs = [...root.querySelectorAll("[data-ve-thumb]")];
    const prevBtn = root.querySelector("[data-ve-prev]");
    const nextBtn = root.querySelector("[data-ve-next]");
    const counter = root.querySelector("[data-ve-counter]");
    const caption = root.querySelector("[data-ve-caption]");
    if (!slides.length) return;
    let index = Math.max(0, slides.findIndex(s => !s.hidden));

    const show = nextIndex => {
      index = ((nextIndex % slides.length) + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.hidden = i !== index;
      });
      thumbs.forEach((thumb, i) => {
        const active = i === index;
        thumb.classList.toggle("on", active);
        thumb.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (counter) counter.textContent = `${index + 1} / ${slides.length}`;
      if (caption) caption.textContent = slides[index].dataset.veCaption || "";
    };

    prevBtn?.addEventListener("click", () => show(index - 1));
    nextBtn?.addEventListener("click", () => show(index + 1));
    thumbs.forEach((thumb, i) => {
      thumb.addEventListener("click", () => show(i));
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
    show(index);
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
    initVePrecepts();
    initVeCarousels();
    document.querySelector(".navbar-brand")?.insertAdjacentHTML(
      "beforeend", '<span class="rt-nav-status">In development</span>');
    document.querySelector("#logo")?.setAttribute("alt", "");

    // DocFX renders and refreshes these controls after the start hook.
    const navbar = document.querySelector("#navbar");
    const labelControls = () => {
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
