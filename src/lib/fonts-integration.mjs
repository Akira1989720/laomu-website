// 網站產生完成後，只把「後台有選用」的字體放上網站（/fonts/），並產生 fonts.css。
// 進一步精簡：中文字體被切成上百個小檔，每個小檔負責一批字。
// 因為網站產生時就知道每個字體要顯示哪些字，所以只保留「含有這些字」的小檔與對應設定，
// 訪客下載量不變，但 fonts.css 與放上網站的檔案數量都大幅減少，頁面顯示更快。
import { readFile, writeFile, mkdir, copyFile, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { FONT_OPTIONS, collectFontUsage } from './fonts.mjs';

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

export default function laomuFonts() {
  return {
    name: 'laomu-fonts',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const outDir = path.join(fileURLToPath(dir), 'fonts');
        await rm(outDir, { recursive: true, force: true });
        const data = await Promise.all(DATA_FILES.map(async (f) => JSON.parse(await readFile(path.join(root, f), 'utf8'))));
        const usage = collectFontUsage(...data);
        if (usage.size === 0) {
          logger.info('後台未選用任何字體，不放入字體檔');
          return;
        }
        // 同一個字體＋粗細合併處理（例如 S1、S2 都是思源宋體，但粗細不同所以分開）
        const variants = new Map();
        for (const [code, text] of usage) {
          const { pkg, weight } = FONT_OPTIONS[code];
          const key = `${pkg}/${weight}`;
          const v = variants.get(key) ?? { pkg, weight, chars: new Set() };
          for (const ch of text) v.chars.add(ch.codePointAt(0));
          variants.set(key, v);
        }
        let css = '/* 由 src/lib/fonts-integration.mjs 自動產生：後台選用的字體（只含實際用到的字） */\n';
        let fileCount = 0;
        for (const { pkg, weight, chars } of variants.values()) {
          const pkgDir = path.join(root, 'node_modules', '@fontsource', pkg);
          const sheet = await readFile(path.join(pkgDir, `${weight}.css`), 'utf8');
          await mkdir(path.join(outDir, pkg), { recursive: true });
          const blocks = (sheet.match(/@font-face\s*\{[^}]*\}/g) ?? [])
            .map((block) => {
              const file = block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)?.[1];
              const range = block.match(/unicode-range:\s*([^;]+);/)?.[1];
              return { block, file, ranges: range ? parseRanges(range) : [[0, 0x10ffff]] };
            })
            .filter((b) => b.file);
          // 同一個字可能同時出現在兩個檔案（例如昭源黑體另有 1MB 的「繁中全集」檔，內容與小檔相同）。
          // 每個字只保留「含有這個字、而且檔案最小」的那一個，訪客就不必下載大檔。
          const sizes = await Promise.all(blocks.map((b) => stat(path.join(pkgDir, 'files', b.file)).then((s) => s.size)));
          const keep = new Set();
          for (const c of chars) {
            let best = -1;
            blocks.forEach((b, i) => {
              if (b.ranges.some(([a, z]) => c >= a && c <= z) && (best < 0 || sizes[i] < sizes[best])) best = i;
            });
            if (best >= 0) keep.add(best);
          }
          for (const [i, { block, file }] of blocks.entries()) {
            if (!keep.has(i)) continue;
            await copyFile(path.join(pkgDir, 'files', file), path.join(outDir, pkg, file));
            fileCount++;
            css += block
              .replace(/,\s*url\(\.\/files\/[^)]+\.woff\) format\('woff'\)/g, '') // 只保留 woff2（現代瀏覽器皆支援）
              .replace('url(./files/', `url(./${pkg}/`)
              .replace(/\s*\n\s*/g, ' ') + '\n';
          }
        }
        await writeFile(path.join(outDir, 'fonts.css'), css);
        logger.info(`已放入選用的字體：${[...usage.keys()].sort().join('、')}（${variants.size} 種字重，${fileCount} 個字體小檔）`);
      },
    },
  };
}
