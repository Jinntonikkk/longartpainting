# Long Nguyen 网站维护说明

圣地亚哥壁画艺术家 Long Nguyen 的个人网站（目标域名 longartpainting.com）。与用户沟通用中文，网站文案保留英文。

## 结构与发布

- 原生静态 HTML/CSS/JS，没有依赖和构建步骤。网站根目录是 `docs/`，由 GitHub Pages 从 `main` 分支的 `/docs` 发布；推送到 `main` 即上线。
- `docs/.nojekyll` 关闭 Jekyll 处理；`docs/CNAME` 绑定 longartpainting.com。两者都保留。
- DNS 在 Porkbun：根域名 A/AAAA 指向 GitHub Pages，www 用 CNAME 指向 jinntonikkk.github.io。
- 本地预览：`python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`
- 页面：`docs/index.html`（About）、`docs/murals/index.html`（Murals）、`docs/booking/index.html`（Booking）。样式与脚本在 `docs/assets/`。
- 2026-12 从 ChatGPT Sites 迁移而来，迁移时文件与原站逐一核对一致（SHA-256）。

## 已确认的决定（不要擅自改回）

- 导航只有 About / Murals / Booking。Makeup 独立页已删除，但 About 里的 "Muralist & makeup artist" 保留。
- About：已删除 "For commissions & collaborations"。撕纸边缘（2026-12-04 用户选定）：露出加宽的**帆布**带（织纹 + 散开的线头），粉色色块保持纯色、不加纹理；素材 `tear-band.webp`、`canvas-weave.webp` 由 `tools/` 下的脚本生成。
- Murals：9 件作品，展示画框与桥墩为 3:4（不是把原图裁成 3:4）。保留现有标题、裁剪、1 秒不规则展开动画、减少动态效果支持、滚动/触屏提示、键盘左右切换和弹窗。作品顺序与标题：Portrait in green、Portrait with glasses、Figure with child、Vintage taxi、Portrait with white mustache、Portrait in uniform、Portrait in blue、Portrait of Racco Satoshi、Self-portrait。不要按文件名改标题或人物身份。
- Booking：直接显示邮箱和电话；"Email Long / Call Long" 标签和 "Tell Long…" 介绍已删除。

## 尚未实现 / 未接通（不要写成已完成）

- 预约表单只打开访客的邮件草稿（按钮 "Open email draft"），`data-submission-endpoint` 为空。填入有效的 `https://formspree.io/f/...` 地址后才会直接提交。日期以 America/Los_Angeles 为准，是咨询申请，不是日历预订。
- 背景偏好是平滑，但 `murals.css` 仍用 `canvas.webp` 画布纹理。
- 三页都有 `robots: noindex, nofollow`，SEO 需作为明确任务处理。

## 素材

图片与字体在 `docs/assets/`，DM Sans 字体许可证 `dm-sans-OFL.txt` 需保留。
