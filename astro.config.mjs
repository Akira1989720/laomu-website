// @ts-check
import { defineConfig } from 'astro/config';
import laomuFonts from './src/lib/fonts-integration.mjs';

// 網站目前預計放在 GitHub Pages 的測試網址：
// https://akira1989720.github.io/laomu-website/
// 之後綁定正式網址（例如 laomu.com.tw）時，要把 site 換成正式網址，並移除 base。
export default defineConfig({
  site: 'https://akira1989720.github.io',
  base: '/laomu-website',
  // 後台選用的字體：網站產生時只放入有用到的字體檔
  integrations: [laomuFonts()],
});
