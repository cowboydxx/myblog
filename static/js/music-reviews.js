(function () {
    'use strict';

    var blocks = Array.prototype.slice.call(document.querySelectorAll('.track-review[data-review-key]'));
    if (!blocks.length) return;

    var cfg = window.COMMENTS_CONFIG || {};
    var client = window.__commentsClient;

    if (!client) {
        if (!cfg.url || !cfg.anonKey || !window.supabase) return;
        client = window.supabase.createClient(cfg.url, cfg.anonKey);
    }

    var keys = blocks.map(function (block) {
        return block.getAttribute('data-review-key');
    });

    var state = {
        reviews: {},
        user: null,
        isAdmin: false
    };

    function formatDate(value) {
        var d = new Date(value);
        if (isNaN(d.getTime())) return '';
        return (d.getMonth() + 1) + '/' + d.getDate();
    }

    async function loadAuth() {
        try {
            var sessionRes = await client.auth.getSession();
            state.user = sessionRes.data && sessionRes.data.session ? sessionRes.data.session.user : null;
            if (!state.user) return;
            var profile = await client.from('profiles').select('is_admin').eq('id', state.user.id).maybeSingle();
            state.isAdmin = !!(profile.data && profile.data.is_admin);
        } catch (error) {
            state.isAdmin = false;
        }
    }

    async function loadReviews() {
        var res = await client
            .from('comments')
            .select('id, page_key, content, parent_id, created_at, author:profiles(display_name, avatar_url, is_admin)')
            .in('page_key', keys)
            .order('created_at', { ascending: true });

        if (res.error) return;

        var map = {};
        (res.data || []).forEach(function (comment) {
            if (!comment.parent_id && comment.author && comment.author.is_admin) {
                map[comment.page_key] = comment;
            }
        });
        state.reviews = map;
        blocks.forEach(function (block) {
            renderBlock(block, map[block.getAttribute('data-review-key')] || null);
        });
    }

    function renderBlock(block, review) {
        var text = block.querySelector('[data-review-text]');
        var date = block.querySelector('[data-review-date]');
        var oldActions = block.querySelector('.track-review-actions');
        if (oldActions) oldActions.remove();

        if (!review) {
            if (text) text.textContent = '好吧，我还没评价到这首歌';
            if (date) date.textContent = '';
            return;
        }

        if (text) text.textContent = review.content;
        if (date) date.textContent = ' · ' + formatDate(review.created_at);

        if (!state.isAdmin) return;

        var actions = document.createElement('div');
        actions.className = 'track-review-actions';

        var edit = document.createElement('button');
        edit.type = 'button';
        edit.textContent = '编辑评价';
        edit.addEventListener('click', function () { editReview(review); });

        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'track-review-delete';
        del.textContent = '删除';
        del.addEventListener('click', function () { deleteReview(review); });

        actions.appendChild(edit);
        actions.appendChild(del);
        block.appendChild(actions);
    }

    async function editReview(review) {
        var next = window.prompt('编辑评价', review.content);
        if (next === null) return;
        next = next.trim();
        if (!next || next === review.content) return;
        var res = await client.from('comments').update({ content: next }).eq('id', review.id);
        if (res.error) {
            window.alert(res.error.message);
            return;
        }
        document.dispatchEvent(new CustomEvent('comments:refresh'));
        await loadReviews();
    }

    async function deleteReview(review) {
        if (!window.confirm('确定删除这条置顶评价？')) return;
        var res = await client.from('comments').delete().eq('id', review.id);
        if (res.error) {
            window.alert(res.error.message);
            return;
        }
        document.dispatchEvent(new CustomEvent('comments:refresh'));
        await loadReviews();
    }

    document.addEventListener('comments:updated', function () {
        loadReviews();
    });

    client.auth.onAuthStateChange(function () {
        loadAuth().then(loadReviews);
    });

    (async function boot() {
        await loadAuth();
        await loadReviews();
    })();
})();
