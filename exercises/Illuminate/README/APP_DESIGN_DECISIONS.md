# Illuminate — App Design Decisions

*A two-minute guide for graduate design students on why **Illuminate** is built the way it is.*

---

## The Core Idea

Most AI design tools work like a slot machine: you type a prompt and receive a flat image you can’t inspect or learn from. **Illuminate** treats a language model as an **editorial and typographic collaborator** instead. Every layout, color palette, border, and custom topic illustration is built purely in **CSS and inline SVG—zero generated images**.

---

## What Matters Most

- **Honest AI behavior:** There is no fake local fallback. Whenever Gemini hasn’t rendered the page—on load, after an edit, without a key, or on error—everything drops to plain black and white. Only the **`Illuminate`** button stays in color, and nothing runs until you click it.
- **Learning from real failures:** When an API call fails (rate limits, server overload, truncated JSON, deprecated models), a **Diagnostic Card** appears below the text explaining *why* it happened alongside live latency, status codes, and token counts.
- **Prompt and text as equal materials:** The left **`Prompt`** sidebar and right **`Edit Text`** sidebar are symmetrical, resizable studios. Both let you save named versions, import/export folders of `.md` files, track live **token** and **word** counts, and see **green additions** and **red strikethrough deletions** directly inline as you edit.
- **Content-driven typography:** Rather than locked themes, Gemini blends five aesthetics (**Floral Renaissance**, **Gothic Vellum**, **Celtic Insular**, **Art Deco**, and **Modern Minimalism**) into an asymmetric 12-column grid—free to spotlight a single letter, word, or phrase while drawing original topic-based SVG icons for the page border. Your exact words are protected verbatim.
- **Quiet visual focus:** Background clutter, shimmer loops, manual sliders, and AI "artist notes" were stripped away so the typography speaks for itself. The only motion is a brief **watercolor bloom** from the **`Illuminate`** button when a new design arrives.

---

## What We Deliberately Left Out

- **Image generation & raster assets** — keeps focus on typographic and vector code craft while saving tokens.
- **Build tools & servers** — opens directly in any browser with zero setup; API keys stay only in your browser’s `localStorage`.
- **Manual style knobs & mock fallbacks** — nudges you to steer design through the **prompt** and **text**, not sliders.
- **AI self-commentary** — no blend bars, rationales, or notes explaining the layout for you.

---

## Quick Studio Workflow

1. Paste your Gemini API key in **`API Settings`**.
2. Click the colored **`Illuminate`** button to run the default prompt.
3. Open **`Prompt »`** (left) or **`« Edit Text`** (right) to iterate, watch inline diffs and token counts live, test unsaved drafts, and share versions via **Import / Export Folder**.
