// 讀取後台可編輯的網站文字（src/data/*.json），並在網站產生前檢查格式。
// 格式有誤時（例如必填文字被清空），網站更新會停下來並顯示原因，正式網站維持舊版。
// 後台表單設定在 .pages.yml，欄位要和這裡一致。
import { z } from 'astro/zod';
import siteRaw from '../data/site.json';
import homeRaw from '../data/home.json';
import worksPageRaw from '../data/works-page.json';

// 可設定樣式的文字：目前只有 text；之後會加入顏色、色底、字體等選項。
const styled = z.object({ text: z.string() });
// 必填的可設定樣式文字（不可空白）
const styledRequired = z.object({ text: z.string().trim().min(1, '這段文字不可空白') });
// B 方式的標題：第一行＋強調句
const titlePair = z.object({ line: styledRequired, emphasis: styled });
// 區塊小標：英文＋中文
const eyebrow = z.object({ en: z.string(), zh: z.string() });
const plain = z.string().trim().min(1, '這段文字不可空白');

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
  }),
  disciplines: z.array(styledRequired).length(4, '四大能力需要剛好 4 項'),
  works: z.object({ eyebrow, title: styledRequired, viewAll: plain }),
  services: z.object({
    eyebrow,
    title: titlePair,
    intro: styled,
    items: z.array(z.object({ title: styledRequired, description: styled })).length(4, '服務項目需要剛好 4 項'),
  }),
  about: z.object({ eyebrow, title: titlePair, body: styled }),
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

// 「（另開新分頁）」提示，給螢幕報讀使用
export const newTab = (label: string) => `${label}（另開新分頁）`;
