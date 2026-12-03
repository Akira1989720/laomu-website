// 網站產生完成後，把需要的字型精簡好放上網站（/fonts/），並產生 fonts.css。
//
// 1. 網站預設字型（src/lib/fonts.mjs 的 DEFAULT_FONTS）每一頁都會用到。
// 2. 後台選用的字體（文字樣式的「字體」）只在有被選用時才放入。
// 3. 精簡：只保留網站實際用到的字。字是從「產生好的所有網頁」裡收集的，
//    所以案例內容、按鈕、固定文字都包含在內；新增案例用到新的字，下次產生網站時會自動加入。
//    精簡工具是 subset-font（npm 套件，以 HarfBuzz 為基礎）。
// 4. 字型來源是 @fontsource 套件裡的字型檔。全形標點、箭頭等少數字不在主要檔案裡，
//    所以每種字重會產生「一個主要檔＋幾個很小的補充檔」，瀏覽器只會下載畫面上需要的那幾個。
// 5. 檔名含內容指紋（例如 noto-serif-tc-600-1a2b3c4d.woff2）：字變了檔名就變，訪客不會拿到舊的字型檔。
import { readFile, writeFile, mkdir, copyFile, rm, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import path from 'node:path';
import subsetFont from 'subset-font';
import fontverter from 'fontverter';
import * as hb from 'harfbuzzjs';
import { FONT_OPTIONS, DEFAULT_FONTS, collectFontUsage } from './fonts.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const DATA_FILES = ['src/data/home.json', 'src/data/works-page.json', 'src/data/site.json'];

// 解析 unicode-range（例如 "U+4e00-4e3f, U+3001"）→ [[起, 迄], ...]
function parseRanges(text) {
  return text.split(',').map((part) => {
    const [a, b] = part.trim().replace(/^U\+/i, '').split('-');
    if (a.includes('?')) return [parseInt(a.replace(/\?/g, '0'), 16), parseInt(a.replace(/\?/g, 'f'), 16)];
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
}

// 字碼清單 → unicode-range 寫法（連續的字合併成一段）
function toUnicodeRange(codes) {
  const sorted = [...codes].sort((a, b) => a - b);
  const parts = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    const hex = (n) => n.toString(16).toUpperCase();
    parts.push(i === j ? `U+${hex(sorted[i])}` : `U+${hex(sorted[i])}-${hex(sorted[j])}`);
    i = j;
  }
  return parts.join(',');
}

const decodeEntities = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

async function listFiles(dir, ext) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await listFiles(p, ext));
    else if (entry.name.endsWith(ext)) out.push(p);
  }
  return out;
}

// 收集「產生好的網頁」裡會顯示的所有字
async function collectSiteChars(distDir) {
  const chars = new Set();
  const add = (text) => { for (const ch of text) chars.add(ch.codePointAt(0)); };
  for (let c = 0x20; c <= 0x7e; c++) chars.add(c); // 英文、數字、半形符號一律保留（程式動態產生的數字也用得到）
  for (const file of await listFiles(distDir, '.html')) {
    const html = await readFile(file, 'utf8');
    // 程式裡的非英文字（例如動畫或按鈕切換時才出現的中文）也保留
    for (const [, code] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)) add(code.replace(/[\x00-\x7f]/g, ''));
    for (const [, css] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) for (const [, t] of css.matchAll(/content:\s*"([^"]*)"/g)) add(t);
    const text = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
    add(decodeEntities(text).replace(/\s+/g, ''));
  }
  for (const file of await listFiles(distDir, '.css')) {
    if (file.includes(`${path.sep}fonts${path.sep}`)) continue;
    for (const [, t] of (await readFile(file, 'utf8')).matchAll(/content:\s*"([^"]*)"/g)) add(t);
  }
  for (const file of await listFiles(distDir, '.js')) add((await readFile(file, 'utf8')).replace(/[\x00-\x7f]/g, ''));
  for (const c of [0x09, 0x0a, 0x0d, 0x3000]) chars.delete(c); // 空白類不需要字形
  chars.add(0x20);
  return chars;
}

// 讀出字型檔實際含有哪些字（不只看 CSS 宣告的範圍，避免宣告有、檔案卻沒有的情況）
const cmapCache = new Map();
async function fontChars(file) {
  if (!cmapCache.has(file)) {
    const ttf = await fontverter.convert(await readFile(file), 'truetype');
    const face = new hb.Face(new hb.Blob(ttf), 0);
    cmapCache.set(file, new Set(face.collectUnicodes()));
  }
  return cmapCache.get(file);
}

// 這個字型＋字重在 @fontsource 套件裡有哪些字型檔
async function sourceFiles(pkg, weight) {
  const pkgDir = path.join(root, 'node_modules', '@fontsource', pkg);
  const files = new Map();
  for (const sheetName of [`${weight}.css`, `chinese-traditional-${weight}.css`]) {
    let sheet;
    try { sheet = await readFile(path.join(pkgDir, sheetName), 'utf8'); } catch { continue; }
    for (const block of sheet.match(/@font-face\s*\{[^}]*\}/g) ?? []) {
      const file = block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)?.[1];
      if (!file || !/-normal\.woff2$/.test(file)) continue;
      const range = block.match(/unicode-range:\s*([^;]+);/)?.[1];
      files.set(file, { file: path.join(pkgDir, 'files', file), ranges: range ? parseRanges(range) : [[0, 0x10ffff]] });
    }
  }
  return [...files.values()];
}

// 用最少的字型檔涵蓋所有需要的字：每次挑「能涵蓋最多剩下的字」的檔案
async function planSources(pkg, weight, chars) {
  const candidates = [];
  for (const src of await sourceFiles(pkg, weight)) {
    if (![...chars].some((c) => src.ranges.some(([a, z]) => c >= a && c <= z))) continue;
    const has = await fontChars(src.file);
    candidates.push({ ...src, has });
  }
  const remaining = new Set([...chars].filter((c) => candidates.some((s) => s.has.has(c))));
  const missing = [...chars].filter((c) => !remaining.has(c));
  const plan = [];
  while (remaining.size > 0) {
    let best = null; let bestCount = 0;
    for (const src of candidates) {
      let n = 0;
      for (const c of remaining) if (src.has.has(c)) n++;
      if (n > bestCount) { best = src; bestCount = n; }
    }
    const take = [...remaining].filter((c) => best.has.has(c));
    take.forEach((c) => remaining.delete(c));
    plan.push({ file: best.file, chars: take });
  }
  return { plan, missing };
}

let base = '/';

export default function laomuFonts() {
  return {
    name: 'laomu-fonts',
    hooks: {
      'astro:config:done': ({ config }) => { base = config.base.endsWith('/') ? config.base : `${config.base}/`; },
      'astro:build:done': async ({ dir, logger }) => {
        const distDir = fileURLToPath(dir);
        const outDir = path.join(distDir, 'fonts');
        await rm(outDir, { recursive: true, force: true });
        await mkdir(outDir, { recursive: true });

        const siteChars = await collectSiteChars(distDir);
        const data = await Promise.all(DATA_FILES.map(async (f) => JSON.parse(await readFile(path.join(root, f), 'utf8'))));
        const usage = collectFontUsage(...data);
        // 主視覺大標題用到的字（Laomu Hero 只需要這些字，檔案很小）＋會被自動縮小變黃的全形標點
        const heroTitle = data[0]?.hero?.title ?? {};
        const heroChars = new Set([...`${heroTitle.line?.text ?? ''}${heroTitle.emphasis?.text ?? ''}，！。、？ `.replace(/[\t\n\r]/g, '')].map((ch) => ch.codePointAt(0)));
        // 同一個字型檔＋粗細只做一份；一份檔案可以有好幾個名稱（預設字型的名稱、後台字體的名稱）
        const variants = new Map();
        const variant = ({ pkg, weight }) => {
          const key = `${pkg}/${weight}`;
          if (!variants.has(key)) variants.set(key, { pkg, weight, chars: new Set(), names: [], preload: false, labels: [] });
          return variants.get(key);
        };
        for (const f of DEFAULT_FONTS) {
          const v = variant(f);
          // 預設字型要能顯示全站所有的字；主視覺大標題字型只需要大標題的字
          (f.chars === 'heroTitle' ? heroChars : siteChars).forEach((c) => v.chars.add(c));
          v.names.push({ family: f.alias, weight: f.cssWeight });
          // preload：true＝每一頁；'home'＝只在首頁
          if (f.preload === true) v.preload = true;
          else if (f.preload && !v.preload) v.preload = f.preload;
          v.labels.push(f.label);
        }
        for (const [code, text] of usage) {
          const f = FONT_OPTIONS[code];
          const v = variant(f);
          for (const ch of text.replace(/\s+/g, '')) v.chars.add(ch.codePointAt(0));
          v.chars.add(0x20);
          v.names.push({ family: f.family, weight: String(f.weight) });
          v.labels.push(`後台 ${code} ${f.label}`);
        }

        let css = '/* 由 src/lib/fonts-integration.mjs 自動產生：網站預設字型與後台選用的字體（只含網站實際用到的字） */\n';
        const preloads = [];
        const report = [];
        for (const v of variants.values()) {
          const { plan, missing } = await planSources(v.pkg, v.weight, v.chars);
          let total = 0;
          for (const [i, part] of plan.entries()) {
            const text = String.fromCodePoint(...part.chars);
            const out = await subsetFont(await readFile(part.file), text, { targetFormat: 'woff2' });
            const hash = createHash('sha256').update(out).digest('hex').slice(0, 8);
            const name = `${v.pkg}-${v.weight}-${hash}.woff2`;
            await writeFile(path.join(outDir, name), out);
            total += out.length;
            for (const n of v.names) {
              css += `@font-face{font-family:'${n.family}';font-style:normal;font-weight:${n.weight};font-display:swap;src:url(./${name}) format('woff2');unicode-range:${toUnicodeRange(part.chars)}}\n`;
            }
            if (i === 0 && v.preload) preloads.push({ href: `${base}fonts/${name}`, homeOnly: v.preload === 'home' });
          }
          report.push(`${v.pkg} ${v.weight}：${plan.length} 個檔、共 ${(total / 1024).toFixed(1)} KB（${v.labels.join('、')}）`);
          if (missing.length) logger.warn(`${v.pkg} ${v.weight} 沒有這些字，會改用電腦內建字型顯示：${String.fromCodePoint(...missing)}`);
        }
        await writeFile(path.join(outDir, 'fonts.css'), css);
        // 字型授權（SIL Open Font License 1.1）要求授權文字和字型檔放在一起
        for (const pkg of new Set([...variants.values()].map((v) => v.pkg))) {
          await copyFile(path.join(root, 'node_modules', '@fontsource', pkg, 'LICENSE'), path.join(outDir, `LICENSE-${pkg}.txt`));
        }
        // 在每一頁的 <head> 加上預先下載（preload）最先會看到的字型（只有首頁用的字型只加在首頁）
        const homeFile = path.join(distDir, 'index.html');
        for (const file of await listFiles(distDir, '.html')) {
          const tags = preloads.filter((p) => !p.homeOnly || file === homeFile)
            .map((p) => `<link rel="preload" href="${p.href}" as="font" type="font/woff2" crossorigin>`).join('');
          const html = await readFile(file, 'utf8');
          if (html.includes('</head>')) await writeFile(file, html.replace('</head>', `${tags}</head>`));
        }
        logger.info(`全站用到 ${siteChars.size} 個字。字型：\n  ${report.join('\n  ')}`);
      },
    },
  };
}
