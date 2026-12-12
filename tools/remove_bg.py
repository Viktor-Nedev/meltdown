#!/usr/bin/env python3
"""
Chroma-key background remover for generated website art.

Images are generated on a flat, solid backdrop (purple #8000FF by default, green #00FF00
when the subject is purple). This script turns that backdrop into transparency with a soft
edge, removes the colored fringe ("spill"), trims empty space, resizes, and writes
PNG (+ optional WebP). It can also register the files in the site's assets manifest.

Usage:
  python3 tools/remove_bg.py art-raw/*.png --out public/assets/props --key auto --webp
  python3 tools/remove_bg.py art-raw/sky.png --out public/assets/scene --no-key --webp --max 2560
  python3 tools/remove_bg.py raw/*.png --out public/assets/props --webp --manifest public/assets/manifest.json

Requirements: pip install pillow numpy
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

KNOWN_KEYS = {"purple": (128, 0, 255), "green": (0, 255, 0), "blue": (0, 0, 255), "magenta": (255, 0, 255)}


def parse_color(value):
    if value in KNOWN_KEYS:
        return np.array(KNOWN_KEYS[value], dtype=np.float32)
    v = value.lstrip("#")
    if len(v) != 6:
        raise argparse.ArgumentTypeError(f"bad color: {value}")
    return np.array([int(v[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def detect_key(rgb):
    """Backdrop colour as the generator actually drew it. Looks at the four corners and the
    top edge, keeps the samples closest to a known key colour (scene layers have the object in the
    bottom corners), and returns their median."""
    h, w, _ = rgb.shape
    s = max(4, min(12, h // 20, w // 20))
    patches = [rgb[:s, :s], rgb[:s, -s:], rgb[-s:, :s], rgb[-s:, -s:], rgb[:s, w // 2 - s:w // 2 + s]]
    meds = [np.median(p.reshape(-1, 3), axis=0) for p in patches]
    keys = np.array(list(KNOWN_KEYS.values()), dtype=np.float32)
    scores = [np.min(np.linalg.norm(keys - m, axis=1)) for m in meds]
    best = min(scores)
    chosen = [m for m, sc in zip(meds, scores) if sc <= best + 40]
    return np.median(np.array(chosen), axis=0)


def rgb_to_hsv(rgb):
    r, g, b = (rgb[..., i] / 255.0 for i in range(3))
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0)
    return h, s, mx


def chroma_alpha(rgb, key, tolerance, softness, hue_tol, hue_soft):
    """Alpha (0 = background) from two tests; a pixel is background if EITHER says so:
    - RGB distance to the key colour (catches the flat backdrop),
    - same hue as the key while saturated and not too dark (catches shaded / lighter backdrop)."""
    dist = np.sqrt(((rgb - key) ** 2).sum(axis=-1))
    a_rgb = np.clip((dist - tolerance) / max(softness, 1e-3), 0, 1)

    h, s, v = rgb_to_hsv(rgb)
    kh, ks, kv = rgb_to_hsv(key.reshape(1, 1, 3))
    dh = np.abs(h - kh[0, 0])
    dh = np.minimum(dh, 360 - dh)
    a_hue = np.clip((dh - hue_tol) / max(hue_soft, 1e-3), 0, 1)
    a_hue = np.maximum(a_hue, np.clip((0.55 - s) / 0.2, 0, 1))   # unsaturated → keep
    a_hue = np.maximum(a_hue, np.clip((0.25 - v) / 0.1, 0, 1))   # very dark → keep (outlines)
    return np.minimum(a_rgb, a_hue)


def despill(rgb, alpha, key, edge_px):
    """Remove the key colour that bleeds into edges.
    1) un-mix semi-transparent pixels: C = (P - (1 - a) K) / a
    2) on a thin band along the edge, subtract the part of each pixel's colour that points
       in the key's hue direction (works for any key: purple, green, blue...)."""
    a = alpha[..., None]
    out = rgb.copy()
    semi = (alpha > 0.02) & (alpha < 0.98)
    out[semi] = np.clip((rgb[semi] - (1 - a[semi]) * key) / np.maximum(a[semi], 0.05), 0, 255)

    a_img = Image.fromarray((alpha * 255).astype(np.uint8))
    eroded = np.asarray(a_img.filter(ImageFilter.MinFilter(edge_px * 2 + 1)), dtype=np.float32) / 255
    band = (alpha > 0) & (eroded < 0.99)

    k = key - key.mean()
    k_hat = k / (np.linalg.norm(k) + 1e-6)
    centered = out - out.mean(axis=-1, keepdims=True)
    spill = np.clip((centered * k_hat).sum(axis=-1), 0, None)
    out[band] = np.clip(out[band] - spill[band, None] * k_hat, 0, 255)
    return out


def trim(img, pad):
    bbox = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if not bbox:
        return img
    l, t, r, b = bbox
    return img.crop((max(0, l - pad), max(0, t - pad), min(img.width, r + pad), min(img.height, b + pad)))


def cut(src, key="auto", no_key=False, no_trim=False, max_px=1600, tolerance=40, softness=60,
        hue_tol=18, hue_soft=16, feather=0.6, edge=2, pad=4):
    """Key out the backdrop of a PIL image. Returns (RGBA image, key colour or None).
    Reused by art.py."""
    src = src.convert("RGBA")
    used_key = None
    if no_key:
        out = src
    else:
        rgb = np.asarray(src, dtype=np.float32)[..., :3]
        used_key = detect_key(rgb) if key == "auto" else parse_color(key)
        alpha = chroma_alpha(rgb, used_key, tolerance, softness, hue_tol, hue_soft)
        # tiny blur on alpha only = anti-aliased edge without halo
        a_img = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(feather))
        alpha = np.asarray(a_img, dtype=np.float32) / 255
        alpha[alpha < 0.03] = 0
        clean = despill(rgb, alpha, used_key, edge)
        out = Image.fromarray(np.dstack([clean, alpha * 255]).astype(np.uint8), "RGBA")
        if not no_trim:
            out = trim(out, pad)
    if max_px and max(out.size) > max_px:
        out.thumbnail((max_px, max_px), Image.LANCZOS)
    return out, used_key


def save_outputs(img, dest_dir, stem, webp=True, quality=86):
    dest_dir = Path(dest_dir)
    dest_dir.mkdir(parents=True, exist_ok=True)
    written = [dest_dir / f"{stem}.png"]
    img.save(written[0], optimize=True)
    if webp:
        written.append(dest_dir / f"{stem}.webp")
        img.save(written[1], "WEBP", quality=quality, method=6)
    return written


def process(path, args):
    out, key = cut(Image.open(path), key=args.key, no_key=args.no_key, no_trim=args.no_trim, max_px=args.max,
                   tolerance=args.tolerance, softness=args.softness, hue_tol=args.hue_tol, hue_soft=args.hue_soft,
                   feather=args.feather, edge=args.edge, pad=args.pad)
    if key is not None:
        print(f"  key {'#%02X%02X%02X' % tuple(int(x) for x in key)}", end="")
    written = save_outputs(out, args.out, Path(path).stem, webp=args.webp, quality=args.quality)
    print(f"  → {', '.join(str(w) for w in written)}  {out.size[0]}×{out.size[1]}")
    return written


def update_manifest(manifest_path, files):
    manifest_path = Path(manifest_path)
    base = manifest_path.parent.resolve()
    data = {"files": []}
    if manifest_path.exists():
        data = json.loads(manifest_path.read_text(encoding="utf-8") or '{"files": []}')
    known = set(data.get("files", []))
    for f in files:
        try:
            rel = Path(f).resolve().relative_to(base).as_posix()
        except ValueError:
            continue
        known.add(rel)
    data["files"] = sorted(known)
    manifest_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"manifest: {manifest_path} ({len(data['files'])} files)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("inputs", nargs="+")
    ap.add_argument("--out", required=True, help="output folder")
    ap.add_argument("--key", default="auto", help="auto | purple | green | blue | magenta | #RRGGBB (default auto)")
    ap.add_argument("--no-key", action="store_true", help="no background removal (full scene layers, textures)")
    ap.add_argument("--tolerance", type=float, default=40, help="RGB distance treated as fully background (default 40)")
    ap.add_argument("--softness", type=float, default=60, help="width of the soft RGB edge ramp (default 60)")
    ap.add_argument("--hue-tol", type=float, default=18, help="hue difference (deg) treated as background (default 18)")
    ap.add_argument("--hue-soft", type=float, default=16, help="hue ramp width in degrees (default 16)")
    ap.add_argument("--feather", type=float, default=0.6, help="alpha blur radius in px (default 0.6)")
    ap.add_argument("--edge", type=int, default=2, help="despill band width in px (default 2)")
    ap.add_argument("--pad", type=int, default=4, help="padding kept around the trimmed object")
    ap.add_argument("--no-trim", action="store_true", help="keep the original canvas (needed for scene layers that must stay aligned)")
    ap.add_argument("--max", type=int, default=1600, help="max long edge in px (0 = keep)")
    ap.add_argument("--webp", action="store_true", help="also write .webp")
    ap.add_argument("--quality", type=int, default=86, help="webp quality")
    ap.add_argument("--manifest", help="path to public/assets/manifest.json to register the outputs")
    args = ap.parse_args()

    all_written = []
    for p in args.inputs:
        print(p, end="")
        try:
            all_written += process(p, args)
        except Exception as e:  # keep going on batch jobs
            print(f"  ✗ {e}", file=sys.stderr)
    if args.manifest:
        update_manifest(args.manifest, [w for w in all_written if args.webp is False or w.suffix == ".webp"])


if __name__ == "__main__":
    main()
