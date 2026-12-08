---
title: Brand, tokens & DLC logo system
description: Shared colour tokens, typography, flagship RimTease mark and RimWorld DLC-inspired expansion logos.
---

<p class="rt-eyebrow">Design system / Identity</p>

# Brand, tokens & DLC logos

<p class="rt-page-lead">A dark frontier palette paired with RimWorld’s own DLC logo grammar.</p>

## Shared colour tokens

The site defaults to dark mode (`#202128`) so inked frontier artwork, warm amber rim lights and velvet rose-burgundy accents read without glare. Light mode keeps a warm paper ground (`#eae6df`) for long-form reading.

### Surface & text tokens

<div class="rt-swatch-grid">
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:#202128"></span><strong>Dark ground</strong><code>#202128</code><span>Default canvas &amp; portrait backdrop</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:#2b2c34"></span><strong>Dark panel</strong><code>#2b2c34</code><span>Cards, sidebars &amp; UI panels</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:#f2e8d9"></span><strong>Warm cream ink</strong><code>#f2e8d9</code><span>Primary light-on-dark typography</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:#e3b782"></span><strong>Ochre gold</strong><code>#e3b782</code><span>Dark-mode links, rim light &amp; highlights</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:#eae6df"></span><strong>Light ground</strong><code>#eae6df</code><span>Light-mode editorial background</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:#9e4859"></span><strong>Frontier burgundy</strong><code>#9e4859</code><span>Light-mode accent &amp; primary actions</span></div>
</div>

### Mod & DLC accent colours

Each mod in the RimTease collection owns a distinct signature hue—mirroring how RimWorld distinguishes *Royalty*, *Ideology*, *Biotech*, *Anomaly* and *Odyssey* at a glance.

<div class="rt-swatch-grid">
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:linear-gradient(180deg,#e47b91,#96384d)"></span><strong>RimTease (Core)</strong><code>#d26279 → #9e3f55</code><span>Velvet rose-burgundy · flagship mark</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:linear-gradient(180deg,#92e6dd,#377e79)"></span><strong>Body</strong><code>#92e6dd → #377e79</code><span>Clinical teal · anatomy &amp; medicine</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:linear-gradient(180deg,#f4d998,#b7863a)"></span><strong>Themes</strong><code>#f4d998 → #b7863a</code><span>Champagne gold · appearance &amp; styles</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:linear-gradient(180deg,#f18f8a,#b04442)"></span><strong>Positions</strong><code>#f18f8a → #b04442</code><span>Warm coral · intimate repertoire</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:linear-gradient(180deg,#c892eb,#733c94)"></span><strong>BDSM</strong><code>#c892eb → #733c94</code><span>Orchid violet · equipment &amp; play</span></div>
<div class="rt-swatch"><span class="rt-swatch-chip" style="background:linear-gradient(180deg,#f2f4f7,#9fa6b0)"></span><strong>Parent silver</strong><code>#f2f4f7 → #9fa6b0</code><span>Weathered metallic parent wordmark</span></div>
</div>

## Typography

- **DLC & cover wordmarks**: wide geometric uppercase letterforms modelled on RimWorld’s official title typography—crisp diagonal terminals on `R`, `M`, `E`, `S` and `D`, heavy uniform `#0d0f14` black outlines, smooth top-to-bottom gradients and subtle weathered distress near the lower edge. Always ship wordmarks as self-contained vector SVGs (pure paths, no system font dependency).
- **Web display headings**: bold condensed uppercase (`Impact`, `"Arial Black"`, `sans-serif`) for cover overlays and editorial anchors.
- **Web & UI copy**: `"Segoe UI", Arial, sans-serif` at `16px` (`1.6` line-height), capped at `78ch` in documentation articles for comfortable reading.

## DLC logo architecture

RimTease treats the core mod as a flagship RimWorld DLC, and every expansion as a modular two-line lockup beneath the shared weathered silver `RIMTEASE` parent header:

1. **Flagship mark (`RimTease` Core)**: the **Succubus Heart** emblem (winged heart with tiny horns and pointed tail) on the left paired with velvet rose-burgundy `RIMTEASE`, aligning cleanly with the navbar and every expansion lockup.
2. **Modular expansion lockups (`Body`, `Themes`, `Positions`, `BDSM`)**: a **compact two-line layout** with the expansion’s flat black-outlined emblem on the left spanning the full height of both stacked lines—weathered silver `RIMTEASE` on top and the colour-coded expansion name at equal visual weight below.
3. **Standalone emblems (`icon-*.svg`) & compact favicon (`favicon.svg`)**: every mod icon uses identical `#0d0f14` ink weight, upper-left cel highlight planes and clean silhouettes legible down to `24px–32px` (navbar, Steam badges and in-game tabs). Browser tabs at `16px` use a dedicated compact `images/favicon.svg` (horned heart + tail filling the square without wide wings) for crisp recognition.

### Flagship wordmark

<div class="rt-logo-hero">
<figure>
<img src="../../images/brand/logo-rimtease.svg" alt="RimTease flagship rose-burgundy wordmark paired with the winged succubus heart emblem.">
<figcaption>Flagship wordmark (<code>images/brand/logo-rimtease.svg</code>) · Velvet rose-burgundy + Succubus Heart</figcaption>
</figure>
</div>

### Expansion lockups

<div class="rt-logo-grid">
<figure class="rt-logo-card">
<img src="../../images/brand/logo-body.svg" alt="RimTease Body expansion logo with the teal anatomical X-chromosome emblem.">
<figcaption><strong>Body</strong> — Anatomical X-chromosome with medical cross (<code>logo-body.svg</code>)</figcaption>
</figure>
<figure class="rt-logo-card">
<img src="../../images/brand/logo-themes.svg" alt="RimTease Themes expansion logo with the gold painter palette and brush emblem.">
<figcaption><strong>Themes</strong> — Painter’s palette &amp; brush (<code>logo-themes.svg</code>)</figcaption>
</figure>
<figure class="rt-logo-card">
<img src="../../images/brand/logo-positions.svg" alt="RimTease Positions expansion logo with the circular yin-yang silhouettes emblem.">
<figcaption><strong>Positions</strong> — Circular yin-yang intertwined silhouettes (<code>logo-positions.svg</code>)</figcaption>
</figure>
<figure class="rt-logo-card">
<img src="../../images/brand/logo-bdsm.svg" alt="RimTease BDSM expansion logo with the orchid-violet linked handcuffs emblem.">
<figcaption><strong>BDSM</strong> — Linked handcuffs (<code>logo-bdsm.svg</code>)</figcaption>
</figure>
</div>

### Standalone emblems (navbar, favicon & in-game tabs)

<div class="rt-icon-strip">
<figure><img src="../../images/brand/icon-rimtease.svg" width="72" height="72" alt="RimTease Succubus Heart emblem."><figcaption>RimTease</figcaption></figure>
<figure><img src="../../images/favicon.svg" width="72" height="72" alt="Compact RimTease horned-heart favicon."><figcaption>Favicon (16px)</figcaption></figure>
<figure><img src="../../images/brand/icon-body.svg" width="72" height="72" alt="Body anatomical X-chromosome emblem."><figcaption>Body</figcaption></figure>
<figure><img src="../../images/brand/icon-themes.svg" width="72" height="72" alt="Themes palette emblem."><figcaption>Themes</figcaption></figure>
<figure><img src="../../images/brand/icon-positions.svg" width="72" height="72" alt="Positions yin-yang emblem."><figcaption>Positions</figcaption></figure>
<figure><img src="../../images/brand/icon-bdsm.svg" width="72" height="72" alt="BDSM handcuffs emblem."><figcaption>BDSM</figcaption></figure>
</div>

### Usage rules & future expansion symbols

- **Never substitute unreadable letters**: replacing a glyph with a symbol is only allowed when the word still reads effortlessly at first glance (as in *Biotech* or *Ideology*). Never turn an `A` or `E` into an `O`-like badge inside `RIMTEASE`.
- **Separate artwork and logos**: covers and hero banners keep artwork and logo overlays as independent layers so titles stay crisp at every screen size.
- **Reserved motif bank for future extensions**: concepts explored during brand development—such as the **high-heel stiletto**, **half-untied satin ribbon**, **bitten apple** and **heart padlock**—remain in reserve for future themed extensions rather than diluting the core mark.

[Design system overview](index.md) · [Next: Illustration direction →](illustrations.md)
