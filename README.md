# Suno Slice — Section Studio

A tiny, browser-only prompt planner for building a song in three focused generations:

1. **Opening / establish** — establish the sonic identity and hook.
2. **Development / evolve** — add movement and contrast while keeping the identity.
3. **Payoff / resolve** — reach the emotional peak and finish intentionally.

## Use it

Open the live app (once Pages is enabled) or open `index.html` locally in a browser. Fill in the shared song identity, customize the three section briefs, then copy one prompt, copy the complete prompt pack, or export it as a text file.

## Why slices?

A long, broad prompt can leave too many decisions to one generation. This tool encourages a narrower brief for each section while repeating the key sound and continuity anchors. Use Suno's available Extend / continuation / reference-audio features when appropriate to help join sections.

**Important:** this tool does not connect to Suno, change token or credit limits, or guarantee that separately generated audio will have identical vocals or seamless transitions. Listen, iterate, and make the joins deliberately.

## Privacy

All prompt building happens locally in the browser. There is no backend, analytics, account, or upload.

## Deploy

The repository includes a GitHub Actions workflow for GitHub Pages. In **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**. The workflow then publishes the static site on pushes to `main`.

## Tech

Single-file HTML/CSS/JavaScript. No dependencies, build step, API keys, or server.
