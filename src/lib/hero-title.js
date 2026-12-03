// 主視覺大標題（方案 C，2026-12-03 Akira 定案）：在 build 時把後台文字轉成 HTML。
// - 全形標點「，！。、？」包成 <span class="hc-pn">（縮小 0.6 倍、變黃色）
// - 第二行的第一個字包成 <span class="hc-zoom">（往下捲時鏡頭穿過這個字）；
//   第二行留空時，改包第一行的第一個字。標點不會被當成「第一個字」。
// - 文字裡的換行變成 <br>
// 測試：npm test（src/lib/hero-title.test.js）
const PUNCT = /[，！。、？]/;

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function lineHtml(text, zoom) {
  let html = '';
  let zoomed = !zoom;
  for (const ch of text.replace(/\r\n?/g, '\n')) {
    if (ch === '\n') html += '<br>';
    else if (PUNCT.test(ch)) html += `<span class="hc-pn">${ch}</span>`;
    else if (!zoomed && !/\s/.test(ch)) { html += `<span class="hc-zoom">${escape(ch)}</span>`; zoomed = true; }
    else html += escape(ch);
  }
  return html;
}

// 回傳每一行的 HTML（空白的第二行不輸出）
export function heroTitleLines(line, emphasis) {
  const l1 = (line ?? '').trim();
  const l2 = (emphasis ?? '').trim();
  return l2 ? [lineHtml(l1, false), lineHtml(l2, true)] : [lineHtml(l1, true)];
}
