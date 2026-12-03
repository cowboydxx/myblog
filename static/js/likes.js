(function () {
    'use strict';

    var cfg = window.COMMENTS_CONFIG || {};
    var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-like-key]'));
    if (!buttons.length || !cfg.url || !cfg.anonKey) return;

    var headers = {
        apikey: cfg.anonKey,
        Authorization: 'Bearer ' + cfg.anonKey,
        Accept: 'application/json'
    };

    function storageKey(key) {
        return 'jf-like:' + key;
    }

    function setLiked(button, liked) {
        button.classList.toggle('is-liked', liked);
        button.disabled = liked;
        button.setAttribute('aria-pressed', liked ? 'true' : 'false');
        var label = button.querySelector('.like-label');
        if (label) label.textContent = liked ? '已赞' : '点赞';
    }

    function setCount(button, count) {
        var el = button.querySelector('[data-like-count]');
        if (el) el.textContent = String(count);
    }

    async function loadCount(button, key) {
        try {
            var res = await fetch(cfg.url + '/rest/v1/page_likes?select=count&page_key=eq.' + encodeURIComponent(key), { headers: headers });
            if (!res.ok) return;
            var rows = await res.json();
            var count = rows && rows[0] ? Number(rows[0].count) : 0;
            setCount(button, Number.isFinite(count) ? count : 0);
        } catch (error) {
            // Keep the button usable even if the count request fails.
        }
    }

    async function addLike(button, key) {
        try {
            var res = await fetch(cfg.url + '/rest/v1/rpc/add_like', {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
                body: JSON.stringify({ p_page_key: key })
            });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            var count = await res.json();
            setCount(button, Number(count) || 0);
            try { localStorage.setItem(storageKey(key), '1'); } catch (error) {}
            setLiked(button, true);
        } catch (error) {
            button.disabled = false;
        }
    }

    buttons.forEach(function (button) {
        var key = button.getAttribute('data-like-key');
        if (!key) return;

        var liked = false;
        try { liked = localStorage.getItem(storageKey(key)) === '1'; } catch (error) {}
        if (liked) setLiked(button, true);

        loadCount(button, key);

        button.addEventListener('click', function () {
            if (button.disabled) return;
            button.disabled = true;
            addLike(button, key);
        });
    });
})();
