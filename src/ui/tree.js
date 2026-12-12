// The melt tree: every melt-only route from the start word, rows by length, dripping down to the core.
// Your route is amber, the best-score route ice-cyan, words that can still reach the core are bright,
// dead ends are dim (and folded into a "+N dead ends" count when the tree is big).

const NODE_H = 30;
const ROW_H = 78;
const GAP = 14;
const MARGIN = 28;
const charW = 12.5;
const nodeW = (w) => Math.max(44, w.length * charW + 26);

export function renderTree(box, lex, ice) {
  const { start, core } = ice;
  const tree = lex.tree(start);
  const reach = new Set([...tree.keys()].filter((w) => lex.pathsTo(w, core) > 0));
  const best = lex.bestScore(start);
  const bestWords = [start, ...best.route.map((s) => s.word)];
  const route = ice.route;
  const pairs = (list) => new Set(list.slice(1).map((w, k) => `${list[k]}>${w}`));
  const youEdges = pairs(route);
  const bestEdges = pairs(bestWords);
  const youSet = new Set(route);
  const bestSet = new Set(bestWords);

  const big = tree.size > 64;
  const shown = new Set(big ? [...reach, ...route.filter((w) => tree.has(w)), ...bestWords.filter((w) => tree.has(w))] : tree.keys());
  shown.add(start);

  // parents of each shown word (only shown parents)
  const parents = new Map();
  for (const [w, kids] of tree) {
    if (!shown.has(w)) continue;
    for (const c of kids) if (shown.has(c)) (parents.get(c) ?? parents.set(c, []).get(c)).push(w);
  }

  const rows = new Map();
  for (const w of shown) (rows.get(w.length) ?? rows.set(w.length, []).get(w.length)).push(w);
  const lens = [...rows.keys()].sort((a, b) => b - a);
  const hiddenByLen = new Map();
  if (big) for (const w of tree.keys()) if (!shown.has(w)) hiddenByLen.set(w.length, (hiddenByLen.get(w.length) ?? 0) + 1);

  // barycentric ordering, row by row, positions centred on x = 0
  const pos = new Map();
  let maxHalf = 0;
  lens.forEach((len, r) => {
    const row = rows.get(len);
    const bary = (w) => {
      const ps = parents.get(w) ?? [];
      return ps.length ? ps.reduce((a, p) => a + pos.get(p).x, 0) / ps.length : 0;
    };
    row.sort((a, b) => bary(a) - bary(b) || (reach.has(b) - reach.has(a)) || a.localeCompare(b));
    const total = row.reduce((a, w) => a + nodeW(w), 0) + GAP * (row.length - 1);
    let x = -total / 2;
    row.forEach((w) => {
      const wd = nodeW(w);
      pos.set(w, { x: x + wd / 2, y: MARGIN + 18 + r * ROW_H, w: wd });
      x += wd + GAP;
    });
    const extra = hiddenByLen.get(len) ? 120 : 0;
    maxHalf = Math.max(maxHalf, total / 2 + extra);
  });

  const width = Math.ceil(maxHalf * 2 + MARGIN * 2);
  const height = MARGIN * 2 + 18 + (lens.length - 1) * ROW_H + NODE_H;
  const ox = width / 2;

  let edges = '';
  let edgesTop = '';
  for (const [w, kids] of tree) {
    if (!shown.has(w)) continue;
    const a = pos.get(w);
    for (const c of kids) {
      if (!shown.has(c)) continue;
      const b = pos.get(c);
      const key = `${w}>${c}`;
      const cls = youEdges.has(key) ? 'e-you' : bestEdges.has(key) ? 'e-best' : reach.has(c) ? 'e-core' : 'e-dead';
      const x1 = ox + a.x;
      const y1 = a.y + NODE_H / 2;
      const x2 = ox + b.x;
      const y2 = b.y - NODE_H / 2;
      const d = `M${x1} ${y1}C${x1} ${y1 + 34} ${x2} ${y2 - 34} ${x2} ${y2}`;
      const letter = [...w].find((_, i) => w.slice(0, i) + w.slice(i + 1) === c) ?? '';
      const path = `<path class="edge ${cls}" d="${d}"><title>${w.toUpperCase()} − ${letter.toUpperCase()} = ${c.toUpperCase()}</title></path>`;
      if (cls === 'e-you' || cls === 'e-best') edgesTop += path; else edges += path;
    }
  }
  // edges both on your route and the best route get a second, dashed stroke
  for (const key of youEdges) {
    if (!bestEdges.has(key)) continue;
    const [w, c] = key.split('>');
    if (!pos.has(w) || !pos.has(c)) continue;
    const a = pos.get(w);
    const b = pos.get(c);
    const x1 = ox + a.x; const y1 = a.y + NODE_H / 2; const x2 = ox + b.x; const y2 = b.y - NODE_H / 2;
    edgesTop += `<path class="edge e-best e-both" d="M${x1} ${y1}C${x1} ${y1 + 34} ${x2} ${y2 - 34} ${x2} ${y2}"/>`;
  }

  let nodes = '';
  for (const w of shown) {
    const p = pos.get(w);
    const cls = [
      'node',
      w.length === core ? 'n-core' : reach.has(w) ? 'n-reach' : 'n-dead',
      youSet.has(w) ? 'n-you' : '',
      bestSet.has(w) ? 'n-best' : '',
      w === start ? 'n-start' : '',
    ].join(' ');
    nodes += `<g class="${cls}" transform="translate(${ox + p.x} ${p.y})"><rect x="${-p.w / 2}" y="${-NODE_H / 2}" width="${p.w}" height="${NODE_H}" rx="${NODE_H / 2}"/><text y="1">${w.toUpperCase()}</text></g>`;
  }
  let notes = '';
  for (const len of lens) {
    const hidden = hiddenByLen.get(len);
    if (!hidden) continue;
    const row = rows.get(len);
    const last = pos.get(row[row.length - 1]);
    notes += `<text class="tree-note" x="${ox + last.x + last.w / 2 + 12}" y="${last.y + 4}">+${hidden} dead end${hidden > 1 ? 's' : ''}</text>`;
  }
  const rowsLabels = lens.map((len) => `<text class="tree-len" x="10" y="${pos.get(rows.get(len)[0]).y + 4}">${len}</text>`).join('');

  box.innerHTML = `<svg class="tree__svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img"
      aria-label="Melt tree of ${start.toUpperCase()}: ${lex.pathsTo(start, core)} paths reach the core">
      ${rowsLabels}<g class="edges">${edges}</g><g class="edges edges--top">${edgesTop}</g>${nodes}${notes}</svg>`;
  requestAnimationFrame(() => { box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2; });
  return { best, total: lex.pathsTo(start, core), size: tree.size };
}
