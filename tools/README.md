# 開發用檢查工具

這個資料夾只給開發者使用，不會出現在網站上（Astro 只會把 src/ 和 public/ 做成網站）。

需要：Python 3、`pip install playwright pillow pyyaml --break-system-packages`、Chrome（或用環境變數 `CHROME` 指定 Chromium 路徑）。

| 工具 | 用途 |
|---|---|
| `compare.py` | 逐像素比對舊版與新版的首頁、列表頁、兩個案例頁（電腦／平板／手機）。用來證明「不該變的地方沒有變」。 |
| `stress.py` | 在 5 種寬度檢查頁面有沒有往旁邊捲、文字有沒有超出框。搭配「把文字加長 3 倍」做長文字壓力測試。 |
| `check_pages.py` | 推送前檢查 `.pages.yml` 是否符合 Pages CMS 3.0 規則，避免後台出現「配置無效」。 |

## 建立「舊版」比對基準

```bash
git worktree add /tmp/baseline HEAD      # 修改前的版本
cd /tmp/baseline && npm ci && npm run build && npx astro preview --port 4322 &
cd -  && npm run build && npx astro preview --port 4321 &
python3 tools/compare.py http://localhost:4322/laomu-website http://localhost:4321/laomu-website
```
