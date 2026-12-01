(function () {
    'use strict';

    var box = document.getElementById('espn-news');
    if (!box) return;

    var API = 'https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=4';
    var CACHE_KEY = 'espn-live-v1';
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
                // Keep the server-rendered fallback news in place.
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
        if (!articles || !articles.length) return;

        var frag = document.createDocumentFragment();
        articles.slice(0, 4).forEach(function (a) {
            var web = a.links && a.links.web;
            var href = (web && (web.href || (web.self && web.self.href))) || '';
            var item = document.createElement('article');
            item.className = 'news-item';

            var image = a.images && a.images[0] && a.images[0].url;
            if (image) {
                var thumb = document.createElement('img');
                thumb.className = 'news-thumb';
                thumb.src = image;
                thumb.alt = '';
                thumb.loading = 'lazy';
                thumb.decoding = 'async';
                thumb.onerror = function () { this.style.display = 'none'; };
                item.appendChild(thumb);
            }

            var body = document.createElement('div');
            body.className = 'news-body';

            var meta = document.createElement('div');
            meta.className = 'news-meta';
            var time = document.createElement('span');
            time.className = 'news-time';
            time.textContent = fmt(a.published);
            meta.appendChild(time);
            var source = document.createElement('span');
            source.className = 'news-source';
            source.textContent = 'ESPN';
            meta.appendChild(source);
            body.appendChild(meta);

            var headline = a.headline || 'Untitled';
            if (href) {
                var link = document.createElement('a');
                link.className = 'news-title';
                link.href = href;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = headline;
                body.appendChild(link);
            } else {
                var title = document.createElement('h3');
                title.className = 'news-title';
                title.textContent = headline;
                body.appendChild(title);
            }

            if (a.description) {
                var desc = document.createElement('p');
                desc.className = 'news-desc';
                desc.textContent = a.description;
                body.appendChild(desc);
            }

            item.appendChild(body);
            frag.appendChild(item);
        });

        box.innerHTML = '';
        box.appendChild(frag);
        box.setAttribute('data-live', '1');
    }
})();
