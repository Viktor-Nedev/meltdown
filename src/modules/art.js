// Swaps drawn SVG/CSS fallbacks for real artwork when it exists.
// public/assets/manifest.json lists the processed files (remove_bg.py --manifest keeps it updated),
// so missing art never triggers 404s. <img class="art" data-art="scene/sky.webp">
export async function loadArt(base = '/assets/') {
  let files = [];
  try {
    const res = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
    if (res.ok) files = (await res.json()).files ?? [];
  } catch { /* no manifest → keep fallbacks */ }
  const available = new Set(files);
  // every texture becomes a CSS variable: textures/paper-texture.webp → --art-paper-texture
  files.filter((f) => f.startsWith('textures/')).forEach((f) => {
    const name = f.split('/').pop().replace(/\.\w+$/, '');
    document.documentElement.style.setProperty(`--art-${name}`, `url("${base}${f}")`);
  });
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
