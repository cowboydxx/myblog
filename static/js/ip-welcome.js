(function () {
    'use strict';

    var el = document.getElementById('visitor-ip');
    if (!el) return;

    var cacheKey = 'jf-visitor-ip';
    try {
        var cached = sessionStorage.getItem(cacheKey);
        if (cached) {
            el.textContent = cached;
            return;
        }
    } catch (error) {}

    function validIP(value) {
        return /^[0-9a-fA-F:.]+$/.test(value) && value.length >= 3;
    }

    function fetchTimeout(url, ms) {
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, ms);
        return fetch(url, { cache: 'no-store', signal: controller.signal }).finally(function () {
            clearTimeout(timer);
        });
    }

    async function getIP() {
        try {
            var res = await fetchTimeout('https://myip.ipip.net', 3500);
            if (res.ok) {
                var text = await res.text();
                var match = text.match(/IP[：:]\s*([0-9a-fA-F:.]+)/i);
                if (match && validIP(match[1])) return match[1];
            }
        } catch (error) {}

        try {
            var res2 = await fetchTimeout('https://api.ip.sb/ip', 3500);
            if (res2.ok) {
                var text2 = (await res2.text()).trim();
                if (validIP(text2)) return text2;
            }
        } catch (error) {}

        try {
            var res3 = await fetchTimeout('https://ipwho.is/', 3500);
            if (res3.ok) {
                var data = await res3.json();
                if (data && validIP(data.ip || '')) return data.ip;
            }
        } catch (error) {}

        return '';
    }

    getIP().then(function (ip) {
        if (!ip) return;
        el.textContent = ip;
        try { sessionStorage.setItem(cacheKey, ip); } catch (error) {}
    });
})();
