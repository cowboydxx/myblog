# 疾风亦有归途

个人博客，使用 Hugo + PaperMod。

## 结构

- 日记：`content/diary/`
- 学习心得：`content/notes/`
- 音乐：`content/music/` + `data/music.yaml` + `static/music/`
- 背景图：`assets/images/bg-*.jpg`（CC 授权，来源见鸣谢页）

## 拉取

```bash
git clone https://github.com/cowboydxx/myblog.git
cd myblog
```

主题已经直接放在 `themes/PaperMod/`，**不需要再拉 Git 子模块**。
如果网络较慢，可以只拉最近一次提交：

```bash
git clone --depth 1 https://github.com/cowboydxx/myblog.git
```

如果只是看代码 / 本地预览，不拉音乐（体积会小很多）：

```bash
git clone --filter=blob:none --no-checkout --depth 1 https://github.com/cowboydxx/myblog.git
cd myblog
git sparse-checkout init --no-cone
git sparse-checkout set '/*' '!static/music/'
git checkout main
```

## 本地预览

```bash
hugo server
```

打开 http://localhost:1313/myblog/

## 写作后台

管理员登录 `/admin/` 后可以直接写文档、记录和上传图片，公开页在 `/records/`。
说明见 `docs/content-editor.md`。

## 发布

推送到 `main` 分支，GitHub Actions 自动构建并发布到 GitHub Pages。

音乐上传说明见 `docs/music-upload.md`。
