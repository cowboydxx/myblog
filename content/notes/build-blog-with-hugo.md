---
title: "用 Hugo + GitHub Pages 搭一个静态博客"
date: 2026-11-30T10:00:00+08:00
draft: false
tags: ["Hugo", "GitHub Pages"]
categories: ["折腾"]
summary: "记录这次从零搭博客的过程，以及踩过的坑。"
---

这个博客是用 Hugo 生成、托管在 GitHub Pages 上的，整套方案零成本。

## 技术栈

- **Hugo**：Go 写的静态站点生成器，构建一次不到一秒
- **PaperMod**：简洁的主题，支持深色模式
- **GitHub Actions**：推送到 main 分支后自动构建、发布
- **is-a.dev**：免费的开发者子域名

## 本地写作流程

新建文章：

```bash
hugo new content notes/my-post.md
```

本地预览：

```bash
hugo server -D
```

改完推送到 GitHub，剩下的交给 Actions。

## 踩过的坑

1. 主题用 git submodule 引入，Actions 里 checkout 必须加 `submodules: recursive`，否则构建出来没有样式。
2. 项目页的地址带仓库名，`baseURL` 要用 `https://用户名.github.io/仓库名/`，不然 CSS 和图片会 404。
3. `hugo server` 运行时不要再跑 `hugo` 构建，两个进程会抢锁。

后面会继续记录折腾过程。
