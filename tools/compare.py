# 逐像素比對：同一頁在「舊版」與「新版」的截圖是否完全相同。
# 用法：先在兩個資料夾分別 build + preview（例如舊版 git worktree 跑在 4322、新版跑在 4321），再執行：
#   python3 tools/compare.py http://localhost:4322/laomu-website http://localhost:4321/laomu-website
# 可用環境變數 CHROME 指定瀏覽器路徑（預設 /usr/bin/google-chrome）。
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
OLD, NEW = sys.argv[1], sys.argv[2]
PAGES = ['/', '/works/', '/works/sample-opera-night/', '/works/sample-family-day/']
VIEWS = [('desktop', 1440, 900), ('tablet', 820, 1180), ('mobile', 390, 844)]
FREEZE = '.reveal-ready{opacity:1!important;transform:none!important}*{animation:none!important;transition:none!important}'
async def shot(b, url, w, h, path):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    await pg.goto(url, wait_until='networkidle')
    await pg.evaluate("document.querySelectorAll('img').forEach(i=>i.loading='eager')")
    await pg.add_style_tag(content=FREEZE)
    await pg.evaluate('window.scrollTo(0,document.body.scrollHeight)')
    await pg.wait_for_function("[...document.images].every(i=>i.complete&&i.naturalWidth>0)", timeout=20000)
    await pg.evaluate('window.scrollTo(0,0)'); await pg.wait_for_timeout(600)
    await pg.screenshot(path=path, full_page=True); await pg.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        for page in PAGES:
            for vp, w, h in VIEWS:
                a, n = '/tmp/cmp-old.png', '/tmp/cmp-new.png'
                await shot(b, OLD + page, w, h, a); await shot(b, NEW + page, w, h, n)
                A, N = Image.open(a).convert('RGB'), Image.open(n).convert('RGB')
                if A.size != N.size: print(f'{page:32} {vp:8} SIZE DIFF {A.size} -> {N.size}'); continue
                bb = ImageChops.difference(A, N).getbbox()
                print(f'{page:32} {vp:8} {"IDENTICAL" if bb is None else "DIFF " + str(bb)}')
        await b.close()
asyncio.run(main())
