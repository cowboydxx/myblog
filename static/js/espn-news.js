(function () {
    'use strict';

    var box = document.getElementById('espn-news');
    if (!box) return;

    var API = 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=4';
    var CACHE_KEY = 'espn-news-v1';
    var CACHE_TTL = 5 * 60 * 1000;
    var cached = null;

    try {
        cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    } catch (e) {}

    if (cached && cached.time && Date.now() - cached.time < CACHE_TTL) {
        render(cached.articles || []);
    } else {
        fetch(API, { headers: { Accept: 'application/json' } })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (data) {
                var articles = (data.articles || []).slice(0, 4);
                render(articles);
                try {
                    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), articles: articles }));
                } catch (e) {}
            })
            .catch(function () {
                box.innerHTML = '<div class="news-error">暂时加载不到 ESPN 新闻，稍后再试。</div>';
            });
    }

    function fmt(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        var diff = (Date.now() - d.getTime()) / 60000;
        if (diff < 60) return Math.max(1, Math.round(diff)) + ' 分钟前';
        if (diff < 24 * 60) return Math.round(diff / 60) + ' 小时前';
        return (d.getMonth() + 1) + '/' + d.getDate();
    }

    function render(articles) {
        box.innerHTML = '';
        if (!articles || !articles.length) {
            box.innerHTML = '<div class="news-error">暂时没有新闻。</div>';
            return;
        }
        articles.forEach(function (a) {
            var web = a.links && a.links.web;
            var href = (web && (web.href || (web.self && web.self.href))) || '#';
            var item = document.createElement('a');
            item.className = 'news-item';
            item.href = href;
            item.target = '_blank';
            item.rel = 'noopener noreferrer';

            var image = a.images && a.images[0] && a.images[0].url;
            if (image) {
                var thumb = document.createElement('img');
                thumb.className = 'news-thumb';
                thumb.src = image;
                thumb.alt = '';
                thumb.loading = 'lazy';
                thumb.onerror = function () { this.style.display = 'none'; };
                item.appendChild(thumb);
            }

            var time = document.createElement('span');
            time.className = 'news-time';
            time.textContent = fmt(a.published);
            item.appendChild(time);

            var title = document.createElement('span');
            title.className = 'news-title';
            title.textContent = a.headline || 'Untitled';
            item.appendChild(title);

            var source = document.createElement('span');
            source.className = 'news-source';
            source.textContent = 'ESPN';
            item.appendChild(source);

            box.appendChild(item);
        });
    }
})();
