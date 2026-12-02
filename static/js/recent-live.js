(function () {
    'use strict';

    var cfg = window.COMMENTS_CONFIG || {};
    var section = document.getElementById('home-recent');
    if (!section || !cfg.url || !cfg.anonKey) return;

    var labels = {
        diary: '日记',
        daily: '日常',
        notes: '学习心得',
        ideas: '想法',
        travel: '旅行',
        gaming: '游戏',
        music: '音乐',
        'my-music': '我的音乐'
    };

    function api(path) {
        return fetch(cfg.url + '/rest/v1/' + path, {
            headers: {
                apikey: cfg.anonKey,
                Authorization: 'Bearer ' + cfg.anonKey,
                Accept: 'application/json'
            }
        }).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
        });
    }

    function formatDate(value) {
        var d = new Date(value);
        if (isNaN(d.getTime())) return '';
        return (d.getMonth() + 1) + '/' + d.getDate();
    }

    function makeItem(doc) {
        var item = document.createElement('a');
        item.className = 'recent-item';
        item.href = 'records/?id=' + encodeURIComponent(doc.id);
        item.dataset.sort = String(new Date(doc.created_at).getTime());

        var date = document.createElement('span');
        date.className = 'recent-date';
        date.textContent = formatDate(doc.created_at);

        var body = document.createElement('span');
        body.className = 'recent-body';
        var title = document.createElement('strong');
        title.className = 'recent-title';
        title.textContent = doc.title;
        var meta = document.createElement('span');
        meta.className = 'recent-meta';
        meta.textContent = (labels[doc.section] || doc.section) + (doc.excerpt ? ' · ' + doc.excerpt : '');
        body.appendChild(title);
        body.appendChild(meta);

        var arrow = document.createElement('span');
        arrow.className = 'recent-arrow';
        arrow.textContent = '→';

        item.appendChild(date);
        item.appendChild(body);
        item.appendChild(arrow);
        return item;
    }

    (async function boot() {
        try {
            var docs = await api('documents?select=id,section,title,excerpt,created_at&published=eq.true&order=created_at.desc&limit=3');
            if (!docs || !docs.length) return;

            var list = section.querySelector('.recent-list');
            var empty = section.querySelector('.recent-empty');
            var nodes = [];

            if (list) {
                Array.prototype.slice.call(list.querySelectorAll('.recent-item')).forEach(function (item) {
                    if (!item.dataset.sort && item.dataset.date) {
                        item.dataset.sort = String(new Date(item.dataset.date).getTime());
                    }
                    nodes.push(item);
                });
            }

            docs.forEach(function (doc) {
                nodes.push(makeItem(doc));
            });

            nodes.sort(function (a, b) {
                return Number(b.dataset.sort || 0) - Number(a.dataset.sort || 0);
            });
            nodes = nodes.slice(0, 3);

            if (!list) {
                list = document.createElement('div');
                list.className = 'recent-list';
                section.appendChild(list);
            }
            if (empty) empty.remove();
            list.innerHTML = '';
            nodes.forEach(function (item) {
                list.appendChild(item);
            });
        } catch (error) {
            // Keep the server-rendered recent list if Supabase is unavailable.
        }
    })();
})();
