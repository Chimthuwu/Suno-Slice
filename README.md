# Suno Slice — Section Studio

<div align="center">

### [▶ Open the live app](https://suno-slice.pages.dev/)

<img src="docs/screenshots/studio.png" alt="Suno Slice section studio" width="900">

</div>

A tiny, browser-only prompt planner for building a song in three focused generations:

1. **Opening / establish** — establish the sonic identity and hook.
2. **Development / evolve** — add movement and contrast while keeping the identity.
3. **Payoff / resolve** — reach the emotional peak and finish intentionally.

## Use it

Open [Suno Slice](https://suno-slice.pages.dev/) or open `index.html` locally in a browser. Fill in the shared song identity, customize the three section briefs, then copy one prompt, copy the complete prompt pack, or export it as a text file.

The song is shown as a disc cut into three slices: drag to spin it, or click a slice or the timeline to edit it. Tags add common sound ideas in one tap. `Ctrl`/`⌘` + `Enter` copies the current prompt. Nothing is saved, so the browser warns you before you leave with edits you haven't copied (all three) or exported.

## Why slices?

A long, broad prompt can leave too many decisions to one generation. This tool encourages a narrower brief for each section while repeating the key sound and continuity anchors. Use Suno's available Extend / continuation / reference-audio features when appropriate to help join sections.

**Important:** this tool does not connect to Suno, change token or credit limits, or guarantee that separately generated audio will have identical vocals or seamless transitions. Listen, iterate, and make the joins deliberately.

## Privacy

All prompt building happens locally in the browser. There is no backend, analytics, account, or upload. Nothing you type is saved.

Motion is on at every load; the **Motion** button switches it off until you reload.

## Deploy

Cloudflare Pages is connected to this GitHub repository. Commits pushed to `main` trigger production deployments automatically.

## Tech

Single-file HTML/CSS/JavaScript. No dependencies, build step, API keys, or server.

Fonts are self-hosted in `fonts/`, so no third-party requests are made: [Geist](https://github.com/vercel/geist-font) and [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), both under the SIL Open Font License (see the license files there).
