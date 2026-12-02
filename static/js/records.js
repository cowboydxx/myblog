(function () {
    'use strict';

    var app = document.getElementById('records-app');
    if (!app) return;

    var cfg = window.COMMENTS_CONFIG || {};
    var listEl = document.getElementById('records-list');
    var filtersEl = document.getElementById('records-filters');
    var detailEl = document.getElementById('records-detail');

    var sections = [
        ['diary', '日记'],
        ['daily', '日常 PO'],
        ['notes', '学习心得'],
        ['ideas', '想法'],
        ['travel', '旅行'],
        ['gaming', '游戏'],
        ['music', '音乐'],
        ['my-music', '我的音乐']
    ];
    var labels = {};
    sections.forEach(function (item) { labels[item[0]] = item[1]; });

    var state = {
        docs: [],
        filter: 'all'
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

    function renderMarkdown(target, markdown) {
        if (window.marked && window.DOMPurify) {
            target.innerHTML = window.DOMPurify.sanitize(window.marked.parse(markdown || ''));
            target.querySelectorAll('a').forEach(function (a) {
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            });
            target.querySelectorAll('img').forEach(function (img) {
                img.loading = 'lazy';
            });
        } else {
            target.textContent = markdown || '';
            target.classList.add('records-plain');
        }
    }

    function renderFilters() {
        filtersEl.innerHTML = '';
        if (!state.docs.length) {
            filtersEl.hidden = true;
            return;
        }
        filtersEl.hidden = false;

        var counts = {};
        state.docs.forEach(function (doc) {
            counts[doc.section] = (counts[doc.section] || 0) + 1;
        });

        var all = document.createElement('button');
        all.type = 'button';
        all.className = 'records-filter' + (state.filter === 'all' ? ' is-active' : '');
        all.textContent = '全部 ' + state.docs.length;
        all.addEventListener('click', function () {
            state.filter = 'all';
            renderFilters();
            renderList();
        });
        filtersEl.appendChild(all);

        sections.forEach(function (item) {
            if (!counts[item[0]]) return;
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'records-filter' + (state.filter === item[0] ? ' is-active' : '');
            button.textContent = item[1] + ' ' + counts[item[0]];
            button.addEventListener('click', function () {
                state.filter = item[0];
                renderFilters();
                renderList();
            });
            filtersEl.appendChild(button);
        });
    }

    function renderList() {
        var docs = state.filter === 'all'
            ? state.docs
            : state.docs.filter(function (doc) { return doc.section === state.filter; });

        listEl.innerHTML = '';
        listEl.hidden = false;
        detailEl.hidden = true;
        filtersEl.hidden = !state.docs.length;

        if (!docs.length) {
            var empty = document.createElement('div');
            empty.className = 'records-empty';
            empty.textContent = state.docs.length ? '这个栏目还没有记录。' : '还没有发布记录。';
            listEl.appendChild(empty);
            return;
        }

        docs.forEach(function (doc) {
            var card = document.createElement('a');
            card.className = 'record-card';
            card.href = '?id=' + encodeURIComponent(doc.id);

            var kicker = document.createElement('span');
            kicker.className = 'record-kicker';
            kicker.textContent = (labels[doc.section] || doc.section) + ' · ' + formatDate(doc.created_at);

            var title = document.createElement('strong');
            title.className = 'record-title';
            title.textContent = doc.title;

            var excerpt = document.createElement('span');
            excerpt.className = 'record-excerpt';
            excerpt.textContent = doc.excerpt || '';

            var arrow = document.createElement('span');
            arrow.className = 'record-arrow';
            arrow.textContent = '→';

            card.appendChild(kicker);
            card.appendChild(title);
            if (doc.excerpt) card.appendChild(excerpt);
            card.appendChild(arrow);
            listEl.appendChild(card);
        });
    }

    async function showDetail(id) {
        listEl.hidden = true;
        filtersEl.hidden = true;
        detailEl.hidden = false;
        detailEl.innerHTML = '<div class="records-loading">加载中…</div>';

        try {
            var rows = await api('documents?select=*&id=eq.' + encodeURIComponent(id));
            var doc = rows && rows[0];
            if (!doc || !doc.published) throw new Error('not found');

            detailEl.innerHTML = '';
            var back = document.createElement('a');
            back.className = 'records-back';
            back.href = window.location.pathname;
            back.textContent = '← 返回记录';

            var kicker = document.createElement('span');
            kicker.className = 'record-kicker';
            kicker.textContent = (labels[doc.section] || doc.section) + ' · ' + formatDate(doc.created_at);

            var title = document.createElement('h1');
            title.className = 'records-title';
            title.textContent = doc.title;

            var meta = document.createElement('p');
            meta.className = 'records-meta';
            meta.textContent = '更新于 ' + new Date(doc.updated_at || doc.created_at).toLocaleString('zh-CN', { hour12: false });

            var content = document.createElement('div');
            content.className = 'post-content records-content';
            renderMarkdown(content, doc.content);

            detailEl.appendChild(back);
            detailEl.appendChild(kicker);
            detailEl.appendChild(title);
            detailEl.appendChild(meta);
            detailEl.appendChild(content);
            document.title = doc.title + ' | 记录';
        } catch (error) {
            detailEl.innerHTML = '';
            var message = document.createElement('div');
            message.className = 'records-empty';
            message.textContent = '这条记录不存在，或者还没有发布。';
            detailEl.appendChild(message);
        }
    }

    (async function boot() {
        if (!cfg.url || !cfg.anonKey) {
            listEl.textContent = '记录功能还没有配置好。';
            return;
        }

        var id = new URLSearchParams(window.location.search).get('id');
        if (id) {
            await showDetail(id);
            return;
        }

        try {
            state.docs = await api('documents?select=id,section,title,excerpt,created_at&published=eq.true&order=created_at.desc');
            renderFilters();
            renderList();
        } catch (error) {
            listEl.innerHTML = '';
            var message = document.createElement('div');
            message.className = 'records-empty';
            message.textContent = '记录加载失败，稍后再试。';
            listEl.appendChild(message);
        }
    })();
})();
