# 上传音乐

音乐文件放在 `static/music/`，歌曲信息写在 `data/music.yaml`。

## 方法一：GitHub 网页上传（不用装 Git）

1. 打开仓库 `https://github.com/cowboydxx/myblog`
2. 进入 `static/music/` 目录
3. 点 **Add file → Upload files**，把 MP3 拖进去
   - 文件名用英文、数字和短横线，例如 `first-song.mp3`
   - 不要用中文和空格
4. 打开 `data/music.yaml`，点右上角铅笔图标编辑，把 `tracks: []` 改成：

```yaml
tracks:
  - title: "第一首歌"
    artist: "疾风亦有归途"
    file: "music/first-song.mp3"
    note: "2026-12-01"
```

5. 点 **Commit changes**，等 GitHub Actions 跑完（约 1 分钟），刷新 `/music/` 就能看到播放器。

## 方法二：本地

1. 把文件复制到 `static/music/`
2. 编辑 `data/music.yaml`，加一条记录
3. 提交推送：

```bash
git add .
git commit -m "add music"
git push
```

## 注意

- 单个文件建议控制在 20MB 以内。GitHub 单文件上限 100MB，GitHub Pages 站点总量 1GB。
- 文件名只用英文、数字和短横线，避免中文和空格。
- 以后要做无损音质或大文件，建议把音频放到对象存储（Cloudflare R2、Backblaze B2 等），页面里只放外链。
- 一条记录对应一个文件，`file` 字段写 `music/文件名.mp3`。
