---
title: In-game visual standard (Vanilla-like V1)
description: Shared principles for RimTease in-game UI, icons, default pawn aesthetics and medical readability in RimWorld 1.7.
---

<p class="rt-eyebrow">Design system / In-game</p>

# In-game visual standard

<p class="rt-page-lead">One calm, vanilla-aligned default first—built to integrate invisibly with RimWorld 1.7.</p>

While covers and editorial illustrations use RimWorld’s bold storyteller splash aesthetic, everything rendered **inside the running game** prioritizes gameplay readability and native RimWorld harmony. For v1, RimTease ships with a single default **Vanilla-like** theme; alternative visual styles remain opt-in through [RimTease Themes](../../mods/themes.md).

## Shared in-game principles

<div class="rt-feature-grid">
<section>
<span class="rt-detail-number">01</span>
<h3>Native UI before custom chrome</h3>
<p>Settings panels, main tabs, policy lists and surgery dialogs reuse RimWorld’s native window chrome, sliders, checkboxes and typography. Use RimTease accent colours sparingly for section cues or status highlights—never garish full-screen skins.</p>
</section>
<section>
<span class="rt-detail-number">02</span>
<h3>Vanilla pawn &amp; prop grammar</h3>
<p>Default top-down body variants, underwear and props match native RimWorld pawn proportions: bold dark outlines, clean flat matte fills, minimal internal detail and clear readability at ordinary colony zoom levels.</p>
</section>
<section>
<span class="rt-detail-number">03</span>
<h3>Clear separation of state &amp; look</h3>
<p>Anatomy and simulation state belong to <a href="../../mods/body.md">Body</a> and <a href="../../mods/core.md">RimTease Core</a>. Switching themes, toggling visibility or falling back to native sprites must never alter pawn health, biology or simulation state.</p>
</section>
<section>
<span class="rt-detail-number">04</span>
<h3>Crisp small-scale iconography</h3>
<p>Mod icons, gizmos, research badges and tab marks follow the flat black-outlined emblem grammar defined in <a href="identity.md">Brand &amp; logos</a>, tested for clarity at <code>24px–32px</code> against RimWorld’s dark slate toolbar.</p>
</section>
</div>

## Visual tone inside the game vs. illustrations

| Context | Visual language | Tone |
| --- | --- | --- |
| **Covers, banners &amp; catalogue** | Storyteller splash art + RimWorld DLC logos | Provocative, suggestive, Tier A / Tier B |
| **Pawn bodies &amp; clothing (default theme)** | Vanilla-like top-down RimWorld sprites &amp; masks | Clean, restrained, readable at normal zoom |
| **Medical atlas &amp; surgery UI** | Native Health Display atlas style | Clinical, neutral, unambiguous—cosmetic states must never look like disease |
| **Main tabs, settings &amp; gizmos** | Native RimWorld UI controls + flat black-outlined icons | Calm, utilitarian, consistent with base game |

## Mod-specific technical briefs

Detailed asset scopes, layer rules, fallback contracts and verification plans stay with the mod that owns them—do not duplicate technical specs here:

- **Body layers, clothing adaptation masks &amp; validation captures**: [Themes artist brief](../visuals/themes.md)
- **Medical diagrams, implants, settings UI &amp; attachment markers**: [Body visual requirements](../visuals/body.md)
- **Health Display atlas integration &amp; acceptance checks**: [Health Display visual brief](../visuals/health-display.md)

[← Recurring colony cast](cast.md) · [Design system overview](index.md)
