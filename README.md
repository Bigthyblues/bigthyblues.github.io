# Bigthyblues' Blocky Site

基于 **Astro 5** 的个人博客、绘画归档、角色设定与提问箱静态站点（纯原生 Astro + TypeScript + CSS，无额外前端框架依赖），静态部署至 GitHub Pages，提问箱后端运行于 Cloudflare Workers + D1（Ziscus）。

## 目录结构

```text
├── public/                     # 静态资源（fonts/ 字体、img/ 原图与缩略图）
├── src/
│   ├── assets/emojis/unicode/  # Unicode 像素表情替换图
│   ├── data/emojis.json        # 自定义短代码表情表（:shortcode:）
│   ├── content/                # Astro Content Collections 内容源
│   │   ├── config.ts           # 各集合 Schema 定义
│   │   ├── posts/              # 文章与画作（同时驱动 Posts 与 Gallery）
│   │   ├── questions/          # 已回答的提问
│   │   ├── characters/         # 角色概览、profiles/*.md 与 Introductions code/*
│   │   ├── about/              # About me 页面内容与头像
│   │   └── world/              # World 页面内容
│   ├── layouts/BaseLayout.astro
│   ├── components/             # 共享 .astro 积木（顶栏、页脚、筛选栏、卡片、弹窗、提问箱）
│   ├── lib/                    # 构建期纯函数（markdown、emojis、posts、characters、fanart）
│   ├── scripts/                # 客户端交互模块（筛选引擎、灯箱、弹窗、首页舞台、彩蛋）
│   ├── styles/                 # 按页面拆分并按需加载的 5 份 CSS
│   └── pages/                  # 8 个薄页面入口（构建为 .html 文件）
├── tools/                      # 构建前自动生成画廊缩略图索引的脚本
└── ziscus/                     # Cloudflare Worker 提问箱接口与 wrangler 配置
```

> 本地工具（`dev.bat`、`refresh-thumbnails.bat`、`local-only/` 桌面编辑器、`local-tools/` 历史导入脚本、`.env`、`*.lnk`）均已加入 `.gitignore`，不会提交到仓库。

## 日常使用命令

- **本地开发与编辑器**：
  - 双击 `编辑文章.lnk`：启动桌面版编辑器（`local-only/editor/desktop/.../bigthyblues-editor.exe`）
  - 双击 `dev.bat`：启动本地预览服务器（`http://127.0.0.1:4321`，支持编辑器草稿预览）
  - 双击 `refresh-thumbnails.bat`：全量清理并重新生成 `public/img/thumbs/gallery/` 缩略图
- **命令行构建与检查**：
  - `npm run check`：Astro + TypeScript 严格类型检查
  - `npm run build`：自动更新缩略图索引并构建 `dist/`
  - `npm run preview`：预览 `dist/` 构建产物
- **提问箱 Worker（Cloudflare）**：
  - `npm run ziscus:deploy`：部署 `ziscus/worker.ts`
  - `npm run ziscus:dashboard`：打开提问审核后台

## 日常维护速查

- **新增/编辑文章与画作**：使用桌面编辑器，或在 `src/content/posts/` 编辑 `.md`（含图或视频的文章会自动出现在 Gallery）。
- **新增问答**：在 `src/content/questions/` 新增 `.md`（按 `number` 倒序展示）。
- **修改角色介绍**：在 `src/content/characters/profiles/` 编辑 `.md`；注意若 `src/content/characters/Introductions code/` 下存在同名 HTML 文件，会优先使用该 HTML 片段。
- **修改页面样式**：全局字体/顶栏/Markdown 见 `src/styles/site.css`；各页面专属样式见对应 `home.css` / `posts-gallery.css` / `content-pages.css` / `questions.css`。
