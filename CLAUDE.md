# Long Nguyen 网站维护说明

圣地亚哥壁画艺术家 Long Nguyen 的个人网站（目标域名 longartpainting.com）。与用户沟通用中文，网站文案保留英文。

## 结构与发布

- 原生静态 HTML/CSS/JS，没有依赖和构建步骤。网站根目录是 `docs/`，由 GitHub Pages 从 `main` 分支的 `/docs` 发布；推送到 `main` 即上线。
- `docs/.nojekyll` 关闭 Jekyll 处理；`docs/CNAME` 绑定 longartpainting.com。两者都保留。
- DNS 在 Porkbun：根域名 A/AAAA 指向 GitHub Pages，www 用 CNAME 指向 jinntonikkk.github.io。
- 本地预览：`python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`
- 页面：`docs/index.html`（About）、`docs/murals/index.html`（Murals）、`docs/booking/index.html`（Booking）、`docs/booking/thanks/`（提交后的感谢页，noindex）。样式与脚本在 `docs/assets/`。
- `tools/`（不发布）：撕边与帆布素材生成脚本、分享预览图源文件 `og-card.html`（改了名字/定位后重新截图生成 `docs/assets/og-image.jpg`，1200×630）。
- 2026-12 从 ChatGPT Sites 迁移而来，迁移时文件与原站逐一核对一致（SHA-256）。

## 已确认的决定（不要擅自改回）

- 导航只有 About / Murals / Booking。网站**只突出壁画**（2026-12-04 用户决定）：所有 makeup 相关文字已删除，不要再加回。
- About：已删除 "For commissions & collaborations"。撕纸边缘（2026-12-04 用户选定）：露出加宽的**帆布**带（织纹 + 散开的线头），粉色色块保持纯色、不加纹理；素材 `tear-band.webp`、`canvas-weave.webp` 由 `tools/` 下的脚本生成。
- Murals：9 件作品，展示画框与桥墩为 3:4（不是把原图裁成 3:4）。保留现有标题、裁剪、1 秒不规则展开动画、减少动态效果支持、滚动/触屏提示、键盘左右切换和弹窗。作品顺序与标题：Portrait in green、Portrait with glasses、Figure with child、Vintage taxi、Portrait with white mustache、Portrait in uniform、Portrait in blue、Portrait of Racco Satoshi、Self-portrait。不要按文件名改标题或人物身份。
- Booking：直接显示邮箱和电话；"Email Long / Call Long" 标签和 "Tell Long…" 介绍已删除。
- Booking 表单（2026-12-04）：通过 FormSubmit（免费、无需注册）以 multipart POST 发到 Long.painter.art@gmail.com，附件随邮件发送（上限 10 MB/次，前端把照片缩到 1800px JPEG，最多 5 张）。访客可填多个可约时间（日期 + 时间段，最多 5 个，太平洋时间）、快速选项（墙的位置、大小、完成时间、见面方式）、参考照片和补充说明。提交后经 FormSubmit 验证页跳到 `/booking/thanks/`，并给访客发自动回复。这是咨询申请，不是日历预约。
- Murals 背景：用户 2026-12-04 决定**暂时保留**画布纹理（`canvas.webp`）。
- SEO：About / Murals / Booking 已允许搜索引擎收录；有 canonical、Open Graph 分享图、favicon、robots.txt、sitemap.xml，首页有 Person 结构化数据。

## 尚未实现 / 未接通（不要写成已完成）

- FormSubmit 需要 Long 在收到的首封确认邮件里点击激活后才会转发；激活前提交的内容（包括附件）不会保留。激活状态以 Long 收到真实请求为准。
- Long 的自我介绍（用户会去要）和壁画墙面实景照片（买相机后补）尚未提供。

## 素材

图片与字体在 `docs/assets/`，DM Sans 字体许可证 `dm-sans-OFL.txt` 需保留。
