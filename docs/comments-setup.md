# 评论系统（Supabase）

评论用 Supabase：邮箱注册、可选 GitHub 登录/绑定、按歌曲分开的评论区、留言板。

## 1. 建项目

打开 `https://supabase.com`，注册并 **New project**，免费版够用。等数据库初始化完成。

## 2. 建表

进入 **SQL Editor → New query**，把 `docs/supabase-comments.sql` 的内容整段粘贴进去，点 **Run**。

## 3. 登录方式

- **邮箱注册**：Authentication → Providers → Email，默认开启。
  - 想注册后直接评论：Authentication → Sign In / Providers → Email，关闭 **Confirm email**。
  - 保留确认也可以，新用户注册后要去邮箱点确认链接。
- **GitHub（可选）**：
  1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App
     - Homepage URL：`https://cowboydxx.github.io/myblog/`
     - Authorization callback URL：`https://<project-ref>.supabase.co/auth/v1/callback`
  2. 把 Client ID / Client Secret 填到 Supabase → Authentication → Providers → GitHub，启用。
- **回调地址**：Authentication → URL Configuration
  - Site URL：`https://cowboydxx.github.io/myblog/`
  - Redirect URLs 加上 `https://cowboydxx.github.io/myblog/**`
  - 以后绑定 `is-a.dev` 域名，再把新域名加进去。

## 4. 填 key

Project Settings → API：

- **Project URL**，例如 `https://abcd.supabase.co`
- **anon public** key

填到 `static/js/comments-config.js`：

```js
window.COMMENTS_CONFIG = {
  url: "https://abcd.supabase.co",
  anonKey: "eyJ..."
};
```

推送后，音乐页和留言板的评论区就会加载。

## 5. 管理评论

- Table Editor → `comments`：删除违规评论、修改内容。
- Table Editor → `profiles`：查看注册用户和规则同意时间。
- 普通用户只能改/删自己的评论，RLS 已经限制好。

## 说明

- `anon` key 是公开的，安全靠 RLS；**不要把 `service_role` key 放到前端**。
- 评论只存纯文本，前端用 `textContent` 渲染，避免 XSS。
- 新用户第一次发言前会弹规则确认，同意后记在浏览器 localStorage 和 `profiles.rules_accepted_at`。
- 每首歌的评论区 key 是 `music:<文件路径>`，留言板是 `page:guestbook.md`。
