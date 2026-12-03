# 版面防爆檢查：找出「頁面比螢幕寬」或「文字超出自己的框」的地方。
# 用法：python3 tools/stress.py http://localhost:4321/laomu-website normal
# 壓力測試：先把 src/data/*.json 的文字暫時加長約 3 倍再 build，標籤用 stress（截圖存到 /tmp/stress-寬度.png）。測完務必還原 json。
import asyncio, sys, json
from playwright.async_api import async_playwright
BASE=sys.argv[1]; TAG=sys.argv[2]
pages=['/','/works/','/works/sample-opera-night/']
widths=[1440,1100,820,540,390]
JS="""() => {
  const W = document.documentElement.clientWidth, out = [];
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '');
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (cs.position === 'fixed' || cs.display === 'none' || e.closest('.sr-only,.contact-dock,svg')) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.right > W + 1) out.push(['past screen edge', name(e), Math.round(r.right - W)]);
    else if (e.scrollWidth > e.clientWidth + 2 && cs.overflowX === 'visible' && e.clientWidth > 0 && !['IMG','svg'].includes(e.tagName)) out.push(['text spills out of its box', name(e), e.scrollWidth - e.clientWidth]);
  }
  return {scroll: document.documentElement.scrollWidth - W, issues: out};
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=__import__('os').environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
        total=0
        for path in pages:
            for w in widths:
                pg=await b.new_page(viewport={'width':w,'height':900})
                await pg.goto(BASE+path, wait_until='networkidle')
                await pg.add_style_tag(content='.reveal-ready{opacity:1!important;transform:none!important}')
                res=await pg.evaluate(JS)
                seen=set(); issues=[]
                for kind,n,px in res['issues']:
                    if (kind,n) in seen: continue
                    seen.add((kind,n)); issues.append(f'{kind}: {n} (+{px}px)')
                if res['scroll']>0 or issues:
                    total+=1
                    print(f'[{TAG}] {path} @{w}px  page scrolls sideways by {res["scroll"]}px' if res['scroll']>0 else f'[{TAG}] {path} @{w}px')
                    for i in issues[:12]: print('     -', i)
                if TAG=='stress' and path=='/': await pg.screenshot(path=f'/tmp/stress-{w}.png', full_page=True)
                await pg.close()
        print(f'[{TAG}] views with problems: {total}')
        await b.close()
asyncio.run(main())
