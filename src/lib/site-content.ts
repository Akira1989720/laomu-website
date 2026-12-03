// 讀取後台可編輯的網站文字（src/data/*.json），並在網站產生前檢查格式。
// 格式有誤時（例如必填文字被清空），網站更新會停下來並顯示原因，正式網站維持舊版。
// 後台表單設定在 .pages.yml，欄位要和這裡一致。
import { z } from 'astro/zod';
import siteRaw from '../data/site.json';
import homeRaw from '../data/home.json';
import worksPageRaw from '../data/works-page.json';
import { FONT_OPTIONS, collectFontCodes, fontCss } from './fonts.mjs';

// ── 文字樣式（顏色、色底、字體）──────────────────────────────
// 品牌色票：後台選單的代號 → 網站的顏色變數
export const brandColors = {
  ink: 'var(--ink)',          // 墨綠（主文字色）
  green: 'var(--green)',      // 綠
  teal: 'var(--teal)',        // 青綠
  yellow: 'var(--yellow)',    // 黃
  coral: 'var(--coral)',      // 珊瑚橘
  sky: 'var(--sky)',          // 天藍
  lavender: 'var(--lavender)',// 薰衣草紫
  muted: 'var(--muted)',      // 灰
} as const;

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

// 把後台選的「色票＋自訂色碼」換算成實際顏色；沒選、選預設、或色碼格式錯誤時回傳 undefined（=維持網站預設）
function resolveColor(choice?: string | null, custom?: string | null): string | undefined {
  if (!choice || choice === 'default' || choice === 'none') return undefined;
  if (choice === 'custom') {
    const hex = custom?.trim();
    return hex && HEX.test(hex) ? hex : undefined;
  }
  return brandColors[choice as keyof typeof brandColors];
}

// 後台存的樣式資料（全部可省略；舊資料沒有 style 也沒關係）
const styleInput = z
  .object({
    color: z.string().nullish(),
    colorCustom: z.string().nullish(),
    bg: z.string().nullish(),
    bgCustom: z.string().nullish(),
    font: z.string().nullish(),
  })
  .nullish()
  .transform((s) => ({
    color: resolveColor(s?.color, s?.colorCustom),
    background: resolveColor(s?.bg, s?.bgCustom),
    // 字體：只接受清單裡的代號（S1～K3）；其他值或「網站預設」都視為不改字體
    font: s?.font && s.font in FONT_OPTIONS ? fontCss(s.font) : undefined,
  }));

// 可設定樣式的文字：文字＋樣式（顏色、色底、字體）
const styled = z.object({ text: z.string(), style: styleInput });
// 必填的可設定樣式文字（不可空白）
const styledRequired = z.object({ text: z.string().trim().min(1, '這段文字不可空白'), style: styleInput });
export type StyledText = z.infer<typeof styled>;
// B 方式的標題：第一行＋強調句
const titlePair = z.object({ line: styledRequired, emphasis: styled });
// 區塊小標：英文＋中文
const eyebrow = z.object({ en: z.string(), zh: z.string() });
const plain = z.string().trim().min(1, '這段文字不可空白');
// 可在後台抽換的照片：路徑（/images/檔名）＋照片說明
const photo = z.object({ image: z.string().trim().startsWith('/images/', '照片路徑需為 /images/檔名'), alt: z.string().nullish().transform((v) => v ?? '') });

const siteSchema = z.object({
  seo: z.object({ siteName: plain, homeTitle: plain, description: z.string() }),
  contact: z.object({
    lineUrl: z.string().url(),
    instagramUrl: z.string().url(),
    instagramHandle: plain,
    email: z.string().email(),
  }),
  header: z.object({
    nav: z.object({ home: plain, works: plain, services: plain, about: plain, contact: plain }),
    cta: plain,
  }),
  footer: z.object({ copyright: z.string(), lineButton: plain }),
  dock: z.object({ title: plain, instagramLabel: plain, instagramHint: z.string(), lineLabel: plain, lineHint: z.string() }),
});

const homeSchema = z.object({
  hero: z.object({
    kicker: z.array(styledRequired).min(1).max(4),
    title: titlePair,
    subtitle: styled,
    body: styled,
    primaryButton: plain,
    secondaryLink: plain,
    signature: styled,
    captionLabel: styled,
    photo,
  }),
  disciplines: z.array(styledRequired).length(4, '四大能力需要剛好 4 項'),
  works: z.object({ eyebrow, title: styledRequired, viewAll: plain }),
  // 合作實績：實績數字＋合作單位 Logo 牆，各有顯示開關
  trackRecord: z.object({
    eyebrow,
    showStats: z.boolean().nullish().transform((v) => v ?? true),
    stats: z
      .array(
        z.object({
          value: z.coerce.number().int('實績數字需為整數').nonnegative('實績數字不可為負數'),
          suffix: z.string().nullish().transform((v) => v?.trim() ?? ''),
          label: styledRequired,
        }),
      )
      .nullish()
      .transform((v) => v ?? []),
    showLogos: z.boolean().nullish().transform((v) => v ?? true),
    logos: z
      .array(
        z.object({
          image: z.string().trim().startsWith('/images/', 'Logo 路徑需為 /images/檔名'),
          name: z.string().trim().min(1, '請填寫合作單位名稱'),
          url: z.string().trim().nullish().transform((v) => (v && /^https?:\/\//.test(v) ? v : undefined)),
          size: z.enum(['large', 'medium', 'small']).nullish().transform((v) => v ?? 'medium'), // 大／中／小
        }),
      )
      .nullish()
      .transform((v) => v ?? []),
  }),
  services: z.object({
    eyebrow,
    title: titlePair,
    intro: styled,
    items: z.array(z.object({ title: styledRequired, description: styled })).length(4, '服務項目需要剛好 4 項'),
  }),
  about: z.object({ eyebrow, title: titlePair, body: styled, photo }),
  process: z.object({ title: styledRequired, steps: z.array(styledRequired).length(4, '合作流程需要剛好 4 個步驟') }),
  contact: z.object({ eyebrow, title: styledRequired, button: plain, lineLinkText: plain }),
});

const worksPageSchema = z.object({ description: z.string(), eyebrow, title: styledRequired, emptyMessage: z.string() });

function load<T extends z.ZodTypeAny>(name: string, schema: T, raw: unknown): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join(' > ')}：${i.message}`).join('\n');
    throw new Error(`後台內容「${name}」格式有誤，網站暫不更新：\n${issues}`);
  }
  return result.data;
}

export const site = load('網站共用設定（src/data/site.json）', siteSchema, siteRaw);
export const home = load('首頁內容（src/data/home.json）', homeSchema, homeRaw);
export const worksPage = load('作品列表頁（src/data/works-page.json）', worksPageSchema, worksPageRaw);

// 後台有選用的字體代號（有選用時，頁面才會載入字體檔）
export const usedFontCodes = collectFontCodes(homeRaw, worksPageRaw, siteRaw);

// 「（另開新分頁）」提示，給螢幕報讀使用
export const newTab = (label: string) => `${label}（另開新分頁）`;
