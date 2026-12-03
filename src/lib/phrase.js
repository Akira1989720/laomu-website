// 案名斷詞（視覺優化項目 3，2026-12-03 Akira 定案，方案 C）
// 把案名切成「不可拆開的詞組」，元件 Phrase.astro 會在詞組之間插入 <wbr>（這裡可以換行），
// 再由 CSS（word-break:keep-all）讓瀏覽器只在 <wbr> 和空白處換行。
// 斷詞用 Node 內建的 Intl.Segmenter（ICU 詞典），不需要安裝套件。
// 測試：npm test（src/lib/phrase.test.js）
const OPEN = /^[【「『（(《〈]+$/;          // 開括號：黏到下一個詞
const CLOSE = /^[】」』）)》〉，、。：；！？]+$/; // 閉括號與標點：黏到前一個詞
const ONE = /^[㐀-鿿]$/;                 // 單一個中文字：黏到前一個詞（在開頭時黏到下一個詞）
const NUM = /^[0-9０-９]+$/;               // 數字：黏到下一個詞（例如「114年度」）
const seg = new Intl.Segmenter('zh-Hant', { granularity: 'word' });

// 防呆：如果這台電腦的 Node 沒有完整的中文詞典（整句變一段，或一字一段），
// 就退回「每個字之間都可換行」的原本行為，並在 build 時印出警告，但不讓 build 失敗。
const probe = [...seg.segment('傳統藝術推廣活動')].map((x) => x.segment);
export const segmenterOk = probe.length > 1 && probe.length < 8;
if (!segmenterOk) {
  console.warn('[案名斷詞] 這個 Node 沒有完整的中文詞典，案名改為每個字之間都可換行（網站仍可正常產生）。');
}

export function phrase(t) {
  if (!t) return [];
  if (!segmenterOk) return [...t];
  // 引號裡 10 字以內的名稱（通常是活動名稱）整組不拆
  const parts = t.split(/(「[^「」]{1,10}」|『[^『』]{1,10}』)/).filter(Boolean);
  const tokens = [];
  for (const p of parts) {
    if (/^[「『]/.test(p) && /[」』]$/.test(p)) tokens.push({ s: p, keep: true });
    else for (const x of seg.segment(p)) tokens.push({ s: x.segment });
  }
  const out = [];
  let carry = '';
  for (const { s, keep } of tokens) {
    if (!keep && (OPEN.test(s) || NUM.test(s) || (ONE.test(s) && !out.length))) { carry += s; continue; }
    if (!keep && !carry && out.length && (CLOSE.test(s) || (ONE.test(s) && !/\s$/.test(out[out.length - 1])))) { out[out.length - 1] += s; continue; }
    out.push(carry + s);
    carry = '';
  }
  if (carry) { if (out.length) out[out.length - 1] += carry; else out.push(carry); }
  return out;
}
