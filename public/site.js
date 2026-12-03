// 全站互動：手機選單開關、進場動畫（項目 7 方案 C）。
// - 進場：照片卡片（data-reveal）＋各區塊的小標（.eyebrow）與大標（h2）淡入；500ms、往上 14px、同一組依序間隔 70ms（最多 4 個）。
//   已經在會淡入的卡片裡面的標題（例如作品列表卡片的案名）不另外淡入，跟著卡片一起出現（2026-12-04 Akira 選 A）。
// - 標題細線：.section-heading 底下的細線從左畫到右（700ms）。
// - 提早觸發：元素離畫面底部還有 10% 時就開始，捲動時不會先看到空白。
// - 第一個畫面已經看得到的內容不做進場；偏好「減少動態效果」或沒有 IntersectionObserver 時全部直接顯示。
(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '關閉' : '選單';
    nav.classList.toggle('is-open', open);
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); } });
  document.addEventListener('click', event => { if (!event.target.closest('.site-header')) setMenu(false); });
  matchMedia('(min-width:901px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

  // 同一頁內的錨點（例如首頁點「服務項目」）：不用平滑捲動，改成「淡出 → 直接跳到目標 → 淡入」（2026-12-04 Akira 選 A）。
  // 原因：平滑捲動會在一瞬間穿過主視覺，捲動效果被壓縮成閃一下。淡出淡入共用換頁轉場（global.css 最後一段）的設定。
  // 偏好「減少動態效果」或瀏覽器不支援時，直接跳過去。連到其他頁面的錨點照一般換頁處理，不在這裡。
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href*="#"]');
    if (!link || (link.target && link.target !== '_self')) return;
    const dest = new URL(link.href, location.href);
    if (dest.origin !== location.origin || dest.pathname !== location.pathname || dest.search !== location.search || !dest.hash) return;
    const target = document.getElementById(decodeURIComponent(dest.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    const jump = () => {
      const root = document.documentElement;
      root.style.scrollBehavior = 'auto';
      if (location.hash !== dest.hash) location.hash = dest.hash; // 保留網址上的 #、上一頁，以及鍵盤 Tab 從目標區塊開始
      target.scrollIntoView({ behavior: 'instant' }); // 立刻跳到目標（瀏覽器處理 # 的捲動會晚一步）
      requestAnimationFrame(() => requestAnimationFrame(() => { root.style.scrollBehavior = ''; }));
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(jump);
    else jump();
  });

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const STAGGER = 70;
  // 標題文字：各區塊的小標與大標（主視覺除外）；已在淡入卡片裡的不重複加
  document.querySelectorAll('main section:not(.hero-c) .eyebrow, main section:not(.hero-c) h2')
    .forEach(el => { if (!el.closest('[data-reveal]')) el.setAttribute('data-reveal', ''); });
  const items = [...document.querySelectorAll('[data-reveal]')];
  const lines = [...document.querySelectorAll('.section-heading')];
  let observer;
  function delayOf(el) {
    // 同一組（同一個父元素）裡依序出現，最多錯開 4 個
    const group = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    return Math.min(group.indexOf(el), 3) * STAGGER;
  }
  function setupMotion() {
    observer?.disconnect();
    if (motionPreference.matches || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.remove('reveal-ready', 'is-visible'));
      lines.forEach(el => el.classList.remove('draw-ready', 'is-drawn'));
      return;
    }
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add(entry.target.classList.contains('draw-ready') ? 'is-drawn' : 'is-visible');
        observer.unobserve(entry.target);
      });
    }, {threshold: 0, rootMargin: '0px 0px 10% 0px'});
    items.forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.style.setProperty('--reveal-delay', `${delayOf(el)}ms`);
      el.classList.add('reveal-ready');
      observer.observe(el);
    });
    lines.forEach(el => {
      if (el.getBoundingClientRect().bottom < innerHeight) return;
      el.classList.add('draw-ready');
      observer.observe(el);
    });
  }
  setupMotion();
  motionPreference.addEventListener('change', setupMotion);
})();
