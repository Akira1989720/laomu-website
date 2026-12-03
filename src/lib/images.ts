// 照片自動壓縮：網站產生時，把後台上傳的照片縮小、壓縮，並產生幾種不同寬度，
// 讓瀏覽器依螢幕大小挑最合適的一張（手機下載小張、電腦下載大張）。
// - 照片放在 src/assets/images/（後台上傳也會存到這裡），案例與後台內容中寫成 /images/檔名。
// - 格式維持原本的 JPG 或 PNG（依 2026-11 的確認）。
// - 最大寬度 2000px；原圖比這小的就不放大。
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/images/**/*.{jpg,jpeg,png,JPG,JPEG,PNG}',
  { eager: true },
);

const STEPS = [480, 800, 1200, 1600, 2000];
const MAX = 2000;

export interface Picture {
  src: string;
  srcset: string;
  sizes: string;
  width: number;
  height: number;
}

/**
 * @param path  後台／案例資料裡的圖片路徑，例如 /images/hero.jpg
 * @param sizes 這張圖在畫面上大約多寬，讓瀏覽器挑尺寸（例如 "(max-width: 900px) 100vw, 50vw"）
 */
export async function picture(path: string, sizes: string): Promise<Picture> {
  const meta = files[`/src/assets${path}`]?.default;
  if (!meta) {
    throw new Error(`找不到圖片「${path}」，網站暫不更新。請確認照片已在後台上傳，或重新選擇照片。`);
  }
  const top = Math.min(meta.width, MAX);
  const widths = [...new Set([...STEPS.filter((w) => w < top), top])];
  const img = await getImage({
    src: meta,
    width: top, // 預設版本（給不支援多尺寸的舊瀏覽器）也限制在 2000px 以內
    widths,
    sizes,
    format: meta.format === 'png' ? 'png' : 'jpg',
    quality: 80,
  });
  return {
    src: img.src,
    srcset: img.srcSet.attribute,
    sizes,
    width: meta.width,
    height: meta.height,
  };
}
