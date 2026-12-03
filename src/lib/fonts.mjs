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

// 網站預設字型（2026-12-03 Akira 定案：視覺優化項目 1，方案 ①）。
// 每一頁都會載入；CSS 透過 --font-title、--font-body 兩個變數使用（src/styles/global.css 第 1 行）。
// alias：預設字型用網站自己的名稱登記（Laomu Title／Laomu Body），和後台字體分開，
//        後台選了同一款字的其他粗細（例如 H4 昭源黑體 600）也不會影響預設字型。
//        後台選的字體和預設字型是同一個檔案時（例如 S2），兩邊共用同一個檔案，不會重複下載。
// cssWeight：CSS 裡哪些粗細用這個檔案（700 也負責寫 600 的粗字，避免瀏覽器自己硬加粗）。
// preload：最先會看到的字型，在頁面一開始就先下載（'home'＝只在首頁）。
// chars：'heroTitle'＝只放主視覺大標題用到的字（其他預設字型放全站所有的字）。
export const DEFAULT_FONTS = [
  { label: '標題：思源宋體 600', alias: 'Laomu Title', pkg: 'noto-serif-tc', weight: 600, cssWeight: '600', preload: true },
  { label: '內文：昭源黑體 400', alias: 'Laomu Body', pkg: 'chiron-hei-hk', weight: 400, cssWeight: '400', preload: true },
  { label: '粗字與實績數字：昭源黑體 700', alias: 'Laomu Body', pkg: 'chiron-hei-hk', weight: 700, cssWeight: '600 700', preload: false },
  // 主視覺改版（方案 C，2026-12-03 Akira 定案）：大標題用 S3 思源宋體・特粗，字裡填入主視覺照片。
  { label: '主視覺大標題：思源宋體 900', alias: 'Laomu Hero', pkg: 'noto-serif-tc', weight: 900, cssWeight: '900', preload: 'home', chars: 'heroTitle' },
];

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
