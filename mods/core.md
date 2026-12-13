---
title: RimTease
description: Set timetable and privacy rules for paired intimacy and preview profile edits. No DLC required.
_layout: landing
_disableToc: true
_disableAffix: true
_disableBreadcrumb: true
---

<div class="rt-mod-page" data-mod="core">
<nav class="rt-mod-breadcrumb" aria-label="Breadcrumb"><a href="../index.md#the-mods" data-catalog-back>← All mods</a><span aria-hidden="true">/</span><span>RimTease</span></nav>
<header class="rt-mod-masthead">
<div class="rt-page-cover rt-illustrated-cover rt-cover-core">
<img class="rt-cover-artwork" src="../images/colony-evening.png" width="1774" height="887" alt="Two adult frontier colonists against a planet and a starfield." fetchpriority="high">
<span class="rt-cover-dlc rt-cover-dlc-flagship" aria-hidden="true"><img class="rt-cover-dlc-logo" src="../images/brand/logo-rimtease.svg" width="930" height="160" alt=""></span>
</div>
<div class="rt-mod-heading"><span class="rt-kicker">RimTease collection · Relationships &amp; rules</span><h1>RimTease</h1><p class="rt-mod-tagline">Intimacy comes to the rim.</p><p>Set timetable and privacy rules for paired intimacy in your colony.</p><div class="rt-page-badges"><span>18+</span><span>In development</span><span>No release yet</span></div><a class="rt-download-button" href="#installation">Installation preview <span aria-hidden="true">↓</span></a></div>
</header>
<div class="rt-demo-banner"><strong>Demo catalogue</strong><span>Illustrative images and example dependencies. No downloads yet.</span></div>
<div class="rt-mod-layout"><section class="rt-mod-overview" aria-labelledby="inside-title"><h2 id="inside-title">A closer look</h2><figure class="rt-game-scene"><img src="../images/core-gameplay.png" width="1536" height="1024" alt="Simulated colony scene with adult colonists chatting, walking and sharing a private moment."><button class="rt-hotspot" type="button" style="--x:37%;--y:43%" data-feature="0" aria-label="Preferences & traits" aria-pressed="true" aria-controls="feature-caption">1</button><button class="rt-hotspot" type="button" style="--x:72%;--y:28%" data-feature="1" aria-label="Your colony, your rules" aria-pressed="false" aria-controls="feature-caption">2</button><button class="rt-hotspot" type="button" style="--x:60%;--y:68%" data-feature="2" aria-label="Time together" aria-pressed="false" aria-controls="feature-caption">3</button><figcaption>Gameplay mock-up</figcaption></figure>
<div class="rt-feature-tabs" role="group" aria-label="Explore features"><button type="button" data-feature="0" aria-pressed="true" aria-controls="feature-caption"><span>1</span>Preferences & traits</button><button type="button" data-feature="1" aria-pressed="false" aria-controls="feature-caption"><span>2</span>Your colony, your rules</button><button type="button" data-feature="2" aria-pressed="false" aria-controls="feature-caption"><span>3</span>Time together</button></div>
<div class="rt-feature-caption" id="feature-caption" aria-live="polite"><p data-feature-copy="0">Both colonists must be willing and available.</p><p data-feature-copy="1" hidden>Set timetable and privacy rules for each profile and assign profiles in the RimTease tab.</p><p data-feature-copy="2" hidden>Use the right-click menu to request time together or cancel while the pair is on their way.</p></div>
<h3>How to play in the development build</h3>
<p>Select an eligible adult free colonist, right-click another on the same map and choose <strong>Spend intimate time together</strong>. Temporary quest lodgers are excluded from the order and the policy roster.</p>
<p>Use <strong>RimTease → Policies</strong> to assign timetable and privacy profiles. New games start with <strong>Private Life</strong>, which requires a private spot and allows Recreation, Anything and Sleep. <strong>Allow manual policy override</strong> is on by default and lets you confirm a timetable or privacy exception. With that setting off, the menu hides orders that need an exception. Safety blocks and refusals appear as disabled orders with a reason.</p>
<p>To change an existing profile, open <strong>Manage policies</strong>, select the profile and make your edits. Select <strong>Apply</strong> to review the previous and proposed values for any changes to its name, allowed timetable slots or privacy requirement. Edits that leave those values unchanged show <strong>No effective changes</strong>.</p>
<p>The preview counts colonists assigned directly to the profile separately from those who use it by following the default. Only eligible adult free colonists in the <strong>Policies</strong> table count. Confirm to save or cancel to return to your draft.</p>
<p>If a save's default profile is missing or unavailable, the first usable saved profile becomes the default. If no saved profile can be loaded, the game restores <strong>Private Life</strong>. Colonists keep their assignments to usable profiles. If an assigned profile is unavailable, the colonist follows the recovered default.</p>
<p>If the menu shows <strong>Paired intimacy unavailable</strong>, hover over the disabled order for details. The tooltip groups any reasons the game found by initiator, recipient and activity spot.</p>
<p>To stop both colonists while they’re on their way, select either one, right-click the other and choose <strong>Cancel paired intimacy</strong>.</p>
<h3>What has been tested</h3>
<p>Automated colony tests on Windows with RimWorld 1.7.5028 rev893 verified that a saved activity resumed after restarting the game and completed once. This passed without DLC and with Royalty, Ideology, Biotech and Odyssey, with manual override enabled and disabled in separate saves.</p>
<p>In the no-DLC case, the game rendered the policy table, the editor and the table again after closing the editor. In a controlled Biotech test, pregnancy began on completion and was still present 90 game ticks later. Mouse input, screenshots and restarting with an already confirmed pregnancy remain to be checked.</p>
<p>For policy recovery, the Windows startup check passed with RimWeave loaded. Reloading a caravan save on Windows to verify the colonist's profile assignment and the manual override setting remains pending.</p>
</section>
<aside class="rt-requirements" aria-labelledby="requirements-title"><span class="rt-kicker">Before you play</span><h2 id="requirements-title">Required mods</h2><ul class="rt-requirement-list"><li><a href="https://0n3m0r3.github.io/rimweave-docs/">RimWeave <span aria-hidden="true">↗</span></a><span>The shared framework.</span></li></ul><div class="rt-optional"><h3>Optional</h3><p><a href="body.md" data-mod-link>Body</a> adds anatomy and medical changes. <a href="themes.md" data-mod-link>Themes</a> adds visual choices. RimTease Core requires no DLC.</p></div><details class="rt-install-panel"><summary>View installation preview</summary><p class="rt-install-note" id="installation">RimWorld 1.7 development build. Public downloads are unavailable.</p><ol><li>RimWorld 1.7</li><li><a href="https://0n3m0r3.github.io/rimweave-docs/">RimWeave <span aria-hidden="true">↗</span></a></li><li><a href="core.md" data-mod-link>RimTease</a></li></ol><div class="rt-install-actions"><button type="button" disabled>Steam Workshop</button><button type="button" disabled>Download ZIP</button></div></details></aside></div>
<nav class="rt-page-footer" aria-label="Mod navigation"><a href="../index.md#the-mods" data-catalog-back>← Back to the collection</a></nav>
</div>
