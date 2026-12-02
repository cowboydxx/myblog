(function () {
    'use strict';

    var cfg = window.COMMENTS_CONFIG || {};
    var apps = Array.prototype.slice.call(document.querySelectorAll('.comments-app'));
    if (!apps.length) return;

    if (!cfg.url || !cfg.anonKey || !window.supabase) {
        apps.forEach(function (app) {
            app.innerHTML = '<div class="cm-placeholder">评论系统还没配置好。站长填好 Supabase 的 URL 和 anon key 之后，这里就能用了。</div>';
        });
        return;
    }

    var client = window.supabase.createClient(cfg.url, cfg.anonKey);
    window.__commentsClient = client;
    var RULES_KEY = 'cm-rules-v1';
    var appStates = apps.map(function (app) {
        return {
            el: app,
            pageKey: app.getAttribute('data-page-key') || ('page:' + window.location.pathname),
            pinAdminReview: app.getAttribute('data-pin-admin-review') === '1',
            comments: [],
            loading: true,
            error: '',
            replyTo: null,
            replyName: ''
        };
    });

    var session = null;
    var user = null;
    var profile = null;
    var authModal = null;
    var rulesModal = null;
    var rulesResolve = null;
    var authMode = 'login';
    var authForm = null;
    var authMsg = null;
    var authSubmit = null;
    var nameField = null;

    function el(tag, cls, text) {
        var node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    function clear(node) {
        while (node.firstChild) node.removeChild(node.firstChild);
    }

    function displayName() {
        if (profile && profile.display_name) return profile.display_name;
        if (user && user.email) return user.email.split('@')[0];
        return '游客';
    }

    function hasGitHub() {
        return !!(user && user.identities && user.identities.some(function (identity) {
            return identity.provider === 'github';
        }));
    }

    function fmtTime(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        var diff = (Date.now() - d.getTime()) / 1000;
        if (diff < 60) return '刚刚';
        if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
        if (diff < 86400) return Math.floor(diff / 3600) + ' 小时前';
        if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' 天前';
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function openModal(modal) {
        modal.hidden = false;
        document.documentElement.classList.add('cm-modal-open');
    }

    function closeModal(modal) {
        modal.hidden = true;
        document.documentElement.classList.remove('cm-modal-open');
    }

    function buildRulesModal() {
        rulesModal = el('div', 'cm-modal');
        rulesModal.hidden = true;
        rulesModal.innerHTML =
            '<div class="cm-modal-card">' +
                '<h2 class="cm-modal-title">发言前请确认</h2>' +
                '<p class="cm-rules-text">请文明发言，并遵守您所在的国家或者地区的相关法律，违反规定的评论都会被删除。</p>' +
                '<div class="cm-rules-actions">' +
                    '<button type="button" class="cm-btn cm-btn-primary" data-agree="1">我同意</button>' +
                    '<button type="button" class="cm-btn cm-btn-ghost" data-agree="0">我不同意</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(rulesModal);

        rulesModal.querySelectorAll('[data-agree]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var agree = btn.getAttribute('data-agree') === '1';
                closeModal(rulesModal);
                if (agree) {
                    try { localStorage.setItem(RULES_KEY, '1'); } catch (e) {}
                    if (user) {
                        client.from('profiles').update({ rules_accepted_at: new Date().toISOString() }).eq('id', user.id).then(function () {});
                    }
                }
                if (rulesResolve) {
                    rulesResolve(agree);
                    rulesResolve = null;
                }
            });
        });
    }

    function buildAuthModal() {
        authModal = el('div', 'cm-modal');
        authModal.hidden = true;
        authModal.innerHTML =
            '<div class="cm-modal-card">' +
                '<button type="button" class="cm-modal-close" aria-label="关闭">×</button>' +
                '<h2 class="cm-modal-title">登录 / 注册</h2>' +
                '<div class="cm-tabs">' +
                    '<button type="button" class="cm-tab is-active" data-mode="login">登录</button>' +
                    '<button type="button" class="cm-tab" data-mode="signup">注册</button>' +
                '</div>' +
                '<form class="cm-auth-form">' +
                    '<label class="cm-field cm-field-name" hidden><span>用户名</span><input name="display_name" type="text" maxlength="40" autocomplete="nickname"></label>' +
                    '<label class="cm-field"><span>邮箱</span><input name="email" type="email" required autocomplete="email"></label>' +
                    '<label class="cm-field"><span>密码</span><input name="password" type="password" required minlength="6" autocomplete="current-password"></label>' +
                    '<button class="cm-btn cm-btn-primary" type="submit">登录</button>' +
                    '<p class="cm-msg"></p>' +
                '</form>' +
                '<div class="cm-divider"><span>或</span></div>' +
                '<button type="button" class="cm-btn cm-btn-ghost cm-github">使用 GitHub 登录</button>' +
                '<p class="cm-hint">注册需要用户名、邮箱和密码。不强制绑定 GitHub，登录后可以在评论框上方绑定。</p>' +
            '</div>';
        document.body.appendChild(authModal);

        authForm = authModal.querySelector('.cm-auth-form');
        authMsg = authModal.querySelector('.cm-msg');
        authSubmit = authForm.querySelector('button[type="submit"]');
        nameField = authModal.querySelector('.cm-field-name');

        authModal.querySelectorAll('.cm-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                setAuthMode(tab.getAttribute('data-mode'));
            });
        });
        authModal.querySelector('.cm-modal-close').addEventListener('click', function () {
            closeModal(authModal);
        });
        authModal.addEventListener('click', function (e) {
            if (e.target === authModal) closeModal(authModal);
        });

        authForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            var fd = new FormData(authForm);
            var email = (fd.get('email') || '').trim();
            var password = fd.get('password') || '';
            var name = (fd.get('display_name') || '').trim();
            if (!email || !password) {
                authMsg.textContent = '请填写邮箱和密码。';
                return;
            }
            if (authMode === 'signup' && !name) {
                authMsg.textContent = '请填写用户名。';
                return;
            }
            authSubmit.disabled = true;
            authMsg.textContent = '';
            try {
                if (authMode === 'signup') {
                    var signUp = await client.auth.signUp({
                        email: email,
                        password: password,
                        options: {
                            data: { display_name: name },
                            emailRedirectTo: window.location.href
                        }
                    });
                    if (signUp.error) throw signUp.error;
                    if (signUp.data.session) {
                        closeModal(authModal);
                        await refreshAuth();
                    } else {
                        authMsg.textContent = '注册成功，请去邮箱确认后再登录。';
                    }
                } else {
                    var signIn = await client.auth.signInWithPassword({ email: email, password: password });
                    if (signIn.error) throw signIn.error;
                    closeModal(authModal);
                    await refreshAuth();
                }
            } catch (err) {
                authMsg.textContent = err.message || '出错了，请稍后再试。';
            } finally {
                authSubmit.disabled = false;
            }
        });

        authModal.querySelector('.cm-github').addEventListener('click', async function () {
            authMsg.textContent = '';
            try {
                if (user) {
                    await client.auth.linkIdentity({ provider: 'github', options: { redirectTo: window.location.href } });
                } else {
                    await client.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: window.location.href } });
                }
            } catch (err) {
                authMsg.textContent = 'GitHub 登录还没开通，或配置有误。';
            }
        });
    }

    function setAuthMode(mode) {
        authMode = mode;
        authModal.querySelectorAll('.cm-tab').forEach(function (tab) {
            tab.classList.toggle('is-active', tab.getAttribute('data-mode') === mode);
        });
        var nameInput = authForm.querySelector('input[name="display_name"]');
        nameField.hidden = mode !== 'signup';
        nameInput.required = mode === 'signup';
        authSubmit.textContent = mode === 'signup' ? '注册' : '登录';
        authForm.querySelector('input[name="password"]').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
        authMsg.textContent = '';
    }

    function openAuth(mode) {
        setAuthMode(mode || 'login');
        authForm.reset();
        authMsg.textContent = '';
        openModal(authModal);
        setTimeout(function () {
            var input = authForm.querySelector('input[name="email"]');
            if (input) input.focus();
        }, 80);
    }

    async function refreshAuth() {
        try {
            var res = await client.auth.getSession();
            session = res.data.session || null;
            user = session ? session.user : null;
            profile = null;
            if (user) {
                var p = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
                if (p.data) {
                    profile = p.data;
                } else {
                    var fallback = (user.email || '游客').split('@')[0];
                    var ins = await client.from('profiles').insert({ id: user.id, display_name: fallback });
                    profile = ins.error ? { display_name: fallback } : { id: user.id, display_name: fallback };
                }
            }
        } catch (e) {
            // ignore auth errors
        }
        renderAll();
        document.dispatchEvent(new CustomEvent('auth:changed'));
    }

    function ensureRules() {
        if (localStorage.getItem(RULES_KEY) === '1') return Promise.resolve(true);
        return new Promise(function (resolve) {
            rulesResolve = resolve;
            openModal(rulesModal);
        });
    }

    async function bindGitHub() {
        try {
            await client.auth.linkIdentity({ provider: 'github', options: { redirectTo: window.location.href } });
        } catch (e) {
            alert('GitHub 绑定还没开通，或配置有误。');
        }
    }

    async function adminEdit(c) {
        var next = prompt('编辑这条评论', c.content);
        if (next === null) return;
        next = next.trim();
        if (!next || next === c.content) return;
        var res = await client.from('comments').update({ content: next }).eq('id', c.id);
        if (res.error) {
            alert(res.error.message);
            return;
        }
        await loadAll();
    }

    async function adminDelete(c) {
        if (!confirm('确定删除这条评论？')) return;
        var res = await client.from('comments').delete().eq('id', c.id);
        if (res.error) {
            alert(res.error.message);
            return;
        }
        await loadAll();
    }

    async function loadAll() {
        var keys = appStates.map(function (s) { return s.pageKey; });
        var res = await client.from('comments')
            .select('*, author:profiles(display_name, avatar_url, is_admin)')
            .in('page_key', keys)
            .order('created_at', { ascending: true });
        if (res.error) {
            appStates.forEach(function (s) {
                s.loading = false;
                s.error = res.error.message;
            });
            renderAll();
            return;
        }
        var map = {};
        (res.data || []).forEach(function (c) {
            if (!map[c.page_key]) map[c.page_key] = [];
            map[c.page_key].push(c);
        });
        appStates.forEach(function (s) {
            s.comments = map[s.pageKey] || [];
            s.loading = false;
            s.error = '';
        });
        renderAll();
        document.dispatchEvent(new CustomEvent('comments:updated'));
    }

    function renderAll() {
        appStates.forEach(renderApp);
    }

    function pinnedReview(s) {
        if (!s.pinAdminReview) return null;
        var roots = s.comments.filter(function (c) {
            return !c.parent_id && c.author && c.author.is_admin;
        });
        var pinned = roots.length ? roots[roots.length - 1] : null;
        if (!pinned) return null;
        // If people replied to the pinned review, keep it in the thread so replies stay visible.
        var hasChildren = s.comments.some(function (c) { return c.parent_id === pinned.id; });
        return hasChildren ? null : pinned;
    }

    function renderApp(s) {
        var root = s.el;
        clear(root);
        var pinned = pinnedReview(s);
        var visibleCount = s.comments.length - (pinned ? 1 : 0);

        var toolbar = el('div', 'cm-toolbar');
        toolbar.appendChild(el('span', 'cm-count', visibleCount ? (visibleCount + ' 条评论') : '还没有评论'));

        if (user) {
            var who = el('span', 'cm-who');
            who.appendChild(document.createTextNode('以 '));
            who.appendChild(el('strong', null, displayName()));
            who.appendChild(document.createTextNode(' 的身份'));
            toolbar.appendChild(who);

            if (hasGitHub()) {
                toolbar.appendChild(el('span', 'cm-badge', 'GitHub'));
            } else {
                var bind = el('button', 'cm-link', '绑定 GitHub');
                bind.type = 'button';
                bind.addEventListener('click', bindGitHub);
                toolbar.appendChild(bind);
            }

            if (profile && profile.is_admin) {
                toolbar.appendChild(el('span', 'cm-badge cm-badge-admin', '管理员'));
            }

            var out = el('button', 'cm-link', '退出');
            out.type = 'button';
            out.addEventListener('click', function () { client.auth.signOut(); });
            toolbar.appendChild(out);
        } else {
            var login = el('button', 'cm-link', '登录 / 注册');
            login.type = 'button';
            login.addEventListener('click', function () { openAuth('login'); });
            toolbar.appendChild(login);
        }
        root.appendChild(toolbar);

        if (s.loading) {
            root.appendChild(el('div', 'cm-loading', '加载评论中…'));
            return;
        }
        if (s.error) {
            root.appendChild(el('div', 'cm-error', '评论加载失败：' + s.error));
            return;
        }

        if (user) {
            var form = el('form', 'cm-form');
            var ta = el('textarea', 'cm-textarea');
            ta.maxLength = 2000;
            ta.required = true;
            ta.placeholder = s.replyTo ? ('回复 @' + s.replyName + '…') : '说点什么…';
            form.appendChild(ta);

            var actions = el('div', 'cm-form-actions');
            if (s.replyTo) {
                actions.appendChild(el('span', 'cm-reply-hint', '回复 @' + s.replyName));
                var cancel = el('button', 'cm-link', '取消');
                cancel.type = 'button';
                cancel.addEventListener('click', function () {
                    s.replyTo = null;
                    s.replyName = '';
                    renderApp(s);
                });
                actions.appendChild(cancel);
            }
            var submitBtn = el('button', 'cm-btn cm-btn-primary', s.replyTo ? '回复' : '发表评论');
            submitBtn.type = 'submit';
            actions.appendChild(submitBtn);
            form.appendChild(actions);

            var msg = el('p', 'cm-msg');
            form.appendChild(msg);

            form.addEventListener('submit', async function (e) {
                e.preventDefault();
                var text = ta.value.trim();
                if (!text) return;
                var wasReply = !!s.replyTo;
                submitBtn.disabled = true;
                msg.textContent = '';
                var ok = await ensureRules();
                if (!ok) {
                    submitBtn.disabled = false;
                    msg.textContent = '需要同意规定后才能评论。';
                    return;
                }
                var insert = await client.from('comments').insert({
                    page_key: s.pageKey,
                    user_id: user.id,
                    parent_id: s.replyTo || null,
                    content: text
                });
                submitBtn.disabled = false;
                if (insert.error) {
                    msg.textContent = insert.error.message;
                    return;
                }

                if (!wasReply && profile && profile.is_admin && s.pinAdminReview) {
                    var reviewBlock = document.querySelector('.track-review[data-review-key="' + s.pageKey + '"]');
                    if (reviewBlock) {
                        var reviewText = reviewBlock.querySelector('[data-review-text]');
                        if (reviewText) reviewText.textContent = text;
                        var reviewDate = reviewBlock.querySelector('[data-review-date]');
                        if (reviewDate) {
                            var now = new Date();
                            reviewDate.textContent = ' · ' + (now.getMonth() + 1) + '/' + now.getDate();
                        }
                    }
                }

                ta.value = '';
                s.replyTo = null;
                s.replyName = '';
                await loadAll();
            });
            root.appendChild(form);
        } else {
            var prompt = el('div', 'cm-login-prompt');
            prompt.appendChild(el('p', null, '登录或注册后即可评论，不强制绑定 GitHub。'));
            var promptBtn = el('button', 'cm-btn cm-btn-primary', '登录 / 注册');
            promptBtn.type = 'button';
            promptBtn.addEventListener('click', function () { openAuth('login'); });
            prompt.appendChild(promptBtn);
            root.appendChild(prompt);
        }

        var list = el('div', 'cm-list');
        var roots = s.comments.filter(function (c) {
            return !c.parent_id && (!pinned || c.id !== pinned.id);
        });
        if (!roots.length) {
            list.appendChild(el('div', 'cm-empty', '还没有评论，来抢个沙发。'));
        } else {
            roots.forEach(function (c) { list.appendChild(renderComment(s, c, 0)); });
        }
        root.appendChild(list);
    }

    function renderComment(s, c, depth) {
        var item = el('div', 'cm-item' + (depth ? ' cm-child' : ''));
        var head = el('div', 'cm-item-head');
        var author = c.author || {};
        var name = author.display_name || '已注销用户';

        if (author.avatar_url) {
            var img = el('img', 'cm-avatar');
            img.src = author.avatar_url;
            img.alt = name;
            img.loading = 'lazy';
            head.appendChild(img);
        } else {
            head.appendChild(el('span', 'cm-avatar cm-avatar-fallback', name.charAt(0)));
        }

        var meta = el('div', 'cm-meta');
        meta.appendChild(el('strong', 'cm-name', name));
        meta.appendChild(el('span', 'cm-time', fmtTime(c.created_at)));
        head.appendChild(meta);
        item.appendChild(head);
        item.appendChild(el('p', 'cm-content', c.content));

        var actions = el('div', 'cm-actions');
        if (user) {
            var reply = el('button', 'cm-link', '回复');
            reply.type = 'button';
            reply.addEventListener('click', function () {
                s.replyTo = c.id;
                s.replyName = name;
                renderApp(s);
            });
            actions.appendChild(reply);

            if (profile && profile.is_admin) {
                var edit = el('button', 'cm-link', '编辑');
                edit.type = 'button';
                edit.addEventListener('click', function () { adminEdit(c); });
                actions.appendChild(edit);

                var del = el('button', 'cm-link cm-delete', '删除');
                del.type = 'button';
                del.addEventListener('click', function () { adminDelete(c); });
                actions.appendChild(del);
            }
        }
        item.appendChild(actions);

        var children = s.comments.filter(function (x) { return x.parent_id === c.id; });
        if (children.length) {
            var wrap = el('div', 'cm-children');
            children.forEach(function (child) {
                wrap.appendChild(renderComment(s, child, depth + 1));
            });
            item.appendChild(wrap);
        }
        return item;
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            if (authModal && !authModal.hidden) closeModal(authModal);
            if (rulesModal && !rulesModal.hidden) closeModal(rulesModal);
        }
    });

    document.addEventListener('comments:refresh', function () { loadAll(); });

    buildRulesModal();
    buildAuthModal();
    client.auth.onAuthStateChange(function () { refreshAuth(); });
    refreshAuth();
    loadAll();
})();
