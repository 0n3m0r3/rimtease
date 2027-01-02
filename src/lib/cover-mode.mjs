export const COVER_MODE_KEY = "rt-cover-mode-v1";

export const SOFT_COVER_SLUGS = new Set([
  "body",
  "themes",
  "lingerie",
  "bdsm",
  "positions",
  "sins-precepts",
  "genes",
  "red-light",
  "lust-chemistry",
  "lewd-warcrimes",
  "remote-sextoys",
  "chastity-tech",
  "fucktech",
  "good-pets",
  "human-dairy",
  "sealed-in-latex",
  "boots-heels",
  "races-felines",
  "races-succubi",
  "too-big-for-the-rim",
  "void-brood",
  "lovers-craft",
  "hot-dates",
  "sinful-games",
  "hot-springs",
  "public-use",
  "step-on-me",
  "dirty-laundry",
  "naughty-pasts",
  "kink-stations",
  "honey-trap"
]);

const COVER_SRC_RE = /(^|\/)(images(?:-[0-9a-f]+)?)\/cover-([a-z0-9-]+)\.(png|webp)($|[?#])/i;

export function normalizeCoverMode(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized === "soft" || normalized === "sfw" ? "soft" : "explicit";
}

export function resolveCoverSrc(explicitSrc, mode) {
  if (typeof explicitSrc !== "string" || !explicitSrc) return explicitSrc;
  if (normalizeCoverMode(mode) !== "soft") return explicitSrc;
  return explicitSrc.replace(COVER_SRC_RE, (full, prefix, imagesDir, slug, ext, suffix) => {
    const key = slug.toLowerCase();
    if (!SOFT_COVER_SLUGS.has(key)) return full;
    return `${prefix}${imagesDir}/soft/cover-${key}-soft.${ext}${suffix}`;
  });
}

function readStoredMode() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has("covers")) return normalizeCoverMode(params.get("covers"));
  } catch {
    // Ignore URL parsing errors.
  }
  try {
    const saved = localStorage.getItem(COVER_MODE_KEY);
    if (saved) return normalizeCoverMode(saved);
  } catch {
    // Fall back to sessionStorage when localStorage is unavailable.
  }
  try {
    const saved = sessionStorage.getItem(COVER_MODE_KEY);
    if (saved) return normalizeCoverMode(saved);
  } catch {
    // Ignore storage restrictions.
  }
  return "explicit";
}

function saveStoredMode(mode) {
  try {
    localStorage.setItem(COVER_MODE_KEY, mode);
  } catch {
    // Ignore storage restrictions.
  }
  try {
    sessionStorage.setItem(COVER_MODE_KEY, mode);
  } catch {
    // Ignore storage restrictions.
  }
}

export function initCoverMode() {
  let currentMode = readStoredMode();

  const applyMode = mode => {
    currentMode = normalizeCoverMode(mode);
    document.documentElement.dataset.coverMode = currentMode;
    document.querySelectorAll("img.rt-cover-artwork").forEach(img => {
      if (img.classList.contains("rt-cover-explicit") || img.classList.contains("rt-cover-soft")) {
        return;
      }
      if (!img.dataset.explicitSrc) {
        const attrSrc = img.getAttribute("src");
        if (attrSrc) img.dataset.explicitSrc = attrSrc;
      }
      const baseSrc = img.dataset.explicitSrc;
      if (!baseSrc) return;
      const nextSrc = resolveCoverSrc(baseSrc, currentMode);
      if (img.getAttribute("src") !== nextSrc) {
        img.setAttribute("src", nextSrc);
      }
    });
    document.querySelectorAll(".rt-cover-toggle-btn[data-cover-mode]").forEach(btn => {
      const active = btn.dataset.coverMode === currentMode;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("is-active", active);
    });
  };

  document.querySelectorAll(".rt-cover-toggle").forEach(group => {
    group.addEventListener("click", event => {
      const btn = event.target.closest?.(".rt-cover-toggle-btn[data-cover-mode]");
      if (!btn) return;
      const nextMode = normalizeCoverMode(btn.dataset.coverMode);
      saveStoredMode(nextMode);
      applyMode(nextMode);
    });
  });

  applyMode(currentMode);
  window.addEventListener("pageshow", () => applyMode(readStoredMode()));
  return { apply: applyMode };
}
