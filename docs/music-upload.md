# 上传音乐

首页播放器会播放 `data/music.yaml` 里的第一首，音乐页会列出全部。

## 文件放哪

- **歌曲**：`static/music/`，MP3 格式（浏览器原生解码），建议 128–320kbps。
- **封面**：`static/images/covers/`，方形 JPG/PNG，建议 800×800，文件名用英文。

## 添加一首歌

1. 把 MP3 放进 `static/music/`，例如 `static/music/song-one.mp3`
2. 把封面放进 `static/images/covers/`，例如 `static/images/covers/song-one.jpg`
3. 编辑 `data/music.yaml`：

```yaml
tracks:
  - title: "歌名"
    artist: "歌手"
    file: "music/song-one.mp3"
    cover: "images/covers/song-one.jpg"
    note: "2026-12-01"
```

4. 提交推送，Actions 跑完后刷新首页 / 音乐页。

## GitHub 网页上传（不用本地 Git）

1. 打开 `https://github.com/cowboydxx/myblog/tree/main/static/music`，点 **Add file → Upload files** 上传 MP3。
2. 打开 `https://github.com/cowboydxx/myblog/tree/main/static/images/covers`，上传封面。
3. 打开 `https://github.com/cowboydxx/myblog/edit/main/data/music.yaml`，按上面的格式加一条。
4. 点 **Commit changes**，等一分钟。

## 注意

- 只在个人站点放自己有权分享的音乐。公开分享别人的歌要注意版权，建议放试听片段或外链。
- 单个文件建议 20MB 以内，GitHub 单文件上限 100MB。
- 文件名用英文、数字、短横线。
- 不填 `cover` 会显示默认的音符封面。
- 想换首页播放的那首，调整 `tracks` 里的顺序即可，第一条就是首页播放器。
- 每首歌的置顶评价默认是「好吧，我还没评价到这首歌」。想改的话，在对应歌曲下加：

```yaml
    review: "这首歌的想法……"
```

- 评论系统需要在 `static/js/comments-config.js` 填 Supabase 的 URL 和 anon key，见 `docs/comments-setup.md`。
