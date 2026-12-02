(function () {
    'use strict';

    var nav = document.querySelector('.header-nav');
    if (!nav || document.getElementById('admin-write-btn')) return;

    var homeLink = document.querySelector('.logo a');
    var base = homeLink ? homeLink.href : (window.location.origin + '/');
    var button = document.createElement('a');
    button.id = 'admin-write-btn';
    button.className = 'admin-write-btn';
    button.href = new URL('admin/', base).href;
    button.textContent = '+ 写记录';
    button.hidden = true;
    nav.appendChild(button);

    function setVisible(visible) {
        button.hidden = !visible;
    }

    var cfg = window.COMMENTS_CONFIG || {};
    if (!cfg.url || !cfg.anonKey) return;

    function projectRef() {
        try {
            return new URL(cfg.url).hostname.split('.')[0];
        } catch (error) {
            return '';
        }
    }

    function getSession() {
        try {
            var raw = localStorage.getItem('sb-' + projectRef() + '-auth-token');
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            return null;
        }
    }

    function check() {
        var session = getSession();
        if (!session || !session.access_token || !session.user) {
            setVisible(false);
            return;
        }
        if (session.expires_at && Date.now() / 1000 > session.expires_at - 30) {
            setVisible(false);
            return;
        }

        fetch(cfg.url + '/rest/v1/profiles?select=is_admin&id=eq.' + encodeURIComponent(session.user.id), {
            headers: {
                apikey: cfg.anonKey,
                Authorization: 'Bearer ' + session.access_token,
                Accept: 'application/json'
            }
        })
            .then(function (res) { return res.ok ? res.json() : []; })
            .then(function (rows) {
                setVisible(!!(rows && rows[0] && rows[0].is_admin));
            })
            .catch(function () {
                setVisible(false);
            });
    }

    check();

    window.addEventListener('storage', function (event) {
        if (event.key && event.key.indexOf('sb-') === 0) check();
    });

    document.addEventListener('auth:changed', check);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) check();
    });
})();
