(function () {
    'use strict';

    var app = document.getElementById('account-app');
    if (!app) return;

    var cfg = window.COMMENTS_CONFIG || {};
    var authEl = document.getElementById('account-auth');
    var profileEl = document.getElementById('account-profile');
    var authMsg = document.getElementById('account-auth-msg');
    var loginForm = document.getElementById('account-login-form');
    var registerForm = document.getElementById('account-register-form');
    var githubBtn = document.getElementById('account-github');
    var profileForm = document.getElementById('account-profile-form');
    var nameInput = document.getElementById('account-name');
    var avatarInput = document.getElementById('account-avatar');
    var avatarImg = document.getElementById('account-avatar-preview');
    var avatarFallback = document.getElementById('account-avatar-fallback');
    var displayEl = document.getElementById('account-display');
    var emailEl = document.getElementById('account-email');
    var profileMsg = document.getElementById('account-profile-msg');
    var saveBtn = document.getElementById('account-save');
    var logoutBtn = document.getElementById('account-logout');
    var adminEl = document.getElementById('account-admin');
    var usersToggle = document.getElementById('account-users-toggle');
    var usersList = document.getElementById('account-users-list');

    if (!cfg.url || !cfg.anonKey || !window.supabase) {
        authMsg.textContent = '账号系统还没有配置好。';
        return;
    }

    var client = window.supabase.createClient(cfg.url, cfg.anonKey);
    var state = {
        user: null,
        profile: null,
        avatarFile: null,
        usersLoaded: false
    };

    function setMsg(el, text) {
        if (el) el.textContent = text || '';
    }

    function showAuth(message) {
        authEl.hidden = false;
        profileEl.hidden = true;
        setMsg(authMsg, message);
        setMsg(profileMsg, '');
    }

    function showProfile() {
        authEl.hidden = true;
        profileEl.hidden = false;
        setMsg(authMsg, '');
    }

    function renderAvatar(url, name) {
        if (url) {
            avatarImg.src = url;
            avatarImg.hidden = false;
            avatarFallback.hidden = true;
        } else {
            avatarImg.removeAttribute('src');
            avatarImg.hidden = true;
            avatarFallback.hidden = false;
            avatarFallback.textContent = (name || '?').charAt(0);
        }
    }

    function renderProfile() {
        var p = state.profile || {};
        var name = p.display_name || (state.user.email || '').split('@')[0];
        displayEl.textContent = name;
        emailEl.textContent = state.user.email || '';
        nameInput.value = name;
        renderAvatar(p.avatar_url, name);
        adminEl.hidden = !p.is_admin;
    }

    async function enterProfile(user) {
        state.user = user;
        var res = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
        state.profile = res.data || {
            id: user.id,
            display_name: (user.email || '').split('@')[0],
            avatar_url: null,
            is_admin: false
        };
        renderProfile();
        showProfile();
        document.dispatchEvent(new CustomEvent('auth:changed'));
    }

    function authErrorMessage(error) {
        if (!error) return '出错了，请稍后再试。';
        if (error.message === 'Invalid login credentials') return '邮箱或密码不对。';
        return error.message || '出错了，请稍后再试。';
    }

    loginForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMsg(authMsg, '');
        var data = new FormData(loginForm);
        var email = (data.get('email') || '').trim();
        var password = data.get('password') || '';
        if (!email || !password) {
            setMsg(authMsg, '请填写邮箱和密码。');
            return;
        }
        var button = loginForm.querySelector('button[type="submit"]');
        button.disabled = true;
        var res = await client.auth.signInWithPassword({ email: email, password: password });
        button.disabled = false;
        if (res.error) {
            setMsg(authMsg, authErrorMessage(res.error));
            return;
        }
        loginForm.reset();
        await enterProfile(res.data.user);
    });

    registerForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMsg(authMsg, '');
        var data = new FormData(registerForm);
        var name = (data.get('display_name') || '').trim();
        var email = (data.get('email') || '').trim();
        var password = data.get('password') || '';
        if (!name || !email || !password) {
            setMsg(authMsg, '请填写用户名、邮箱和密码。');
            return;
        }
        var button = registerForm.querySelector('button[type="submit"]');
        button.disabled = true;
        var res = await client.auth.signUp({
            email: email,
            password: password,
            options: {
                data: { display_name: name },
                emailRedirectTo: window.location.href
            }
        });
        button.disabled = false;
        if (res.error) {
            setMsg(authMsg, authErrorMessage(res.error));
            return;
        }
        if (res.data.session) {
            registerForm.reset();
            await enterProfile(res.data.user);
        } else {
            setMsg(authMsg, '注册成功，请去邮箱确认后再登录。');
        }
    });

    githubBtn.addEventListener('click', async function () {
        setMsg(authMsg, '');
        var res = await client.auth.signInWithOAuth({
            provider: 'github',
            options: { redirectTo: window.location.href }
        });
        if (res.error) setMsg(authMsg, 'GitHub 登录还没开通，或配置有误。');
    });

    function makeAvatar(file) {
        return new Promise(function (resolve) {
            if (!/^image\//i.test(file.type)) return resolve(null);
            var image = new Image();
            var objectUrl = URL.createObjectURL(file);
            image.onload = function () {
                URL.revokeObjectURL(objectUrl);
                var size = Math.min(image.width, image.height);
                var sx = (image.width - size) / 2;
                var sy = (image.height - size) / 2;
                var canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                var ctx = canvas.getContext('2d');
                ctx.drawImage(image, sx, sy, size, size, 0, 0, 512, 512);
                canvas.toBlob(function (blob) {
                    if (!blob) return resolve(null);
                    resolve(new File([blob], 'avatar.webp', { type: 'image/webp' }));
                }, 'image/webp', 0.88);
            };
            image.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                resolve(null);
            };
            image.src = objectUrl;
        });
    }

    async function uploadAvatar(file) {
        var blob = await makeAvatar(file);
        if (!blob) throw new Error('图片格式不支持。');
        var path = state.user.id + '/avatar-' + Date.now() + '.webp';
        var upload = await client.storage.from('avatars').upload(path, blob, {
            contentType: 'image/webp',
            cacheControl: '31536000',
            upsert: false
        });
        if (upload.error) throw upload.error;
        return client.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    }

    function avatarPath(url) {
        if (!url) return '';
        var marker = '/storage/v1/object/public/avatars/';
        var index = url.indexOf(marker);
        if (index < 0) return '';
        return decodeURIComponent(url.slice(index + marker.length).split('?')[0]);
    }

    avatarInput.addEventListener('change', function () {
        var file = avatarInput.files && avatarInput.files[0];
        if (!file) return;
        state.avatarFile = file;
        var preview = URL.createObjectURL(file);
        avatarImg.src = preview;
        avatarImg.hidden = false;
        avatarFallback.hidden = true;
    });

    profileForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var name = nameInput.value.trim();
        if (!name) {
            setMsg(profileMsg, '名字不能为空。');
            return;
        }

        saveBtn.disabled = true;
        setMsg(profileMsg, '保存中…');
        try {
            var oldAvatar = state.profile.avatar_url || '';
            var avatarUrl = oldAvatar;
            if (state.avatarFile) {
                avatarUrl = await uploadAvatar(state.avatarFile);
            }

            var res = await client.from('profiles').upsert({
                id: state.user.id,
                display_name: name,
                avatar_url: avatarUrl || null
            }, { onConflict: 'id' }).select('*').single();

            if (res.error) throw res.error;
            state.profile = res.data;
            state.avatarFile = null;
            avatarInput.value = '';
            renderProfile();

            var oldPath = avatarPath(oldAvatar);
            var newPath = avatarPath(avatarUrl);
            if (oldPath && oldPath !== newPath) {
                client.storage.from('avatars').remove([oldPath]).then(function () {}, function () {});
            }

            setMsg(profileMsg, '已保存。');
            document.dispatchEvent(new CustomEvent('auth:changed'));
        } catch (error) {
            setMsg(profileMsg, '保存失败：' + (error.message || error));
        } finally {
            saveBtn.disabled = false;
        }
    });

    logoutBtn.addEventListener('click', async function () {
        await client.auth.signOut();
        state.user = null;
        state.profile = null;
        state.avatarFile = null;
        state.usersLoaded = false;
        usersList.hidden = true;
        usersList.innerHTML = '';
        adminEl.hidden = true;
        avatarInput.value = '';
        showAuth('已退出。');
        document.dispatchEvent(new CustomEvent('auth:changed'));
    });

    function formatDate(value) {
        var d = new Date(value);
        if (isNaN(d.getTime())) return '';
        return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
    }

    function renderUsers(users) {
        usersList.innerHTML = '';
        if (!users.length) {
            usersList.textContent = '还没有注册用户。';
            return;
        }

        users.forEach(function (user) {
            var row = document.createElement('div');
            row.className = 'account-user';

            var avatar = document.createElement('span');
            avatar.className = 'account-user-avatar';
            if (user.avatar_url) {
                var img = document.createElement('img');
                img.src = user.avatar_url;
                img.alt = '';
                img.loading = 'lazy';
                avatar.appendChild(img);
            } else {
                avatar.textContent = (user.display_name || user.email || '?').charAt(0);
            }

            var body = document.createElement('div');
            body.className = 'account-user-body';
            var name = document.createElement('strong');
            name.textContent = user.display_name || '未命名';
            var email = document.createElement('span');
            email.textContent = user.email || '';
            var meta = document.createElement('span');
            meta.className = 'account-user-meta';
            meta.textContent = '注册于 ' + formatDate(user.created_at);
            body.appendChild(name);
            body.appendChild(email);
            body.appendChild(meta);

            row.appendChild(avatar);
            row.appendChild(body);

            if (user.is_admin) {
                var badge = document.createElement('span');
                badge.className = 'account-user-badge';
                badge.textContent = '管理员';
                row.appendChild(badge);
            }

            usersList.appendChild(row);
        });
    }

    usersToggle.addEventListener('click', async function () {
        if (!usersList.hidden) {
            usersList.hidden = true;
            usersToggle.textContent = '查看注册用户';
            return;
        }

        usersList.hidden = false;
        usersToggle.textContent = '收起注册用户';
        if (state.usersLoaded) return;

        usersList.textContent = '加载中…';
        var res = await client.rpc('admin_list_users');
        if (res.error) {
            usersList.textContent = '读取失败：' + res.error.message;
            return;
        }
        state.usersLoaded = true;
        renderUsers(res.data || []);
    });

    client.auth.onAuthStateChange(function (event) {
        if (event === 'SIGNED_OUT') {
            state.user = null;
            state.profile = null;
            showAuth('');
        }
    });

    (async function boot() {
        var sessionRes = await client.auth.getSession();
        var session = sessionRes.data ? sessionRes.data.session : null;
        if (session && session.user) {
            await enterProfile(session.user);
        } else {
            showAuth('');
        }
    })();
})();
