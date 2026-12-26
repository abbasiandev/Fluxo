# 07 — Clean Standalone Starter CSS Reference

This is a clean, self-contained, **zero-legacy** stylesheet synthesizing the exact visual appearance of the `fluxo.ir` main page (`/`), combining `globals.css` (fonts + Mode A hero cosmic tokens), `rive-redesign.css` (canonical design system), `ArticleCard.tsx`, `LivePriceGate.tsx`, and `PurchaseModal.tsx`.

> **Two intentional cleanups vs raw repository CSS:**
> 1. Removes the legacy global `input, select, textarea { background: rgba(10,5,30,.8) !important; ... }` rule from `globals.css` so Light mode and un-overridden form inputs stay crisp and native to `--site-*`.
> 2. Removes the duplicate `.hero-trust-strip span::before { content: '✓' }` pseudo-element so trust pills show only their crisp inline SVG icons.
>
> **Want Mode B (100% pure gold hero without cyan/violet)?** See the commented lines inside Section 4 (`Hero`).

```css
/* ==========================================================================
   1. Self-Hosted Fonts
   ========================================================================== */
@font-face {
  font-family: 'Vazirmatn';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url('/fonts/vazirmatn-arabic.woff2?v=2') format('woff2');
}
@font-face {
  font-family: 'Lalezar';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('/fonts/lalezar-arabic.woff2?v=2') format('woff2');
}

/* ==========================================================================
   2. Design Tokens (Dark Default + Light Theme)
   ========================================================================== */
:root {
  color-scheme: dark;
  --site-bg: #050505;
  --site-surface: #111111;
  --site-raised: #191919;
  --site-ink: #f5f5f7;
  --site-muted: #b0b0b8;
  --site-accent: #f4d548;
  --site-accent-text: #f4d548;
  --site-line: #292929;
  --site-header: rgba(5, 5, 5, 0.84);
  --site-glow: rgba(244, 213, 72, 0.09);
  --site-display: 'Lalezar', 'Vazirmatn', sans-serif;
  --site-body: 'Vazirmatn', system-ui, sans-serif;
  --site-radius: 20px;
  --site-shadow: 0 30px 80px rgba(0, 0, 0, 0.2);
  --site-gutter: clamp(20px, 4vw, 64px);
  --site-section-space: clamp(80px, 11vw, 160px);

  /* Mode A Hero Cascade Tokens (matching live fluxo.ir) */
  --color-canvas: #070314;
  --color-text: #f7f4ff;
  --color-text-muted: #c7bdd8;
  --electric: #00f5ff;
  --violet: #8b5cf6;
  --radius-sm: 4px;
  --type-display: clamp(2.4rem, 6vw, 5.9rem);
}

:root[data-theme='light'] {
  color-scheme: light;
  --site-bg: #faf9f5;
  --site-surface: #ffffff;
  --site-raised: #efeee8;
  --site-ink: #171713;
  --site-muted: #57574e;
  --site-accent-text: #756000;
  --site-line: #d8d7ce;
  --site-header: rgba(250, 249, 245, 0.9);
  --site-glow: rgba(210, 180, 46, 0.1);
  --site-shadow: 0 25px 70px rgba(35, 30, 12, 0.07);

  --color-canvas: #f4f7fb;
  --color-text: #101526;
  --color-text-muted: #344158;
}

/* ==========================================================================
   3. Base, Reset, Utilities & Shared Controls
   ========================================================================== */
*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 96px; direction: rtl; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--site-bg);
  color: var(--site-ink);
  font-family: var(--site-body);
  min-height: 100%;
  overflow-x: hidden;
  -webkit-tap-highlight-color: rgba(244, 213, 72, 0.12);
}
button, input, select, textarea { font-family: var(--site-body); font-size: inherit; }
:focus-visible { outline: 3px solid var(--site-accent-text); outline-offset: 5px; }

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.skip-link {
  position: fixed; z-index: 2000; top: 0.75rem; right: 0.75rem;
  padding: 0.7rem 1rem; border-radius: 8px; background: var(--site-accent);
  color: #171713; font-weight: 700; text-decoration: none;
  transform: translateY(-160%); transition: transform 0.2s ease;
}
.skip-link:focus { transform: translateY(0); }

.route-progress-bar {
  position: fixed; top: 0; right: 0; left: 0; height: 2.5px; z-index: 2000;
  background: var(--site-accent); transform-origin: right center;
  transform: scaleX(0); opacity: 0; pointer-events: none;
  transition: transform 0.35s ease, opacity 0.2s ease;
}
.route-progress-bar.is-active {
  opacity: 1; transform: scaleX(0.82);
  transition: transform 1.6s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.1s ease;
}

.rive-home { background: var(--site-bg); color: var(--site-ink); }
.rive-home main { overflow: clip; }
.site-container {
  max-width: 1328px;
  padding-inline: var(--site-gutter);
  margin-inline: auto;
  width: 100%;
}
.eyebrow {
  display: block; color: var(--site-accent-text);
  font-size: 13px; font-weight: 500; margin-bottom: 24px;
}
.accent-text { color: var(--site-accent-text); }

.site-button {
  display: inline-flex; gap: 24px; justify-content: center; align-items: center;
  min-height: 52px; padding: 15px 28px;
  border: 1px solid var(--site-accent); border-radius: 99px;
  background: var(--site-accent); color: #171713;
  text-decoration: none; font-size: 14px; font-weight: 700; cursor: pointer;
  transition: transform 0.2s, background 0.2s;
  touch-action: manipulation; user-select: none;
}
.site-button:hover { transform: translateY(-2px); background: #ffdf58; }
.site-button:active { transform: scale(0.98); }

.text-link {
  display: inline-flex; align-items: center; gap: 18px;
  color: var(--site-accent-text); text-decoration: none;
  min-height: 44px; font-size: 15px; border-bottom: 1px solid transparent;
}
.text-link:hover { border-bottom-color: var(--site-accent-text); }

/* ==========================================================================
   4. Header, Mobile Menu & Quick Search Modal
   ========================================================================== */
.site-header {
  position: fixed; inset: 0 0 auto; z-index: 1000;
  background: var(--site-header);
  border-bottom: 1px solid var(--site-line);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.site-nav {
  height: 76px; padding-inline: clamp(20px, 3vw, 48px);
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
}
.site-wordmark {
  display: inline-flex; align-items: center; gap: 10px; flex-shrink: 0;
  color: var(--site-ink); text-decoration: none; font-weight: 700; font-size: 18px;
}
.wordmark-symbol { font: 800 34px/1 system-ui, sans-serif; letter-spacing: -4px; direction: ltr; }
.wordmark-symbol span { color: var(--site-accent-text); }
.site-nav-links { display: flex; gap: 28px; align-items: center; }
.site-nav-links a {
  font-size: 14px; color: var(--site-ink); text-decoration: none;
  display: grid; place-items: center; min-height: 44px; position: relative;
}
.site-nav-links a::after {
  content: ''; height: 1px; position: absolute; inset: auto 0 6px;
  background: var(--site-accent-text); transform: scaleX(0); transition: transform 0.2s;
}
.site-nav-links a:hover::after,
.site-nav-links a.is-active::after { transform: scaleX(1); }
.site-nav-links a.is-active { color: var(--site-accent-text); }
.site-nav-actions { display: flex; align-items: center; gap: 12px; }
.nav-account {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 9px 20px; min-height: 44px;
  border: 1px solid var(--site-accent-text); border-radius: 99px;
  color: var(--site-accent-text); text-decoration: none; font-size: 13px; font-weight: 600;
}
.nav-account:hover { background: var(--site-accent); color: #171713; border-color: var(--site-accent); }
.site-icon-button {
  display: grid; place-items: center; width: 44px; height: 44px;
  border: none; border-radius: 50%; background: transparent;
  color: var(--site-ink); cursor: pointer;
}
.site-icon-button svg { width: 22px; height: 22px; }
.site-icon-button:hover { background: var(--site-raised); }
.menu-toggle, .nav-account-icon { display: none; }
.site-mobile-menu {
  position: absolute; inset: 76px 0 auto; background: var(--site-bg);
  padding: 20px var(--site-gutter); border-bottom: 1px solid var(--site-line);
}
.site-mobile-menu[hidden] { display: none; }
.site-mobile-menu a { display: block; padding: 14px 4px; color: var(--site-ink); text-decoration: none; }
.site-mobile-menu a.is-active {
  color: var(--site-accent-text);
  border-inline-start: 2px solid var(--site-accent-text);
  padding-inline-start: 12px;
}

.quick-search-overlay {
  position: fixed; inset: 0; z-index: 10050;
  display: flex; align-items: flex-start; justify-content: center;
  padding: min(12vh, 96px) 16px 16px;
  background: rgba(0, 0, 0, 0.72); backdrop-filter: blur(8px);
}
.quick-search-modal {
  width: min(100%, 620px); border-radius: 22px;
  border: 1px solid var(--site-line); background: var(--site-surface);
  color: var(--site-ink); box-shadow: 0 32px 80px rgba(0, 0, 0, 0.5); overflow: hidden;
}
.quick-search-head {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 18px; border-bottom: 1px solid var(--site-line);
}
.quick-search-head svg { width: 20px; height: 20px; color: var(--site-muted); flex-shrink: 0; }
.quick-search-head input {
  flex: 1; min-width: 0; background: transparent; border: none;
  color: var(--site-ink); font-size: 15px; padding: 8px 0; outline: none;
}
.quick-search-head input::placeholder { color: var(--site-muted); }
.quick-search-close {
  width: 36px; height: 36px; border-radius: 99px;
  border: 1px solid var(--site-line); background: var(--site-raised);
  color: var(--site-ink); font-size: 20px; cursor: pointer;
}
.quick-search-results { padding: 14px 18px; max-height: 55vh; overflow-y: auto; }
.quick-search-label { display: block; font-size: 11px; color: var(--site-muted); margin-bottom: 10px; }
.quick-search-results ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.quick-search-results li a {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 12px; border-radius: 14px; border: 1px solid var(--site-line);
  background: var(--site-raised); color: var(--site-ink); text-decoration: none;
  transition: border-color 0.2s;
}
.quick-search-results li a:hover { border-color: var(--site-accent-text); }
.quick-search-item-main { display: flex; align-items: center; gap: 10px; min-width: 0; }
.quick-search-item-main img { background: #fff; border-radius: 9px; padding: 3px; object-fit: contain; flex-shrink: 0; }
.quick-search-item-main strong {
  display: block; font-size: 13px; white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 280px;
}
.quick-search-item-main span { display: block; font-size: 11px; color: var(--site-muted); }
.quick-search-price { font-size: 12px; font-weight: 700; color: var(--site-accent-text); white-space: nowrap; }
.quick-search-empty { text-align: center; padding: 24px 12px; color: var(--site-muted); font-size: 13px; }
.quick-search-foot {
  display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px;
  padding: 12px 18px; border-top: 1px solid var(--site-line);
  background: var(--site-bg); font-size: 12px;
}
.quick-search-foot a { color: var(--site-accent-text); text-decoration: none; }

/* ==========================================================================
   5. Hero Section & Zero-JS GPU Orbital Backdrop
   Mode B (pure gold): swap --color-canvas -> var(--site-bg),
   --electric -> var(--site-accent-text), and .flash-button.primary -> .site-button.
   ========================================================================== */
.flash-hero {
  position: relative; overflow: hidden; isolation: isolate;
  min-height: clamp(560px, 74svh, 780px);
  padding: 116px var(--site-gutter) 56px;
  background: var(--color-canvas);
}
.flash-fallback {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  overflow: hidden; contain: layout style paint;
  display: grid; place-items: center;
  background:
    radial-gradient(circle at 64% 43%, rgba(139, 92, 246, 0.3), transparent 28%),
    radial-gradient(circle at 18% 72%, rgba(0, 245, 255, 0.12), transparent 30%),
    var(--color-canvas);
}
.hero-orbit-core {
  position: absolute;
  width: clamp(210px, 34vw, 390px); height: clamp(210px, 34vw, 390px);
  border-radius: 50%;
  background: radial-gradient(circle, rgba(244, 213, 72, 0.24) 0%, rgba(118, 87, 255, 0.14) 42%, transparent 70%);
  animation: fluxoCorePulse 5.5s ease-in-out infinite;
  will-change: transform, opacity;
}
.hero-orbit-ring {
  position: absolute; border-radius: 50%;
  border: 1px solid rgba(244, 213, 72, 0.34);
  box-shadow: 0 0 28px rgba(244, 213, 72, 0.08);
  will-change: transform;
}
.hero-orbit-ring-a {
  width: clamp(280px, 50vw, 620px); height: clamp(140px, 24vw, 290px);
  transform: translate3d(0, 0, 0) rotate(-16deg);
  animation: fluxoOrbitA 18s linear infinite;
}
.hero-orbit-ring-b {
  width: clamp(320px, 58vw, 720px); height: clamp(170px, 29vw, 350px);
  border-color: rgba(86, 224, 194, 0.26);
  transform: translate3d(0, 0, 0) rotate(22deg);
  animation: fluxoOrbitB 24s linear infinite;
}
.flash-hero.hero-offscreen .hero-orbit-core,
.flash-hero.hero-offscreen .hero-orbit-ring { animation-play-state: paused; }

@keyframes fluxoCorePulse {
  0%, 100% { transform: translate3d(0, 0, 0) scale(0.95); opacity: 0.72; }
  50% { transform: translate3d(0, 0, 0) scale(1.08); opacity: 1; }
}
@keyframes fluxoOrbitA {
  0% { transform: translate3d(0, 0, 0) rotate(-16deg) scale(1); }
  50% { transform: translate3d(0, 0, 0) rotate(164deg) scale(1.04); }
  100% { transform: translate3d(0, 0, 0) rotate(344deg) scale(1); }
}
@keyframes fluxoOrbitB {
  0% { transform: translate3d(0, 0, 0) rotate(22deg) scale(1.03); }
  50% { transform: translate3d(0, 0, 0) rotate(-158deg) scale(0.96); }
  100% { transform: translate3d(0, 0, 0) rotate(-338deg) scale(1.03); }
}

.flash-hero-content {
  position: relative; z-index: 2; max-width: 1180px; margin: 0 auto; text-align: right;
}
.flash-kicker, .flash-corner {
  font-family: ui-monospace, SFMono-Regular, monospace;
  letter-spacing: 0.12em; color: var(--electric); font-size: 11px;
}
.flash-hero h1 {
  max-width: 760px; margin: 20px 0;
  font-family: var(--site-display); font-size: var(--type-display); font-weight: 400;
  line-height: 1.16; letter-spacing: -0.02em; text-wrap: balance;
  color: var(--color-text); text-shadow: 0 10px 60px rgba(0, 0, 0, 0.28);
}
.flash-hero-content h1 span { color: var(--site-accent-text); }
:root[data-theme='light'] .flash-hero h1 { text-shadow: none; }
.flash-hero p {
  max-width: 550px; color: var(--color-text-muted);
  line-height: 1.9; font-size: clamp(1rem, 1.5vw, 1.2rem);
}
.hero-cta-group {
  display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 28px;
}
.flash-button.primary {
  display: inline-flex; align-items: center; gap: 14px; min-height: 48px;
  padding: 14px 24px; border: 0; border-radius: var(--radius-sm);
  background: linear-gradient(100deg, var(--electric), var(--violet));
  color: #08031a; text-decoration: none; font-weight: 700; font-size: 15px;
  transition: transform 0.2s, box-shadow 0.2s;
}
.flash-button.primary:hover { transform: translateY(-3px); box-shadow: 0 12px 36px rgba(0, 245, 255, 0.2); }
.flash-button.secondary {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 52px; padding: 14px 26px; border-radius: 99px;
  border: 1px solid var(--site-line); background: rgba(17, 17, 17, 0.55);
  color: var(--site-ink); text-decoration: none; font-size: 14px; font-weight: 600;
  transition: border-color 0.2s, background 0.2s;
}
:root[data-theme='light'] .flash-button.secondary { background: rgba(255, 255, 255, 0.85); }
.flash-button.secondary:hover { border-color: var(--site-accent-text); }

.hero-trust-strip {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
  gap: 10px 18px; margin-top: 24px;
}
.hero-trust-strip > span, .hero-trust-link {
  display: inline-flex; align-items: center; gap: 7px; font-size: 12px;
  color: var(--site-muted); text-decoration: none; padding: 7px 12px;
  border-radius: 99px; border: 1px solid var(--site-line);
  background: rgba(17, 17, 17, 0.55);
}
:root[data-theme='light'] .hero-trust-strip > span,
:root[data-theme='light'] .hero-trust-link { background: rgba(255, 255, 255, 0.85); }
.hero-trust-strip svg, .hero-trust-link svg {
  width: 15px; height: 15px; color: var(--site-accent-text); flex-shrink: 0;
}
.hero-trust-link { color: var(--site-ink); border-color: var(--site-accent-text); }
.hero-trust-link:hover { background: var(--site-raised); }

.hero-quick-picks { margin-top: 28px; width: 100%; max-width: 960px; margin-inline: auto; }
.hero-quick-label { display: block; font-size: 12px; color: var(--site-muted); margin-bottom: 12px; }
.hero-quick-list { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.hero-quick-chip {
  display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px;
  border-radius: 99px; border: 1px solid var(--site-line);
  background: var(--site-surface); color: var(--site-ink);
  text-decoration: none; font-size: 12px;
  transition: border-color 0.2s, transform 0.2s;
  touch-action: manipulation; user-select: none;
}
.hero-quick-chip:hover { border-color: var(--site-accent-text); transform: translateY(-1px); }
.hero-quick-chip img { background: #fff; border-radius: 6px; padding: 2px; object-fit: contain; }
.hero-quick-chip span { color: var(--site-accent-text); font-weight: 700; }

.flash-corner { position: absolute; z-index: 3; left: 28px; top: 128px; color: #938ba9; }
.flash-corner.bottom { top: auto; bottom: 28px; color: var(--electric); }

/* ==========================================================================
   6. Need Finder (#need-finder)
   ========================================================================== */
.need-finder-section { padding-block: clamp(56px, 8vw, 108px); border-bottom: 1px solid var(--site-line); }
.need-finder-header { text-align: center; max-width: 720px; margin: 0 auto 36px; }
.need-finder-header h2 {
  font: 400 clamp(34px, 5vw, 60px)/1.35 var(--site-display);
  margin: 0; color: var(--site-ink); text-wrap: balance;
}
.need-finder-header p { margin: 16px auto 0; color: var(--site-muted); font-size: 16px; line-height: 1.9; }
.need-finder-goals {
  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px; margin-bottom: 28px;
}
.need-goal-btn {
  display: flex; flex-direction: column; align-items: flex-start; text-align: right;
  gap: 6px; padding: 16px; border-radius: 16px; border: 1px solid var(--site-line);
  background: var(--site-surface); color: var(--site-ink); cursor: pointer;
  transition: border-color 0.2s, transform 0.2s, background 0.2s;
  touch-action: manipulation; user-select: none;
}
.need-goal-btn strong { font-size: 14px; font-weight: 700; }
.need-goal-btn span { font-size: 12px; line-height: 1.7; color: var(--site-muted); }
.need-goal-btn:hover { border-color: var(--site-accent-text); transform: translateY(-2px); }
.need-goal-btn.is-active { background: var(--site-accent); border-color: var(--site-accent); color: #171713; }
.need-goal-btn.is-active span { color: rgba(23, 23, 19, 0.78); }
.need-goal-btn:active, .need-budget-pill:active,
.catalog-scope button:active, .catalog-filters button:active { transform: scale(0.97); }

.need-budget-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
  gap: 8px; margin-bottom: 24px;
}
.need-budget-label { font-size: 12px; color: var(--site-muted); margin-inline-end: 4px; }
.need-budget-pill {
  min-height: 38px; padding: 7px 14px; border-radius: 99px;
  border: 1px solid var(--site-line); background: var(--site-surface);
  color: var(--site-muted); font-size: 12px; cursor: pointer;
  touch-action: manipulation; user-select: none;
}
.need-budget-pill.is-active {
  background: var(--site-accent); border-color: var(--site-accent);
  color: #171713; font-weight: 700;
}

.need-finder-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
.need-pick-card {
  position: relative; display: flex; flex-direction: column; padding: 22px;
  border-radius: var(--site-radius); border: 1px solid var(--site-line);
  background: var(--site-surface); transition: border-color 0.2s, transform 0.2s;
}
.need-pick-card:hover { border-color: var(--site-accent-text); transform: translateY(-3px); }
.need-pick-card.is-top-pick { border-color: var(--site-accent-text); }
.need-top-pick-badge {
  position: absolute; top: -11px; right: 18px;
  font-size: 10px; font-weight: 700; padding: 3px 10px;
  border-radius: 99px; background: var(--site-accent); color: #171713;
}
.need-pick-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.need-role-badge {
  font-size: 11px; font-weight: 600; color: var(--site-accent-text);
  border: 1px solid var(--site-line); background: var(--site-raised);
  padding: 6px 10px; border-radius: 99px;
}
.need-pick-body h3 { margin: 0 0 12px; font-size: 17px; line-height: 1.7; color: var(--site-ink); }
.need-card-activation {
  display: inline-block; margin: 0 0 10px; font-size: 11px;
  color: var(--site-muted); background: var(--site-raised);
  border: 1px solid var(--site-line); padding: 3px 9px; border-radius: 99px;
}
.need-pick-features { margin: 0 0 20px; padding-inline-start: 18px; color: var(--site-muted); font-size: 13px; line-height: 1.9; }
.need-pick-footer {
  margin-top: auto; display: flex; flex-direction: column; gap: 14px;
  border-top: 1px solid var(--site-line); padding-top: 16px;
}
.need-pick-price small { display: block; color: var(--site-muted); font-size: 11px; margin-bottom: 4px; }
.need-pick-price strong { font-size: 21px; color: var(--site-ink); }
.need-pick-price strong span { font-size: 12px; font-weight: 400; color: var(--site-muted); }
.need-pick-cta { width: 100%; min-height: 46px; padding: 11px 18px; gap: 10px; }
.need-finder-actions {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
  gap: 18px; margin-top: 28px;
}
.need-compare-btn {
  min-height: 44px; padding: 9px 20px; border-radius: 99px;
  border: 1px solid var(--site-accent-text); background: transparent;
  color: var(--site-accent-text); font-size: 13px; font-weight: 700; cursor: pointer;
}
.need-compare-btn:hover { background: var(--site-accent); color: #171713; }

/* ==========================================================================
   7. Catalog, Product Cards, Request Banner & Compare Tray/Modal
   ========================================================================== */
.catalog-section {
  padding-block: var(--site-section-space);
  content-visibility: auto; contain-intrinsic-size: auto 720px;
}
.catalog-heading-compact { text-align: center; max-width: 680px; margin: 0 auto 36px; }
.catalog-heading-compact h2 {
  font: 400 clamp(32px, 4.8vw, 56px)/1.35 var(--site-display);
  margin: 0; color: var(--site-ink); text-wrap: balance;
}
.catalog-heading-compact p { margin: 14px auto 0; color: var(--site-muted); font-size: 15px; line-height: 1.9; }
.catalog-toolbar {
  display: flex; align-items: center; justify-content: space-between;
  gap: 24px; margin-bottom: 24px;
}
.catalog-search { position: relative; width: min(100%, 440px); }
.catalog-search input {
  background: var(--site-surface); border: 1px solid var(--site-line);
  color: var(--site-ink); height: 54px; width: 100%;
  padding: 12px 48px 12px 16px; border-radius: 99px; font-size: 14px;
}
.catalog-search input::placeholder { color: var(--site-muted); opacity: 1; }
.catalog-search input:focus { border-color: var(--site-accent-text); outline: none; }
.catalog-search svg {
  width: 20px; height: 20px; position: absolute; right: 18px; top: 17px;
  color: var(--site-muted); pointer-events: none;
}
.catalog-toolbar-meta { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.catalog-sort select {
  min-height: 46px; padding: 8px 16px; border-radius: 99px;
  border: 1px solid var(--site-line); background: var(--site-surface);
  color: var(--site-ink); font-size: 13px; cursor: pointer;
}
.catalog-count { font-size: 13px; color: var(--site-muted); }

.catalog-scope, .catalog-filters { display: flex; gap: 8px; flex-wrap: wrap; }
.catalog-scope { margin-bottom: 16px; }
.catalog-filters { margin-bottom: 32px; }
.catalog-scope button, .catalog-filters button {
  min-height: 44px; padding: 10px 18px; border: 1px solid var(--site-line);
  border-radius: 99px; color: var(--site-muted); font-size: 13px; cursor: pointer;
  touch-action: manipulation; user-select: none;
}
.catalog-scope button { background: var(--site-raised); }
.catalog-filters button { background: transparent; }
.catalog-filters button:hover { border-color: var(--site-accent-text); }
.catalog-scope button[aria-pressed='true'],
.catalog-filters button[aria-pressed='true'] {
  background: var(--site-accent); border-color: var(--site-accent);
  color: #171713; font-weight: 700;
}

.catalog-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.catalog-card {
  min-width: 0; display: flex; flex-direction: column;
  background: var(--site-surface); border: 1px solid var(--site-line);
  border-radius: var(--site-radius); overflow: hidden;
  transition: border-color 0.2s, transform 0.2s;
}
.catalog-card:hover { border-color: var(--site-accent-text); transform: translateY(-3px); }
.catalog-card.is-compared { border-color: var(--site-accent-text); }
.catalog-card:focus-within { outline: 3px solid var(--site-accent-text); outline-offset: 4px; }
.catalog-card-link {
  display: flex; flex-direction: column; height: 100%;
  padding: 24px; color: var(--site-ink); text-decoration: none;
}
.catalog-card-link:focus-visible { outline: none; }
.catalog-card-top { display: flex; gap: 12px; align-items: center; margin-bottom: 24px; }
.catalog-logo {
  width: 62px; height: 62px; padding: 8px; border-radius: 15px;
  background: #fff; flex-shrink: 0; display: grid; place-items: center; overflow: hidden;
}
.catalog-logo img { width: 100%; height: 100%; object-fit: contain; border-radius: 10px; }
.catalog-category { color: var(--site-muted); font-size: 12px; }
.catalog-popular {
  margin-inline-start: auto; font-size: 10px; font-weight: 700;
  color: #171713; background: var(--site-accent); padding: 4px 9px; border-radius: 99px;
}
.catalog-discount {
  margin-inline-start: auto; font-size: 11px; color: var(--site-accent-text);
  border: 1px solid var(--site-line); padding: 4px 8px; border-radius: 99px;
}
.catalog-popular + .catalog-discount { margin-inline-start: 0; }
.catalog-english {
  display: block; color: var(--site-accent-text);
  text-align: start; font-size: 12px; margin-bottom: 8px;
}
.catalog-card-body h3 {
  font-size: 17px; font-weight: 700; line-height: 1.8;
  color: var(--site-ink); margin: 0 0 12px; overflow-wrap: anywhere;
}
.catalog-card-body p { color: var(--site-muted); font-size: 13px; line-height: 1.95; margin: 0 0 24px; }
.catalog-card-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.catalog-card-meta span {
  font-size: 11px; color: var(--site-muted); background: var(--site-raised);
  border: 1px solid var(--site-line); padding: 4px 10px; border-radius: 99px;
}
.catalog-card-price { display: flex; flex-direction: column; gap: 8px; margin-top: auto; margin-bottom: 20px; }
.catalog-card-price small { color: var(--site-muted); font-size: 11px; }
.catalog-card-price strong { color: var(--site-ink); font-size: 23px; line-height: 1.5; font-weight: 700; }
.catalog-card-price strong span { font-size: 12px; font-weight: 400; color: var(--site-muted); }
.catalog-card-bottom {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  border-top: 1px solid var(--site-line); padding-top: 16px;
  font-size: 11px; color: var(--site-muted);
}
.catalog-action { color: var(--site-accent-text); display: inline-flex; align-items: center; gap: 8px; }
.catalog-card-controls { display: flex; flex-direction: column; gap: 8px; padding: 0 24px 20px; }
.compare-toggle-btn {
  width: 100%; min-height: 40px; padding: 8px 14px; border-radius: 10px;
  border: 1px dashed var(--site-line); background: transparent;
  color: var(--site-muted); font-size: 12px; font-weight: 600; cursor: pointer;
  transition: border-color 0.2s, color 0.2s, background 0.2s;
}
.compare-toggle-btn:hover:not(:disabled) { border-color: var(--site-accent-text); color: var(--site-ink); }
.compare-toggle-btn.is-active {
  border-style: solid; border-color: var(--site-accent-text);
  background: var(--site-raised); color: var(--site-accent-text);
}
.compare-toggle-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.catalog-empty { text-align: center; color: var(--site-muted); padding: 40px; }

.catalog-request-banner {
  margin-top: 40px; padding: 28px; border-radius: var(--site-radius);
  border: 1px solid var(--site-line); background: var(--site-surface);
  display: grid; grid-template-columns: 1fr 1.2fr; gap: 28px; align-items: center;
}
.catalog-request-copy .eyebrow { margin-bottom: 10px; }
.catalog-request-copy h3 { margin: 0 0 8px; font-size: 20px; color: var(--site-ink); }
.catalog-request-copy p { margin: 0; font-size: 14px; line-height: 1.9; color: var(--site-muted); }
.catalog-request-form { display: grid; grid-template-columns: 1fr 1fr auto; gap: 10px; align-items: center; }
.catalog-request-form input {
  min-height: 48px; padding: 10px 14px; border-radius: 12px;
  border: 1px solid var(--site-line); background: var(--site-bg);
  color: var(--site-ink); font-size: 13px;
}
.catalog-request-form input:focus { outline: none; border-color: var(--site-accent-text); }
.catalog-request-form .site-button { min-height: 48px; padding: 10px 22px; white-space: nowrap; }
.catalog-request-error { grid-column: 1 / -1; margin: 0; font-size: 12px; color: #fca5a5; }
.catalog-request-tg { grid-column: 1 / -1; font-size: 12px; color: var(--site-accent-text); text-decoration: none; }
.catalog-request-success {
  padding: 18px; border-radius: 16px; border: 1px solid var(--site-accent-text);
  background: var(--site-raised); display: grid; gap: 6px; font-size: 13px;
}
.catalog-request-success b { color: var(--site-accent-text); letter-spacing: 1px; }

.compare-tray {
  position: fixed; inset: auto 16px 16px; z-index: 950;
  max-width: 960px; margin-inline: auto;
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; flex-wrap: wrap; padding: 14px 18px; border-radius: 18px;
  border: 1px solid var(--site-accent-text); background: var(--site-surface);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}
.compare-tray-items { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.compare-chip {
  display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px;
  border-radius: 99px; background: var(--site-raised);
  border: 1px solid var(--site-line); color: var(--site-ink); font-size: 12px;
}
.compare-chip button {
  background: transparent; border: none; color: var(--site-muted);
  font-size: 16px; line-height: 1; cursor: pointer; padding: 0 2px;
}
.compare-tray-actions { display: flex; align-items: center; gap: 10px; }
.compare-clear-btn {
  min-height: 44px; padding: 8px 14px; border-radius: 99px;
  border: 1px solid var(--site-line); background: transparent;
  color: var(--site-muted); font-size: 13px; cursor: pointer;
}
.compare-open-btn { min-height: 44px; padding: 10px 20px; gap: 8px; }
.compare-open-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }

.compare-modal-overlay {
  position: fixed; inset: 0; z-index: 10000;
  display: flex; align-items: center; justify-content: center;
  padding: 16px; background: rgba(0, 0, 0, 0.74); backdrop-filter: blur(6px);
}
.compare-modal {
  width: min(100%, 960px); max-height: 90vh; overflow: hidden;
  display: flex; flex-direction: column; border-radius: 22px;
  border: 1px solid var(--site-line); background: var(--site-surface);
  color: var(--site-ink); box-shadow: 0 32px 80px rgba(0, 0, 0, 0.5);
}
.compare-modal-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 22px; border-bottom: 1px solid var(--site-line);
}
.compare-modal-header h3 { margin: 0; font-size: 18px; }
.compare-close-btn {
  width: 38px; height: 38px; border-radius: 99px;
  border: 1px solid var(--site-line); background: var(--site-raised);
  color: var(--site-ink); font-size: 20px; cursor: pointer;
}
.compare-table-scroll { overflow: auto; padding: 16px 22px 24px; }
.compare-table { width: 100%; min-width: 580px; border-collapse: collapse; }
.compare-table th, .compare-table td {
  padding: 14px; border-bottom: 1px solid var(--site-line);
  text-align: right; vertical-align: top; font-size: 13px; line-height: 1.8;
}
.compare-table thead th { background: var(--site-raised); font-size: 14px; }
.compare-col-head { display: flex; align-items: center; gap: 10px; }
.compare-col-head img { background: #fff; border-radius: 8px; padding: 4px; object-fit: contain; }
.compare-price-cell { font-size: 16px; font-weight: 700; color: var(--site-accent-text); }
.compare-feature-list { margin: 0; padding-inline-start: 16px; color: var(--site-muted); }
.compare-select-link { width: 100%; min-height: 44px; padding: 10px 16px; font-size: 13px; }

/* ==========================================================================
   8. Smart Bundles (#bundles)
   ========================================================================== */
.smart-bundles-section {
  padding-block: clamp(48px, 7vw, 88px);
  content-visibility: auto; contain-intrinsic-size: auto 720px;
}
.bundle-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.bundle-card {
  display: flex; flex-direction: column; padding: 24px;
  border-radius: var(--site-radius); border: 1px solid var(--site-line);
  background: var(--site-surface); transition: border-color 0.2s, transform 0.2s;
}
.bundle-card:hover { border-color: var(--site-accent-text); transform: translateY(-2px); }
.bundle-card-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
.bundle-logos { display: flex; align-items: center; gap: 8px; }
.bundle-logos img { background: #fff; border-radius: 10px; padding: 4px; object-fit: contain; }
.bundle-plus { font-weight: 800; color: var(--site-accent-text); font-size: 18px; }
.bundle-savings-pill {
  font-size: 11px; font-weight: 700; padding: 4px 10px;
  border-radius: 99px; background: var(--site-accent); color: #171713;
}
.bundle-highlight { font-size: 11px; color: var(--site-accent-text); margin-bottom: 6px; font-weight: 600; }
.bundle-card h3 { margin: 0 0 8px; font-size: 19px; color: var(--site-ink); }
.bundle-card > p { margin: 0 0 16px; font-size: 13px; line-height: 1.9; color: var(--site-muted); }
.bundle-items-list {
  list-style: none; margin: 0 0 18px; padding: 12px 14px;
  border-radius: 14px; border: 1px solid var(--site-line);
  background: var(--site-raised); display: grid; gap: 8px; font-size: 12px;
}
.bundle-items-list li { display: flex; justify-content: space-between; gap: 8px; color: var(--site-muted); }
.bundle-items-list a { color: var(--site-ink); text-decoration: none; font-weight: 600; }
.bundle-items-list a:hover { color: var(--site-accent-text); }
.bundle-price-box {
  margin-top: auto; display: flex; align-items: flex-end;
  justify-content: space-between; gap: 10px; margin-bottom: 16px;
}
.bundle-price-box del { display: block; font-size: 12px; color: var(--site-muted); margin-bottom: 2px; }
.bundle-price-box strong { font-size: 22px; color: var(--site-ink); }
.bundle-price-box strong span { font-size: 12px; font-weight: 400; color: var(--site-muted); }
.bundle-price-box small { font-size: 11px; color: #6ee7b7; font-weight: 600; }
:root[data-theme='light'] .bundle-price-box small { color: #047857; }
.bundle-cta { width: 100%; min-height: 46px; }

/* ==========================================================================
   9. 3-Step Process & Native FAQ Accordion (#faq)
   ========================================================================== */
.home-process-faq {
  padding-block: clamp(48px, 7vw, 96px);
  border-top: 1px solid var(--site-line);
  content-visibility: auto; contain-intrinsic-size: auto 720px;
}
.process-header { text-align: center; max-width: 680px; margin: 0 auto 40px; }
.process-header h2 { font: 400 clamp(32px, 4.8vw, 56px)/1.35 var(--site-display); margin: 0; color: var(--site-ink); }
.simple-steps-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; margin-bottom: 40px; }
.simple-step-card {
  padding: 24px; border-radius: var(--site-radius);
  border: 1px solid var(--site-line); background: var(--site-surface);
}
.simple-step-card span { color: var(--site-accent-text); font: 700 13px monospace; display: block; margin-bottom: 12px; }
.simple-step-card h3 { margin: 0 0 10px; font-size: 17px; color: var(--site-ink); }
.simple-step-card p { margin: 0; color: var(--site-muted); font-size: 13px; line-height: 1.95; }
.faq-list { max-width: 820px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.faq-item {
  border-radius: 16px; border: 1px solid var(--site-line);
  background: var(--site-surface); overflow: hidden;
}
.faq-item summary {
  padding: 18px 20px; font-size: 15px; font-weight: 600; color: var(--site-ink);
  cursor: pointer; list-style: none; display: flex;
  align-items: center; justify-content: space-between; gap: 12px;
}
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary::after { content: '+'; color: var(--site-accent-text); font-size: 20px; line-height: 1; }
.faq-item[open] summary::after { content: '−'; }
.faq-item p { margin: 0; padding: 0 20px 18px; color: var(--site-muted); font-size: 14px; line-height: 2; }
.faq-policy-link { text-align: center; margin-top: 26px; }

/* ==========================================================================
   10. Editorial Guides (#articles) & ArticleCard
   ========================================================================== */
.guides-section {
  padding-block: 40px var(--site-section-space);
  content-visibility: auto; contain-intrinsic-size: auto 720px;
}
.editorial-heading { text-align: center; margin-bottom: 64px; }
.editorial-heading h2 {
  font: 400 clamp(48px, 7.2vw, 100px)/1.3 var(--site-display);
  margin: 0; color: var(--site-ink); text-wrap: balance;
}
.editorial-heading p { color: var(--site-muted); line-height: 2; font-size: 18px; margin: 28px auto 0; max-width: 600px; }
.home-article-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; width: 100%; }
.article-card-link { display: flex; height: 100%; min-width: 0; color: inherit; text-decoration: none; }
.article-card {
  display: flex; flex-direction: column; height: 100%; width: 100%;
  background: var(--site-surface); border: 1px solid var(--site-line);
  border-radius: var(--site-radius); overflow: hidden;
  transition: transform 0.22s ease, border-color 0.22s ease;
}
.article-card:hover { transform: translateY(-4px); border-color: var(--site-accent-text); }
.article-image-container {
  position: relative; width: 100%; aspect-ratio: 16 / 9;
  overflow: hidden; background: var(--site-raised); opacity: 0.88;
}
.article-image { width: 100%; height: 100%; display: block; object-fit: cover; transition: transform 0.35s ease; }
.article-card:hover .article-image { transform: scale(1.04); }
.category-badge {
  position: absolute; top: 12px; right: 12px; z-index: 2;
  padding: 6px 12px; border-radius: 99px;
  background: rgba(5, 5, 5, 0.78); backdrop-filter: blur(8px);
  color: #f5f5f7; font-size: 11px; font-weight: 600;
}
.article-content { display: flex; flex-direction: column; gap: 12px; padding: 20px; flex: 1; }
.article-title {
  margin: 0; font-size: 17px; font-weight: 700; line-height: 1.55;
  color: var(--site-ink); display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden;
}
.article-excerpt {
  margin: 0; font-size: 13px; line-height: 1.9; color: var(--site-muted);
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.article-meta {
  display: flex; justify-content: space-between; align-items: center;
  margin-top: auto; padding-top: 12px; border-top: 1px solid var(--site-line);
  font-size: 12px; color: var(--site-muted);
}
.read-time { display: flex; align-items: center; gap: 4px; }
.read-time svg { color: var(--site-accent-text); }
.guides-more-link { text-align: center; margin-top: 34px; }

/* ==========================================================================
   11. Footer (#support)
   ========================================================================== */
.site-footer {
  border-top: 1px solid var(--site-line); background: var(--site-bg);
  padding-top: 76px; color: var(--site-muted);
  content-visibility: auto; contain-intrinsic-size: auto 720px;
}
.footer-grid-4 { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1.1fr; gap: 40px; padding-bottom: 60px; }
.footer-about .site-wordmark { margin-bottom: 24px; }
.footer-heading { font: 600 14px/1.8 var(--site-body); color: var(--site-ink); margin: 0 0 18px; }
.footer-about p { font-size: 13px; line-height: 2.1; max-width: 390px; margin: 0; }
.footer-meta-list { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 6px; font-size: 12px; }
.footer-meta-list strong { color: var(--site-ink); }
.footer-meta-list a { color: var(--site-accent-text); text-decoration: none; }
.footer-social { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 20px; font-size: 12px; }
.footer-social a, .footer-list a {
  color: var(--site-muted); text-decoration: none;
  display: inline-flex; align-items: center; min-height: 44px;
}
.footer-social a:hover, .footer-list a:hover { color: var(--site-accent-text); }
.footer-list { list-style: none; margin: 0; padding: 0; font-size: 13px; line-height: 2.3; }
.footer-enamad { display: flex; justify-content: center; align-items: center; margin-top: 24px; min-height: 125px; }
.footer-enamad img { display: block; max-width: 140px; max-height: 140px; object-fit: contain; border-radius: 8px; }
.footer-enamad-fallback {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 96px; min-width: 132px; max-width: 168px; padding: 12px 14px;
  border-radius: 12px; border: 1px solid var(--site-line); background: var(--site-raised);
  color: var(--site-ink); font-size: 12px; line-height: 1.7; text-align: center; text-decoration: none;
}
.footer-enamad-fallback:hover { border-color: var(--site-accent-text); color: var(--site-accent-text); }
.footer-trust-caption { font-size: 11px; line-height: 1.9; color: var(--site-muted); margin: 12px 0 0; text-align: center; }
.footer-bottom-line {
  display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px;
  border-top: 1px solid var(--site-line); padding-block: 24px; font-size: 11px;
}
.footer-bottom-line p { margin: 0; line-height: 2; }

/* ==========================================================================
   12. Floating Support, Live Amount & Live Price Glass Toast
   ========================================================================== */
.floating-support {
  position: fixed; left: 18px; bottom: 18px; z-index: 930;
  display: flex; flex-direction: column; align-items: flex-start; gap: 10px;
}
.floating-support-toggle {
  display: inline-flex; align-items: center; gap: 8px; min-height: 46px;
  padding: 10px 16px; border-radius: 99px;
  border: 1px solid var(--site-accent-text); background: var(--site-surface);
  color: var(--site-ink); font-size: 12px; font-weight: 700; cursor: pointer;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}
.floating-support-toggle svg { width: 18px; height: 18px; color: var(--site-accent-text); }
.floating-support-popover {
  width: min(290px, calc(100vw - 36px)); padding: 16px; border-radius: 18px;
  border: 1px solid var(--site-line); background: var(--site-surface);
  color: var(--site-ink); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  display: grid; gap: 10px;
}
.floating-support-link {
  display: flex; align-items: center; justify-content: space-between;
  min-height: 42px; padding: 8px 14px; border-radius: 12px;
  border: 1px solid var(--site-line); background: var(--site-raised);
  color: var(--site-ink); text-decoration: none; font-size: 13px; font-weight: 600;
}
.floating-support-link.is-primary {
  background: var(--site-accent); border-color: var(--site-accent); color: #171713;
}

.live-amount { display: inline-block; min-inline-size: 7ch; font-variant-numeric: tabular-nums; transition: opacity 0.2s ease; }
.live-amount.is-syncing { opacity: 0.65; animation: live-amount-pulse 1.2s ease-in-out infinite; }
@keyframes live-amount-pulse { 0%, 100% { opacity: 0.52; } 50% { opacity: 0.88; } }

.live-price-toast-wrap {
  position: fixed; inset-inline: 16px; inset-block-end: 18px; z-index: 60;
  pointer-events: none; display: flex; justify-content: center;
}
.live-price-pill {
  pointer-events: auto; display: inline-flex; align-items: center; gap: 10px;
  max-width: min(420px, calc(100vw - 24px)); padding: 10px 14px; border-radius: 999px;
  background: linear-gradient(145deg, rgba(18, 24, 38, 0.72) 0%, rgba(15, 23, 42, 0.62) 60%, rgba(45, 212, 191, 0.16) 100%);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(20px) saturate(180%);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.24);
  color: #f8fafc; font-size: 13px; font-weight: 600;
}
:root[data-theme='light'] .live-price-pill {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.84) 0%, rgba(241, 245, 249, 0.74) 60%, rgba(45, 212, 191, 0.16) 100%);
  border-color: rgba(15, 23, 42, 0.14);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  color: #0f172a;
}
.live-price-spinner {
  width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0;
  border: 2px solid rgba(255, 255, 255, 0.24);
  border-top-color: #2dd4bf; border-right-color: #38bdf8;
  animation: lpg-spin 0.8s linear infinite;
}
@keyframes lpg-spin { to { transform: rotate(360deg); } }

/* ==========================================================================
   13. Responsive Breakpoints, Mobile GPU Relief & Reduced Motion
   ========================================================================== */
@media (max-width: 1024px) {
  .home-article-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
}
@media (max-width: 1023px), (pointer: coarse) {
  .hero-orbit-ring { box-shadow: none; will-change: auto; }
  .hero-orbit-core { will-change: auto; }
  .site-header { backdrop-filter: none; -webkit-backdrop-filter: none; background: var(--site-bg); }
}
@media (min-width: 1001px) { .site-mobile-menu { display: none; } }
@media (max-width: 1000px) {
  .site-nav-links { display: none; }
  .menu-toggle { display: grid; }
  .need-finder-goals { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .need-finder-grid, .simple-steps-grid,
  .catalog-grid, .bundle-grid, .footer-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .catalog-request-banner { grid-template-columns: 1fr; }
  .catalog-request-form { grid-template-columns: 1fr 1fr; }
  .catalog-request-form .site-button { grid-column: 1 / -1; }
}
@media (max-width: 768px) {
  .flash-hero { min-height: auto; padding: 104px var(--site-gutter) 44px; }
  .hero-quick-chip { padding: 7px 11px; font-size: 11px; }
  .catalog-request-form { grid-template-columns: 1fr; }
  .home-article-grid { grid-template-columns: 1fr; gap: 16px; }
  .article-title { font-size: 16px; }
  .article-content { padding: 16px; }
  .floating-support-toggle span { display: none; }
  .floating-support-toggle { width: 48px; height: 48px; padding: 0; justify-content: center; }
}
@media (max-width: 700px) {
  .flash-hero-content { padding-inline: 20px; }
  .flash-hero h1 { font-size: clamp(1.6rem, 5.5vw, 2.3rem); line-height: 1.3; }
  .flash-corner { left: 20px; top: 100px; font-size: 9px; }
}
@media (max-width: 640px) {
  .need-finder-goals { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .need-finder-grid, .simple-steps-grid, .bundle-grid { grid-template-columns: minmax(0, 1fr); }
  .compare-tray { inset: auto 10px 10px; padding: 12px; }
  .compare-open-btn { width: 100%; }
  .compare-tray-actions { width: 100%; justify-content: space-between; }
}
@media (max-width: 540px) {
  .site-nav { height: 68px; gap: 10px; padding-inline: 16px; }
  .site-wordmark { font-size: 15px; gap: 8px; }
  .wordmark-symbol { font-size: 30px; }
  .site-nav-actions { gap: 4px; }
  .site-nav .nav-account { display: none; }
  .nav-account-icon { display: grid; }
  .site-mobile-menu { top: 68px; }
  .eyebrow { font-size: 12px; margin-bottom: 18px; }
  .editorial-heading { margin-bottom: 48px; }
  .editorial-heading h2 { font-size: clamp(42px, 12vw, 64px); }
  .editorial-heading p { font-size: 15px; }
  .catalog-toolbar { flex-direction: column; align-items: stretch; gap: 16px; }
  .catalog-filters button { padding-inline: 14px; font-size: 12px; }
  .catalog-grid { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .catalog-card-link { padding: 22px; }
  .quick-search-item-main strong { max-width: 160px; }
  .footer-grid-4 { grid-template-columns: 1fr; gap: 40px; }
  .site-footer { padding-top: 56px; }
  .footer-bottom-line { flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .rive-home *, .site-header *, .site-footer *, .catalog-card,
  .hero-orbit-core, .hero-orbit-ring-a, .hero-orbit-ring-b {
    animation: none !important;
    transition: none !important;
  }
  .catalog-card:hover, .article-card:hover, .site-button:hover,
  .flash-button.primary:hover, .hero-quick-chip:hover { transform: none; }
}
```
