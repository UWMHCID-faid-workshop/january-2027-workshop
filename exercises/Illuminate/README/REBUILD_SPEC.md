# Illuminate — Complete Agent Rebuild Specification

This document specifies every architectural, visual, behavioral, and edge-case detail needed for an agent to rebuild **Illuminate** from scratch with exact functional and UX parity.

---

## 1. Hard Constraints

1. **Zero images:** Zero `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` files, zero `<img>` tags, zero `data:image/...` URIs, and zero image generation/processing calls. Every visual element (parchment texture, border rails, vines, corner medallions, Gemini-drawn topic icons, drop-cap backings, margin glyphs, dividers, watercolor bloom ripple) must be pure CSS and JS-generated inline SVG.
2. **Zero build step (`file://` and HTTP compatible):** Use classic `<script src="./js/...">` tags attached to `window.Illuminate` (NOT `<script type="module">`, which fails over `file://` due to CORS). Include cache-busting query strings (`?v=...`) on CSS/JS links in `index.html`.
3. **No hardcoded secrets:** Never write any API key into source files, config files, or documentation. Store the user's Gemini API key exclusively in browser `localStorage` via a masked `<input type="password">` in **API Settings**.
4. **Gemini-only rendering (no local mock/heuristic fallback):** Never fake illumination locally. When no API key is configured, when text has been edited/changed, while a request is in flight, or when a Gemini call fails, render the page in a **neutral black-and-white unstyled state** (`data-render-state="plain"`).
5. **Explicit manual execution only:** Never auto-run Gemini on page load/reload, text edits, file drops, folder imports, or API key saves. Run Gemini **only** when the user explicitly clicks **`Illuminate`** (top bar or right panel), **`Run Prompt`** (left panel), or **`Retry with Gemini`** (diagnostic card).
6. **Verbatim authorship integrity:** Never allow Gemini to silently drop, rewrite, or alter the user's source words.

---

## 2. Exact File Structure & Script Load Order

```text
Illuminate/
├── index.html                  # App shell, minimal top bar, twin resizable sidebars,
│                               # API Settings modal, folio stage, diagnostic card
├── css/
│   └── styles.css              # Dynamic blended CSS vars, plain B&W state, parchment CSS,
│                               # twin Version Studios, live inline diff styles, 12-col grid,
│                               # theme-matched scrollbars, watercolor bloom animation
└── js/
    ├── blend.js                # 5 anchor palettes, 5-way RGB mixer, computeBlendedTokens
    ├── interpreter.js          # Text segmenter, strict plan validator, reconcileVerbatim
    ├── prompts.js              # Prompt version store (localStorage), bulkImport, word/line diff
    ├── gemini.js               # Direct browser REST client, low-thinking, auto-retry, diagnostics
    ├── samples.js              # 3 curated literary passages
    ├── texts.js                # Text version store (localStorage), 3-sample seeding, bulkImport
    ├── ornaments.js            # Unified single-SVG perimeter frame, strict SVG sanitizer, icons
    └── app.js                  # State, twin inline diff editors, resizers, folder I/O, watercolor
```

**Exact `<script>` load order in `index.html`:**
`blend.js` → `interpreter.js` → `prompts.js` → `gemini.js` → `samples.js` → `texts.js` → `ornaments.js` → `app.js`.

---

## 3. UI Layout & Chrome Specification

### 3.1 Top Bar (`.toolbar`, sticky at `top: 14px`, `max-width: 920px`)
Contains **exactly three regions** (no `More`, no `Blend Controls`, no `Analyze Blend`, no `Shimmer`, no `Classic`/`Bespoke` toggle, no `Prompt`/`Edit Text` top buttons, no blend % bar, no `artistNote`/`rationale`):
1. **Left — Clickable `Illuminate` Logo Button (`#illuminate-btn`):**
   - `<button type="button" class="toolbar-brand brand-btn">` with `❦` glyph + `Illuminate` in `Cinzel Decorative`.
   - **Always retains rich color** (dark espresso-to-jade gradient pill `#2b1d15 → #1d3938`, gold border `#c6942e`, gold gradient lettering) **even in `[data-render-state="plain"]`** when the rest of the bar and page turn neutral black-and-white.
   - Clicking runs `runSemanticAnalysis()` on the current live text + current live prompt draft (disabled while awaiting Gemini).
2. **Center — Live Status Description (`.toolbar-status` → `#status-message`):**
   - Flex-centered (`flex: 1; min-width: 0; text-align: center;`), allows graceful wrapping up to **2 lines** (`-webkit-line-clamp: 2`).
   - Displays concise live status (`Click Illuminate or Run Prompt to design this page.`, `Waiting for gemini-3.5-flash-lite to design this page…`, `Illuminated by gemini-3.5-flash-lite.`, import/export/version confirmations, or diagnostic pointer on failure).
3. **Right — `API Settings` Button (`#toggle-settings-btn`):**
   - Opens `#settings-drawer` modal (masked Gemini API key input, editable Model ID defaulting to `gemini-3.5-flash-lite`, `Clear Key`, `Save & Analyze` — saving stores key/model in `localStorage` without auto-running Gemini).

### 3.2 Symmetrical Collapsible & Resizable Sidebars (Start Closed)
Both sidebars start **collapsed** on load (`setPromptPanelOpen(false)`, `setEditPanelOpen(false)`).

- **Persistent Edge Re-Open Tabs (pinned at `top: 76px`, cleanly below the top bar with zero overlap):**
  - Left edge: `#reopen-prompt-btn` (**`Prompt »`**) — hides when `body.prompt-panel-open`.
  - Right edge: `#reopen-edit-btn` (**`« Edit Text`**) — hides when `body.edit-panel-open`.
- **Drag-to-Resize Handles:**
  - `#prompt-resizer` on right edge of `#prompt-panel` (`--prompt-panel-w`, default `340px`, saved in `illuminate_prompt_panel_w`).
  - `#edit-resizer` on left edge of `#editor-drawer` (`--edit-panel-w`, default `360px`, saved in `illuminate_edit_panel_w`).
  - Clamped to `260px .. min(760px, 65vw)` via pointer capture (`pointerdown`/`pointermove`/`pointerup`).
  - Add `body.is-resizing` during drag to disable CSS transitions for zero lag; call `syncBorderIfResized()` on release.
  - On desktop (`> 1120px`), `.app-shell` shifts smoothly via `margin-left: var(--prompt-panel-w)` / `margin-right: var(--edit-panel-w)`. Below `1120px`, sidebars overlay cleanly.

#### Left Sidebar — `Prompt` (`#prompt-panel`)
- **Header:** Title **`Prompt`**, metadata `Model: <model> · low thinking (512)`, collapse button **`«`** (no `Copy` button).
- **Version Bar:** `<select id="prompt-version-select">` + **`+ New`**, **`Rename`**, **`Delete`** (`Delete` disabled when only 1 version exists).
- **Inline Name Bar (`#prompt-name-bar`, `[hidden]` when inactive):** `<input id="prompt-name-input">` + `OK` + `Cancel` (supports `Enter` to confirm, `Escape` to cancel).
- **Folder I/O Row:** **`Import from Folder`** (`#prompt-folder-upload`, `webkitdirectory directory multiple`) + **`Export to Folder`** (`#export-prompt-folder-btn`).
- **Hint Row:** `Use {{TEXT}} for passage. Edits show inline until saved.` (No `Show Diff` button.)
- **Always-On Live Inline Diff Editor (`#prompt-inline-editor`, `contenteditable="true"`):** Shows live green `<mark class="diff-inline-add">` for added words and live red strikethrough `<del class="diff-inline-del" contenteditable="false">` for deleted words on every keystroke until **`Revert`** or **`Save New`**.
- **Unsaved Changes Bar (`#prompt-changes-bar`, `[hidden]` when clean):** `Unsaved changes` + `+N / −M words`.
- **Footer (`.prompt-panel-footer`):**
  - Left: `#prompt-stats` live estimated token count (`~N tokens`, calculated as `Math.ceil(fullRenderedPrompt.length / 4)` for prompt template + injected passage).
  - Right: **`Revert`** (`[hidden]` when clean), **`Save`** / **`Save New`** (`disabled` when clean), **`Run Prompt`** (sends live unsaved draft immediately to Gemini).

#### Right Sidebar — `Edit Text` (`#editor-drawer`)
Mirrors the left sidebar identically:
- **Header:** Title **`Edit Text`**, hint `Plain text or Markdown (# Heading, ---)`, collapse button **`»`**.
- **Version Bar:** `<select id="text-version-select">` seeded with all 3 sample passages (*Of Gardens & Light*, *The Astronomer's Notebook*, *Chronicle of the Quiet Sea*) + **`+ New`**, **`Rename`**, **`Delete`**.
- **Inline Name Bar (`#text-name-bar`, `[hidden]` when inactive).**
- **Folder I/O Row:** **`Import from Folder`** (`#folder-upload`, `webkitdirectory directory multiple`) + **`Export to Folder`** (`#export-folder-btn`). (No `Open .txt / .md` button, no `Sample` button; window drag-and-drop for `.txt`/`.md` files remains supported.)
- **Always-On Live Inline Diff Editor (`#text-inline-editor`, `contenteditable="true"`):** Exact same live green/red-strikethrough inline diff engine shared with the Prompt editor. Any edit immediately calls `invalidateIllumination()` (returning the folio to plain white) and updates word & prompt token counts.
- **Unsaved Changes Bar (`#text-changes-bar`, `[hidden]` when clean):** `Unsaved changes` + `+N / −M words`.
- **Footer (`.edit-panel-footer`):**
  - Left: `#editor-stats` live word count (`N words`).
  - Right: **`Revert`** (`[hidden]` when clean), **`Save`** / **`Save New`** (`disabled` when clean), **`Clear`**, **`Illuminate`** (closes panel and calls `runSemanticAnalysis()`).

### 3.3 Main Stage & Diagnostic Card (Below the Folio)
- Inside `<main class="stage"><div class="error-column">`:
  1. `<article class="folio" id="folio">` (always first).
  2. `<section class="error-card" id="error-card" hidden>` directly **below** the folio.
- **Plain State (`[data-render-state="plain"]`):**
  - Neutral light gray body (`#f4f4f2`), crisp white folio (`#ffffff`, `1px solid #e2e2df`, no parchment gradients, no SVG borders, no header/colophon dividers), clean system sans typography (`#1f1f1f`), neutral white top bar (except the colored `Illuminate` button), neutral light panels & scrollbars.
- **Illuminated State (`[data-render-state="illuminated"]`):**
  - Calm solid dark backdrop (`background: var(--bg-desk-2)` — zero outer screen marginalia, zero floating motes, zero desk radial glow, zero shimmer animations).
  - Pure-CSS multi-layered parchment texture (center glow, corner aging, foxing specks, 20px horizontal laid lines, 79px vertical chain lines, deckle inset vignette).
  - Theme-matched vertical scrollbars (`scrollbar-width: thin` + `::-webkit-scrollbar*` bound to `--scrollbar-track` / `--scrollbar-thumb` / `--scrollbar-thumb-hover`).

---

## 4. Module Specifications

### 4.1 `js/blend.js` (`window.Illuminate.Blend`)
- **5 Anchor Palettes (`ANCHORS`):**
  - `renaissance`: warm ivory (`#fbf5e7`), dusty rose (`#b55464`), verdigris teal (`#2d6f6e`), sage (`#567a54`), ochre gold (`#c6942e`).
  - `gothic`: aged vellum (`#f0dfbc`), vermilion crimson (`#9e2a2b`), ultramarine lapis (`#1f3c88`), holly green (`#3f5d3a`), leaf gold (`#c99726`).
  - `celtic`: pale calfskin (`#f2ecda`), forest emerald (`#1e5631`), russet ochre (`#9b4d2b`), moss (`#2f6e44`), antique bronze-gold (`#c6972c`).
  - `deco`: champagne alabaster (`#f7f1e3`), peacock jade-teal (`#135e63`), smoked obsidian (`#1c2b36`), burnished brass (`#c99c38`).
  - `minimal`: crisp cotton off-white (`#fafaf7`), architectural slate (`#3f4854`), cool graphite (`#7a7f86`), whisper champagne-brass (`#9f8b67`).
- **5-Way RGB Interpolation:** `normalizeWeights(w)` and `mixHexN(weights, key)`.
- **Typography Stacks (`getTypographyStack`):**
  - `humanist`: `Cormorant Garamond` / `Cinzel Decorative`
  - `blackletter`: `IM Fell English` / `UnifrakturMaguntia`
  - `insular`: `Cormorant Garamond` / `Cinzel Decorative` (`0.09em` tracking)
  - `deco`: `Cormorant Garamond` / `Poiret One` (`0.16em` tracking)
  - `minimal`: `Inter` / `Inter` (with `Cormorant Garamond` drop-cap, `0.14em` tracking)
- **Colophons:** `Finis · Florilegium`, `Explicit · Deo Gratias` / `Explicit · Finis Libri`, `Finis · Scriptum Est`, `Finis · Anno Lucis`, `Finis · Folio`.
- **Colors object** must include `parchment: parchment2` so corner medallion backdrops match the folio tint seamlessly.
- **No `analyzeLocally()` function.**

### 4.2 `js/prompts.js` (`window.Illuminate.Prompts`) & `js/texts.js` (`window.Illuminate.Texts`)
- Both persist to `localStorage` (`illuminate_prompt_versions_v1` / `illuminate_text_versions_v1` + active ID keys).
- `Texts` seeds all 3 entries from `SAMPLES` once (tracked via `illuminate_text_all_samples_seeded_v1`).
- Both expose `getVersions`, `getActiveId`, `setActiveId`, `getActiveVersion`, `createVersion`, `bulkImport`, `renameVersion`, `deleteVersion`.
- `Prompts` additionally exposes:
  - `DEFAULT_TEMPLATE` (with `{{TEXT}}` placeholder — asks Gemini to blend all 5 traditions, design a 12-column asymmetric `grid` or `flow`, break out emphatic `single_letter` / `hero_word` / `hero_phrase` components, and **invent 3–5 original inline SVG `borderDesign.topicIcons`** in `0 0 40 40` with NO preset icon list, NO `artistNote`, NO `rationale`, NO `topicSummary`).
  - `renderPrompt(template, passageText)` — substitutes `{{TEXT}}` (or appends `\n\nTEXT TO DESIGN:\n${cleanText}` if omitted).
  - `computeWordDiff(baseText, draftText)` — fast prefix/suffix-trimmed LCS word/whitespace diff returning `[{ type: 'same' | 'added' | 'removed', text }]` for the always-on inline editors.

### 4.3 `js/interpreter.js` (`window.Illuminate.Interpreter`)
- **Enums:**
  - `VALID_COMPOSITIONS`: `['grid', 'flow']`
  - `VALID_KINDS`: `['segment', 'hero_word', 'hero_phrase', 'single_letter', 'heading', 'subheading', 'divider']`
  - `VALID_LAYOUTS`: `['flowing', 'framed', 'pullquote', 'sidebar', 'band', 'whisper', 'coda', 'tile', 'monolith', 'medallion']`
  - `VALID_SEPARATORS`: `['none', 'line', 'flourish', 'stars', 'breath']`
  - `VALID_INITIALS`: `['none', 'dropcap', 'float_gilded', 'badge', 'rubric']`
  - `VALID_GLYPHS`: `['none', 'leaf', 'star', 'diamond', 'flower', 'knot', 'dagger']`
  - `VALID_HIGHLIGHTS`: `['gilded', 'rubric', 'boxed', 'underline_wave', 'underline_double', 'halo', 'drop_letter', 'bracket', 'spaced_caps', 'italic_accent']`
- **`normalizePlan(rawPlan, rawText)`:**
  - Includes `heading` and `subheading` segments in the verbatim integrity check so elevating a line to a heading never causes a false rejection.
  - If exact match differs slightly (e.g., boundary letter duplication or minor omission), runs **`reconcileVerbatim(rawText, normalized)`**, which walks the exact original source text and slices non-overlapping verbatim spans onto Gemini's layout styling (preserving gaps and trailing tails).
  - Throws an error if segments are missing or verbatim coverage still fails (no local layout fallback).

### 4.4 `js/gemini.js` (`window.Illuminate.Gemini`)
- Default model: **`gemini-3.5-flash-lite`** (auto-migrates deprecated `gemini-2.5-flash` if saved in `localStorage`).
- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={apiKey}` with `responseMimeType: 'application/json'`, `temperature: 0.45`, and `thinkingConfig: { thinkingBudget: 512 }` (auto-retries without `thinkingConfig` if HTTP `400` mentions `thinking`).
- **Automatic single retry** on malformed JSON, empty output, or text-integrity mismatch (`attempt` 1 of 2 → 2 of 2).
- **Rich Educational Diagnostics (`makeDiagnosticError` + `classifyHttpError`):**
  - Categorizes `HTTP 400 API_KEY`, `HTTP 400 INVALID_ARGUMENT`, `401/403`, `404` (model deprecated/not found), `429` (rate limit/quota), `500/502/503/504` (server overload), `Network / CORS / Offline`, `Empty Model Output`, `Non-JSON`, `Truncated JSON (MAX_TOKENS)`, `Malformed JSON`, and `Text-Integrity / Layout Validation Failure`.
  - Attaches `diagnostic`: `{ timestamp, category, lesson, nextStep, model, httpStatus, apiStatus, latencyMs, attempt, usedThinkingConfig, finishReason, inputWords, inputChars, promptChars, usage, segmentCountReturned, rawMessage, responseSnippet }`.
  - **Important:** Inside `analyzeWithGemini`, destructure `const { Interpreter, Blend } = window.Illuminate;` before calling `Blend.normalizeWeights` / `Blend.clamp01`!

### 4.5 `js/ornaments.js` (`window.Illuminate.Ornaments`)
- **Strict Whitelist SVG Sanitizer (`sanitizeSvgMarkup`):** Parses via `DOMParser('image/svg+xml')`, allows ONLY `g`, `path`, `circle`, `ellipse`, `rect`, `polygon`, `polyline`, `line` and safe vector attributes; strips `<script>`, `<image>`, `<foreignObject>`, `<use>`, `<style>`, `on*`, `class`, `url(...)`, `data:`, `http:`, `https:`, `javascript:`.
- **Single Unified `<svg class="folio-frame-svg" viewBox="0 0 W H">` (`createFolioOrnamentsHTML`):**
  - Measures exact `folioEl.getBoundingClientRect()` (`W = round(width - 16)`, `H = round(height - 16)`) synchronized via `ResizeObserver`.
  - All 3 perimeter rails (`RAIL_OUTER: 7`, `RAIL_MID: 14`, `RAIL_INNER: 49`) are single continuous `<rect>` paths with `vector-effect="non-scaling-stroke"` — **zero seams or sub-pixel gaps possible at any zoom**.
  - All 4 sine-wave gold vines connect directly between corner medallion boundaries along `CENTER_SPINE: 31.5`.
  - Renders Gemini's sanitized `borderDesign.topicIcons` (`0 0 40 40` scaled to `24px` along all 4 edges at uniform `104px` spacing and `30px` inside corner medallions).
  - Supports `deco_fan` (stepped diamond/square Art Deco corners) and `minimal_tick` (crosshair architectural corners) alongside circular medallions.
- Also provides `createDropCapBgSVG` (5 styles: `floral`, `heraldic`, `knotwork`, `deco_fan`, `minimal_tick`), `createDividerSVG`, `createMarginGlyphSVG`, and `createSeparatorSVG`.

### 4.6 `js/app.js` — Critical Implementation Details
- **Shared `contenteditable` inline diff editor (`bindInlineDiffEditor`):**
  - `extractDraftFrom(el)` walks text nodes skipping `<del>` elements.
  - `getCaretOffset(el)` and `setCaretOffset(el, offset)` measure and restore exact draft character offsets across `<del contenteditable="false">` spans on every keystroke.
  - Intercepts `Enter` (inserts `\n`), `Backspace` / `Delete` (cleanly skips over `<del>` spans to edit `draft`), and `paste` (inserts plain text only).
- **Folder Import / Export (`importFolderFiles`, `importPromptFolderFiles`, `exportItemsToFolder`):**
  - Import filters `.txt` / `.md`, ignores hidden dotfiles, sorts naturally, strips extensions, and calls `bulkImport()`.
  - Export uses `window.showDirectoryPicker({ mode: 'readwrite' })` in Chrome/Edge (writing sanitized `.md` files per saved version) with automatic individual Blob `.md` download fallback in Safari/Firefox.
- **Watercolor Bloom (`triggerWatercolorBloom(colors)`):**
  - Measures `#illuminate-btn` center via `getBoundingClientRect()`, mounts a temporary fullscreen `.watercolor-wash` with 3 staggered blurred radial-gradient `.watercolor-bloom` layers (`mix-blend-mode: multiply`, `1.15s–1.55s`) using the live blended `primary`, `secondary`, and `goldLight` colors, adds `.watercolor-reveal` to `#folio`, and removes all temporary nodes/classes after `1.75s` (skips under `prefers-reduced-motion: reduce`).

---

## 5. Critical CSS Pitfalls to Avoid

1. **Always add `[hidden] { display: none !important; }`** so `display: flex` elements (`#prompt-name-bar`, `#text-name-bar`, `#prompt-changes-bar`, `#text-changes-bar`, `#error-card`) truly hide when `[hidden]` is set.
2. **Never put `display: flex` on `.illum-sentence`** inside `.grid-cell` — keep `.illum-sentence` as `display: block; align-content: center;` so inline highlighted phrases flow naturally in sentences instead of splitting into flex columns.
3. **Square single-letter medallions:** Give `.illum-sentence.layout-medallion` `aspect-ratio: 1 / 1; max-width: 136px; max-height: 136px; margin: 0 auto;` and `preserveAspectRatio="xMidYMid slice"` on its SVG backing.
4. **Long monolith hero words:** Set `overflow-wrap: anywhere; overflow: hidden; max-width: 100%;` on `.illum-sentence.kind-hero_word` and skip `initialStyle` when `seg.kind === 'hero_word'`.
5. **Clean headings & dividers:** Strip leading `/^#+\s*/` on rendered headings and deduplicate consecutive `divider` / `separatorAfter` ornaments.
6. **Snug boxed punctuation:** Use `padding: 0 0.28em;` (no horizontal `margin`) on `.illum-word.hl-boxed` so trailing commas sit flush.
7. **Edge tab clearance:** Pin `.prompt-reopen-tab` and `.edit-reopen-tab` at `top: 76px` so they never collide with the top toolbar even when a sidebar shifts `.app-shell`.
8. **Zero shimmer:** Do not include any continuous keyframe animations (`goldLeafShimmer`, `sheenSweep`, `gentleSway`, `bloomPulse`, or floating motes); only the one-shot watercolor bloom ripple runs on illumination.

---

## 6. Verification Checklist

- [ ] `grep -rnE "data:image|\.png|\.jpg|\.jpeg|\.webp|\.gif|<img" index.html css js` returns **zero** matches.
- [ ] Opens cleanly via `file://` and HTTP (`python3 -m http.server 8123`) with zero console errors or JS exceptions.
- [ ] Reloading the page starts in **neutral black-and-white `plain` state** with **no automatic Gemini call**, and only the **`Illuminate`** logo button in color.
- [ ] Clicking **`Illuminate`** (or **`Run Prompt`**) calls `gemini-3.5-flash-lite`, triggers the **watercolor bloom ripple** from `#illuminate-btn`, renders the unified single-SVG border (`svg.folio-frame-svg`, `3` `<rect>` rails, zero corner seams) with Gemini-invented topic icons, and updates the centered top-bar status text.
- [ ] Failed Gemini calls keep the page neutral white and display the **Diagnostic Card below the folio** with educational copy, technical metadata, and working **`Retry with Gemini`**.
- [ ] Both **`Prompt »`** and **`« Edit Text`** sidebars start closed, drag-resize smoothly (`localStorage` persisted), support full version CRUD, display **always-on inline red strikethrough + green highlights** while editing (no `Show Diff` button), show live **`~N tokens`** / **`N words`**, and include working **`Import from Folder`** and **`Export to Folder`**.
- [ ] Vertical scrollbars match the active theme in both illuminated and plain modes.
