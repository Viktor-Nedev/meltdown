# Artwork

Processed images live here, grouped as `scene/`, `props/` and `textures/`. The game is complete without
them (it draws its own SVG glacier scene); each image is an optional upgrade.

- Only files listed in `manifest.json` are loaded, so missing art never causes 404s.
  `npm run art:install` (tools/art.py) keeps it updated.
- An `<img class="art" data-art="scene/sky.webp">` replaces its drawn fallback as soon as the file is
  in the manifest.
- Textures in `textures/` become CSS variables: `textures/frost-texture.webp` → `var(--art-frost-texture)`.
- Prompts: `docs/image-prompts.md` (generated from `art.json` with `npm run art:prompts`).
