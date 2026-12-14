// Spoiler-free share text — a little weather report:
//   MELTDOWN #14 🌡️40°
//   🧊 6→1 💧48 ✅🏆
//   🧊🧊 7→2 💧72 ❄️
//   🧊🧊🧊 9→7 💧61 🔥
const URL = 'https://meltdown-ecru.vercel.app';

export function shareText(dayNo, icicles, { url = location?.origin ?? URL } = {}) {
  const peak = Math.max(0, ...icicles.filter(Boolean).map((ice) => ice.peakHeat));
  const lines = [`MELTDOWN #${dayNo} 🌡️${peak}°`];
  icicles.forEach((ice, i) => {
    const size = '🧊'.repeat(i + 1);
    if (!ice || (ice.status === 'playing' && ice.melts === 0)) {
      lines.push(`${size} —`);
      return;
    }
    const flags = [
      ice.won ? '✅' : '',
      ice.score >= ice.max ? '🏆' : '',
      ice.frozeUsed ? '❄️' : '',
      ice.status === 'melted' ? '🔥' : '',
      ice.status === 'playing' ? '⏳' : '',
    ].join('');
    lines.push(`${size} ${ice.start.length}→${ice.word.length} 💧${ice.score}${flags ? ` ${flags}` : ''}`);
  });
  lines.push(url.replace(/^https?:\/\//, ''));
  return lines.join('\n');
}

/** Native share sheet on phones, clipboard elsewhere. Resolves to 'shared' | 'copied' | 'failed'. */
export async function share(text) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { /* fall through */ }
  const ta = Object.assign(document.createElement('textarea'), { value: text });
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand?.('copy');
  ta.remove();
  return ok ? 'copied' : 'failed';
}
