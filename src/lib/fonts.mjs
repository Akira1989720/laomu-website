// 後台可選的字體（2026-12-03 Akira 確認：12 個全部開放）。
// 全部來自 Google Fonts，透過 @fontsource 套件放在網站自己的主機上（不向 Google 載入）。
// 代號要和 .pages.yml 的字體選單一致。
export const FONT_OPTIONS = {
  S1: { label: '思源宋體・細', family: 'Noto Serif TC', pkg: 'noto-serif-tc', weight: 300, fallback: 'serif' },
  S2: { label: '思源宋體・標準', family: 'Noto Serif TC', pkg: 'noto-serif-tc', weight: 600, fallback: 'serif' },
  S3: { label: '思源宋體・特粗', family: 'Noto Serif TC', pkg: 'noto-serif-tc', weight: 900, fallback: 'serif' },
  S4: { label: '仙人掌明體', family: 'Cactus Classical Serif', pkg: 'cactus-classical-serif', weight: 400, fallback: 'serif' },
  H1: { label: '思源黑體・細', family: 'Noto Sans TC', pkg: 'noto-sans-tc', weight: 300, fallback: 'sans-serif' },
  H2: { label: '思源黑體・粗', family: 'Noto Sans TC', pkg: 'noto-sans-tc', weight: 700, fallback: 'sans-serif' },
  H3: { label: '思源黑體・特粗', family: 'Noto Sans TC', pkg: 'noto-sans-tc', weight: 900, fallback: 'sans-serif' },
  H4: { label: '昭源黑體', family: 'Chiron Hei HK', pkg: 'chiron-hei-hk', weight: 600, fallback: 'sans-serif' },
  H5: { label: '昭源圓體', family: 'Chiron GoRound TC', pkg: 'chiron-goround-tc', weight: 500, fallback: 'sans-serif' },
  K1: { label: '霞鶩文楷', family: 'LXGW WenKai TC', pkg: 'lxgw-wenkai-tc', weight: 700, fallback: 'serif' },
  K2: { label: '芫荽', family: 'Iansui', pkg: 'iansui', weight: 400, fallback: 'serif' },
  K3: { label: 'jf 粉圓', family: 'Huninn', pkg: 'huninn', weight: 400, fallback: 'sans-serif' },
};

// 從後台內容中找出「有被選用」的字體，以及每個字體實際要顯示的文字
// 回傳 Map：字體代號 → 用到的所有字（例如 'S2' → '荖慕，開場！'）
export function collectFontUsage(...roots) {
  const usage = new Map();
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === 'object') {
      const code = node.style && node.style.font;
      if (typeof code === 'string' && FONT_OPTIONS[code] && typeof node.text === 'string') {
        usage.set(code, (usage.get(code) ?? '') + node.text);
      }
      Object.values(node).forEach(walk);
    }
  };
  roots.forEach(walk);
  return usage;
}

// 有被選用的字體代號（排序後）
export const collectFontCodes = (...roots) => [...collectFontUsage(...roots).keys()].sort();

// 套用字體時要加在文字上的 CSS
export function fontCss(code) {
  const f = FONT_OPTIONS[code];
  return f ? `font-family:'${f.family}',${f.fallback};font-weight:${f.weight}` : '';
}
