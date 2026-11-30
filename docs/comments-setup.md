# 评论区设置（giscus）

评论使用 [giscus](https://giscus.app/)，访客用 GitHub 账号登录后即可评论，数据存在仓库的 Discussions 里。

## 开通步骤

1. **开启 Discussions**
   打开 `https://github.com/cowboydxx/myblog/settings`，在 Features 里勾选 **Discussions**，点 **Set up discussions**。

2. **安装 giscus App**
   打开 `https://github.com/apps/giscus/installations/new`，选择 **Only select repositories**，勾选 `myblog`，点 Install。

3. **填分类 ID**
   打开 `https://giscus.app/zh-CN`，填入仓库 `cowboydxx/myblog`，分类选 **Announcements**，页面会生成 `data-category-id`。
   把那个值填到 `hugo.toml` 的：

   ```toml
   [params.giscus]
     categoryId = "..."
   ```

4. 提交推送，评论区就会加载。

在填好之前，文章页和留言板会显示「评论区正在接入 GitHub 登录」的占位提示。

## 说明

- 评论会创建在仓库的 Discussions 里，不在网页数据库。
- 访客必须登录 GitHub 才能评论，能有效挡掉大部分垃圾评论。
- 分类建议用 **Announcements**（只有维护者能发帖，giscus 例外），可以防止别人直接开讨论刷屏。
