# Image prompts — Meltdown (the glacier cave)

Generate each image below with any image tool (Gemini, ChatGPT, Midjourney, Ideogram, Flux…),
save it as `art-raw/<file name>` (or just send it to the agent and say which one it is), then run
`python3 tools/art.py install art.json`. Until an image exists the site shows its drawn fallback.

> **Start with `ice-cliffs.png`** — it sets the style. For every other image upload it as a
> style reference ("match the exact art style of this image, do not copy its content";
> Midjourney: `--sref <its URL>`), so the whole set looks like one illustrator made it.

> Background rule: cutouts and layers are generated on **solid purple `#8000FF`**. If a subject itself contains that colour, switch its `key` in `art.json` and regenerate.

| # | File (`art-raw/`) | Ratio | Background | Used in |
|---|---|---|---|---|
| 01 | `ice-cliffs.png` | 16:9 | purple #8000FF above the subject | background, middle layer (behind the board) |
| 02 | `sky.png` | 16:9 | full scene, no key | background, sky (warms up with the heat in code) |
| 03 | `glacier-far.png` | 16:9 | purple #8000FF above the subject | background, far layer |
| 04 | `snow-ground.png` | 16:9 | purple #8000FF above the subject | background, front layer |
| 05 | `ceiling-icicles.png` | 21:9 | purple #8000FF | top of the screen, hanging over the logo and the game bar |
| 06 | `mascot-mel.png` | 2:3 | purple #8000FF | title screen guide character (bottom right) |
| 07 | `frost-texture.png` | 1:1 | seamless, no key | faint frost on the game board panel (CSS var --art-frost-texture) |

### 01 · ice-cliffs.png  ← style master, generate first
```
A row of tall faceted glacier ice cliffs and seracs in the middle distance, blocky crystalline columns of different heights with flat snowy tops, glacier blue #1F4479 shadow faces and bright ice blue #8FDCFF lit faces, thin pale frost #D9F3FF highlights along the edges, a few darker crevasses between the blocks. Stylized faceted low-poly 2D vector illustration for a cozy puzzle game, crisp geometric planes with soft gradients inside each facet, cool blue-hour light from the upper left with a faint warm amber glow low on the horizon, limited palette of deep night navy #0C1A38, glacier blue #1F4479, ice blue #8FDCFF, pale frost #D9F3FF, snow white #F3FAFF, aurora mint #5CF5C0 and a small touch of warm amber #FFB547, clean edges, no outlines, subtle sparkle on ice edges, calm and magical mood, cohesive illustrated game world. The subject spans the full width of the image, continues past the left and right edges, occupies the lower 45% of the frame and its bottom edge is completely filled to the bottom of the image. Everything above the subject's top silhouette is a perfectly flat, solid, uniform pure purple background (#8000FF), no gradient, no vignette, no texture, no glow or light bleeding into the background, no cast shadow on the background, no reflections of the background colour on the subject. No sky, no clouds, no sun. Aspect ratio 16:9, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

### 02 · sky.png
```
A wide night sky at blue hour seen from inside a glacier cave mouth: smooth vertical gradient from deep navy #060C1D at the top through #0D2550 to soft glacier blue #2B5B92 at the horizon, two or three soft flowing aurora ribbons in mint #5CF5C0 and soft violet #A08FFF across the upper half, a sprinkle of small stars. Only sky: no mountains, no ground, no moon, no clouds. Stylized faceted low-poly 2D vector illustration for a cozy puzzle game, crisp geometric planes with soft gradients inside each facet, cool blue-hour light from the upper left with a faint warm amber glow low on the horizon, limited palette of deep night navy #0C1A38, glacier blue #1F4479, ice blue #8FDCFF, pale frost #D9F3FF, snow white #F3FAFF, aurora mint #5CF5C0 and a small touch of warm amber #FFB547, clean edges, no outlines, subtle sparkle on ice edges, calm and magical mood, cohesive illustrated game world. Full-bleed scene that fills the entire frame, nothing important near the edges. Aspect ratio 16:9, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

### 03 · glacier-far.png
```
A distant range of sharp faceted snowy mountains seen far away, a long jagged silhouette of peaks with snow caps, hazy muted blue #7EA8D6 lit slopes and #4F78AD shadow slopes, lighter atmospheric haze near the base, very little detail. Stylized faceted low-poly 2D vector illustration for a cozy puzzle game, crisp geometric planes with soft gradients inside each facet, cool blue-hour light from the upper left with a faint warm amber glow low on the horizon, limited palette of deep night navy #0C1A38, glacier blue #1F4479, ice blue #8FDCFF, pale frost #D9F3FF, snow white #F3FAFF, aurora mint #5CF5C0 and a small touch of warm amber #FFB547, clean edges, no outlines, subtle sparkle on ice edges, calm and magical mood, cohesive illustrated game world. The subject spans the full width of the image, continues past the left and right edges, occupies the lower 55% of the frame and its bottom edge is completely filled to the bottom of the image. Everything above the subject's top silhouette is a perfectly flat, solid, uniform pure purple background (#8000FF), no gradient, no vignette, no texture, no glow or light bleeding into the background, no cast shadow on the background, no reflections of the background colour on the subject. No sky, no clouds, no sun. Aspect ratio 16:9, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

### 04 · snow-ground.png
```
Soft rolling snow drifts in the near foreground, smooth rounded mounds of snow white #F3FAFF with pale blue #BCD9F0 shadows in the hollows and a slightly darker blue #6C93BE at the very bottom, tiny sparkles on the crests, a couple of small faceted ice rocks half buried in the snow. Stylized faceted low-poly 2D vector illustration for a cozy puzzle game, crisp geometric planes with soft gradients inside each facet, cool blue-hour light from the upper left with a faint warm amber glow low on the horizon, limited palette of deep night navy #0C1A38, glacier blue #1F4479, ice blue #8FDCFF, pale frost #D9F3FF, snow white #F3FAFF, aurora mint #5CF5C0 and a small touch of warm amber #FFB547, clean edges, no outlines, subtle sparkle on ice edges, calm and magical mood, cohesive illustrated game world. The subject spans the full width of the image, continues past the left and right edges, occupies the lower 28% of the frame and its bottom edge is completely filled to the bottom of the image. Everything above the subject's top silhouette is a perfectly flat, solid, uniform pure purple background (#8000FF), no gradient, no vignette, no texture, no glow or light bleeding into the background, no cast shadow on the background, no reflections of the background colour on the subject. No sky, no clouds, no sun. Aspect ratio 16:9, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

### 05 · ceiling-icicles.png
```
A long horizontal strip of frozen cave ceiling seen from below: a dark navy #0C1A38 rock band with a slightly wavy lower edge running across the whole width, and dozens of hanging icicles of very different lengths along it, translucent ice blue #8FDCFF icicles with pale frost #D9F3FF highlights and thin white glints, the strip occupies only the top 40% of the image as one wide band. Stylized faceted low-poly 2D vector illustration for a cozy puzzle game, crisp geometric planes with soft gradients inside each facet, cool blue-hour light from the upper left with a faint warm amber glow low on the horizon, limited palette of deep night navy #0C1A38, glacier blue #1F4479, ice blue #8FDCFF, pale frost #D9F3FF, snow white #F3FAFF, aurora mint #5CF5C0 and a small touch of warm amber #FFB547, clean edges, no outlines, subtle sparkle on ice edges, calm and magical mood, cohesive illustrated game world. Isolated single subject centered on a perfectly flat, solid, uniform pure purple background (#8000FF), no gradient, no vignette, no texture, no glow or light bleeding into the background, no cast shadow on the background, no reflections of the background colour on the subject, at least 10% empty margin on all sides, the subject does not touch the edges, nothing else in the frame. Aspect ratio 21:9, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

### 06 · mascot-mel.png
```
Mel, a friendly round snowman made of three stacked snowballs, waving with one twig arm, small black coal eyes and buttons, an orange carrot nose, a red-orange #FF5B3D knitted scarf with fluttering ends, a small navy #1F4479 top hat with an amber #FFB547 band, a single tiny drop of melt water on the cheek, full body, slight three-quarter view, standing on a tiny patch of snow. Stylized faceted low-poly 2D vector illustration for a cozy puzzle game, crisp geometric planes with soft gradients inside each facet, cool blue-hour light from the upper left with a faint warm amber glow low on the horizon, limited palette of deep night navy #0C1A38, glacier blue #1F4479, ice blue #8FDCFF, pale frost #D9F3FF, snow white #F3FAFF, aurora mint #5CF5C0 and a small touch of warm amber #FFB547, clean edges, no outlines, subtle sparkle on ice edges, calm and magical mood, cohesive illustrated game world. Isolated single subject centered on a perfectly flat, solid, uniform pure purple background (#8000FF), no gradient, no vignette, no texture, no glow or light bleeding into the background, no cast shadow on the background, no reflections of the background colour on the subject, at least 10% empty margin on all sides, the subject does not touch the edges, nothing else in the frame. Aspect ratio 2:3, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

### 07 · frost-texture.png
```
Seamless tileable texture of delicate frost crystals and fern-like ice patterns on dark glass, pale frost #D9F3FF crystals on a deep navy #0C1A38 base, evenly spread with no focal point, subtle and low contrast. Seamless tileable texture, top-down, flat even lighting, no perspective, no objects. Aspect ratio 1:1, very high resolution. No text, no letters, no numbers, no logos, no watermark, no signature, no frame, no border, no photorealism, no people, no animals, no duplicate objects.
```

## Tips

- Generate 2–4 variants and keep the one closest to the style master.
- Midjourney: add `--ar <ratio> --style raw`; reuse `--sref` and `--seed` for consistency.
- Never let the tool write text in the image — text is HTML.
- Fire, smoke and glass are hard to cut out; they are animated in code instead.
