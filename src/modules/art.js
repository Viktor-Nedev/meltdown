// Swaps drawn SVG/CSS fallbacks for real artwork when it exists.
// public/assets/manifest.json lists the processed files (tools/art.py install keeps it updated),
// so missing art never triggers 404s. <img class="art" data-art="scene/sky.webp">
const available = new Set();
let base = '/assets/';

/** True when the image is installed (listed in the manifest). */
export const hasArt = (path) => available.has(path);

/** An <img> tag for a dynamically rendered slot, or '' when the art is missing (the caller keeps its fallback). */
export function artImg(path, cls = '', alt = '') {
  return available.has(path) ? `<img class="${cls}" src="${base}${path}" alt="${alt}" decoding="async" draggable="false" />` : '';
}

export async function loadArt(root = '/assets/') {
  base = root;
  try {
    const res = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
    if (res.ok) ((await res.json()).files ?? []).forEach((f) => available.add(f));
  } catch { /* no manifest → keep fallbacks */ }
  const files = [...available];
  // every texture becomes a CSS variable: textures/frost-texture.webp → --art-frost-texture
  files.filter((f) => f.startsWith('textures/')).forEach((f) => {
    const name = f.split('/').pop().replace(/\.\w+$/, '');
    document.documentElement.style.setProperty(`--art-${name}`, `url("${base}${f}")`);
  });
  // a class per installed image, so CSS can react: has-art--sky-day
  files.forEach((f) => document.documentElement.classList.add(`has-art--${f.split('/').pop().replace(/\.\w+$/, '')}`));
  const imgs = [...document.querySelectorAll('img[data-art]')].filter((img) => available.has(img.dataset.art));

  return Promise.all(imgs.map((img) => new Promise((resolve) => {
    const done = () => { img.parentElement.classList.add('has-art'); resolve(); };
    img.decoding = 'async';
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', resolve, { once: true });
    img.src = base + img.dataset.art;
    if (img.complete && img.naturalWidth) done();
  })));
}
