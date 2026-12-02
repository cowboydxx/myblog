(function () {
    'use strict';

    var app = document.getElementById('admin-app');
    if (!app) return;

    var cfg = window.COMMENTS_CONFIG || {};
    var authEl = document.getElementById('admin-auth');
    var mainEl = document.getElementById('admin-main');
    var authForm = document.getElementById('admin-login-form');
    var authMsg = document.getElementById('admin-auth-msg');
    var whoEl = document.getElementById('admin-who');
    var listEl = document.getElementById('admin-list');
    var form = document.getElementById('admin-form');
    var sectionEl = document.getElementById('admin-section');
    var titleEl = document.getElementById('admin-title');
    var excerptEl = document.getElementById('admin-excerpt');
    var contentEl = document.getElementById('admin-content');
    var previewEl = document.getElementById('admin-preview');
    var previewBtn = document.getElementById('admin-preview-toggle');
    var publishedEl = document.getElementById('admin-published');
    var saveBtn = document.getElementById('admin-save');
    var saveMsg = document.getElementById('admin-save-msg');
    var cancelBtn = document.getElementById('admin-cancel');
    var newBtn = document.getElementById('admin-new');
    var logoutBtn = document.getElementById('admin-logout');
    var logoutAuthBtn = document.getElementById('admin-logout-auth');
    var imageInput = document.getElementById('admin-image');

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

    sections.forEach(function (item) {
        var option = document.createElement('option');
        option.value = item[0];
        option.textContent = item[1];
        sectionEl.appendChild(option);
    });

    if (!cfg.url || !cfg.anonKey || !window.supabase) {
        authMsg.textContent = '后台没有配置好 Supabase。';
        return;
    }

    var client = window.supabase.createClient(cfg.url, cfg.anonKey);
    var state = {
        user: null,
        profile: null,
        docs: [],
        editingId: null,
        previewing: false,
        uploading: false
    };

    function showAuth(message) {
        mainEl.hidden = true;
        authEl.hidden = false;
        authMsg.textContent = message || '';
        logoutAuthBtn.hidden = !state.user;
    }

    function showMain() {
        authEl.hidden = true;
        mainEl.hidden = false;
        whoEl.textContent = '以 ' + (state.profile.display_name || state.user.email) + ' 的身份编辑';
    }

    function formatDate(value) {
        var d = new Date(value);
        if (isNaN(d.getTime())) return '';
        return (d.getMonth() + 1) + '/' + d.getDate();
    }

    async function enterAdmin(user) {
        state.user = user;
        var res = await client.from('profiles').select('display_name, is_admin').eq('id', user.id).maybeSingle();
        state.profile = res.data || {};
        if (!state.profile.is_admin) {
            showAuth('当前账号不是管理员，请用管理员账号登录。');
            return;
        }
        showMain();
        await loadDocs();

        var editId = new URLSearchParams(window.location.search).get('edit');
        if (editId) {
            await loadDoc(editId);
        }
    }

    async function loadDocs() {
        listEl.innerHTML = '<div class="admin-list-loading">加载中…</div>';
        var res = await client
            .from('documents')
            .select('id, section, title, excerpt, published, created_at, updated_at')
            .order('created_at', { ascending: false });

        if (res.error) {
            listEl.innerHTML = '';
            var error = document.createElement('div');
            error.className = 'admin-list-error';
            error.textContent = '读取失败：' + res.error.message;
            listEl.appendChild(error);
            return;
        }

        state.docs = res.data || [];
        renderList();
    }

    function renderList() {
        listEl.innerHTML = '';
        if (!state.docs.length) {
            var empty = document.createElement('div');
            empty.className = 'admin-list-empty';
            empty.textContent = '还没有记录，点上面新建一篇。';
            listEl.appendChild(empty);
            return;
        }

        state.docs.forEach(function (doc) {
            var row = document.createElement('div');
            row.className = 'admin-list-item';
            row.tabIndex = 0;

            var main = document.createElement('div');
            main.className = 'admin-list-main';
            var title = document.createElement('strong');
            title.textContent = doc.title;
            var meta = document.createElement('span');
            meta.textContent = (labels[doc.section] || doc.section) + ' · ' + formatDate(doc.created_at) + (doc.published ? '' : ' · 草稿');
            main.appendChild(title);
            main.appendChild(meta);

            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'admin-list-delete';
            del.title = '删除';
            del.textContent = '×';
            del.addEventListener('click', function (event) {
                event.stopPropagation();
                deleteDoc(doc);
            });

            row.appendChild(main);
            row.appendChild(del);
            row.addEventListener('click', function () { loadDoc(doc.id); });
            row.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    loadDoc(doc.id);
                }
            });
            listEl.appendChild(row);
        });
    }

    async function loadDoc(id) {
        var res = await client.from('documents').select('*').eq('id', id).single();
        if (res.error) {
            saveMsg.textContent = '打开失败：' + res.error.message;
            return;
        }
        var doc = res.data;
        state.editingId = doc.id;
        sectionEl.value = doc.section;
        titleEl.value = doc.title;
        excerptEl.value = doc.excerpt || '';
        contentEl.value = doc.content || '';
        publishedEl.checked = !!doc.published;
        saveBtn.textContent = '保存修改';
        cancelBtn.hidden = false;
        saveMsg.textContent = '';
        hidePreview();
        document.querySelector('.admin-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function resetEditor() {
        state.editingId = null;
        form.reset();
        sectionEl.value = 'diary';
        publishedEl.checked = true;
        saveBtn.textContent = '保存';
        cancelBtn.hidden = true;
        saveMsg.textContent = '';
        hidePreview();
    }

    function showPreview() {
        if (!window.marked || !window.DOMPurify) {
            previewEl.textContent = contentEl.value;
        } else {
            previewEl.innerHTML = window.DOMPurify.sanitize(window.marked.parse(contentEl.value || ''));
            previewEl.querySelectorAll('a').forEach(function (a) {
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
            });
            previewEl.querySelectorAll('img').forEach(function (img) {
                img.loading = 'lazy';
            });
        }
        contentEl.hidden = true;
        previewEl.hidden = false;
        previewBtn.textContent = '编辑';
        state.previewing = true;
    }

    function hidePreview() {
        contentEl.hidden = false;
        previewEl.hidden = true;
        previewBtn.textContent = '预览';
        state.previewing = false;
    }

    function insertRaw(text) {
        var start = contentEl.selectionStart;
        var end = contentEl.selectionEnd;
        contentEl.setRangeText(text, start, end, 'end');
        contentEl.focus();
        if (state.previewing) showPreview();
    }

    function insertWrapped(before, after, placeholder) {
        var start = contentEl.selectionStart;
        var end = contentEl.selectionEnd;
        var selected = contentEl.value.slice(start, end) || placeholder;
        contentEl.setRangeText(before + selected + after, start, end, 'end');
        contentEl.focus();
        if (state.previewing) showPreview();
    }

    var markdownActions = {
        bold: function () { insertWrapped('**', '**', '粗体'); },
        italic: function () { insertWrapped('*', '*', '斜体'); },
        h2: function () { insertWrapped('## ', '', '小标题'); },
        quote: function () { insertWrapped('> ', '', '引用'); },
        code: function () { insertWrapped('`', '`', '代码'); },
        link: function () { insertWrapped('[', '](https://)', '链接文字'); }
    };

    document.querySelectorAll('[data-md]').forEach(function (button) {
        button.addEventListener('click', function () {
            var action = markdownActions[button.getAttribute('data-md')];
            if (action) action();
        });
    });

    previewBtn.addEventListener('click', function () {
        if (state.previewing) hidePreview();
        else showPreview();
    });

    contentEl.addEventListener('input', function () {
        if (state.previewing) showPreview();
    });

    function compressImage(file) {
        return new Promise(function (resolve) {
            if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return resolve(file);
            var image = new Image();
            var objectUrl = URL.createObjectURL(file);
            image.onload = function () {
                URL.revokeObjectURL(objectUrl);
                var max = 1600;
                var scale = Math.min(1, max / image.width);
                if (scale === 1 && file.size < 600 * 1024) return resolve(file);

                var canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(image.width * scale));
                canvas.height = Math.max(1, Math.round(image.height * scale));
                var ctx = canvas.getContext('2d');
                ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(function (blob) {
                    if (!blob) return resolve(file);
                    resolve(new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' }));
                }, 'image/webp', 0.86);
            };
            image.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                resolve(file);
            };
            image.src = objectUrl;
        });
    }

    imageInput.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(imageInput.files || []);
        imageInput.value = '';
        if (!files.length || state.uploading) return;

        state.uploading = true;
        saveMsg.textContent = '图片上传中…';
        var uploaded = 0;

        for (var i = 0; i < files.length; i++) {
            try {
                var file = files[i];
                if (!/^image\//i.test(file.type)) continue;
                var blob = await compressImage(file);
                var type = blob.type || file.type;
                var ext = type === 'image/webp' ? 'webp' : (type === 'image/png' ? 'png' : (type === 'image/gif' ? 'gif' : 'jpg'));
                var path = state.user.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
                var upload = await client.storage.from('documents').upload(path, blob, {
                    contentType: type,
                    cacheControl: '31536000',
                    upsert: false
                });
                if (upload.error) throw upload.error;
                var publicUrl = client.storage.from('documents').getPublicUrl(path).data.publicUrl;
                var alt = file.name.replace(/\.[^.]+$/, '') || '图片';
                insertRaw('\n\n![' + alt + '](' + publicUrl + ')\n\n');
                uploaded += 1;
            } catch (error) {
                saveMsg.textContent = '图片上传失败：' + (error.message || error);
            }
        }

        state.uploading = false;
        if (uploaded) saveMsg.textContent = '已插入 ' + uploaded + ' 张图片，记得保存。';
    });

    authForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        authMsg.textContent = '';
        var data = new FormData(authForm);
        var email = (data.get('email') || '').trim();
        var password = data.get('password') || '';
        if (!email || !password) {
            authMsg.textContent = '请填写邮箱和密码。';
            return;
        }
        var button = authForm.querySelector('button[type="submit"]');
        button.disabled = true;
        var res = await client.auth.signInWithPassword({ email: email, password: password });
        button.disabled = false;
        if (res.error) {
            authMsg.textContent = res.error.message === 'Invalid login credentials'
                ? '邮箱或密码不对。'
                : res.error.message;
            return;
        }
        authForm.reset();
        await enterAdmin(res.data.user);
    });

    async function logout() {
        await client.auth.signOut();
        state.user = null;
        state.profile = null;
        state.docs = [];
        resetEditor();
        showAuth('已退出。');
    }

    logoutBtn.addEventListener('click', logout);
    logoutAuthBtn.addEventListener('click', logout);

    newBtn.addEventListener('click', function () {
        resetEditor();
        document.querySelector('.admin-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    cancelBtn.addEventListener('click', resetEditor);

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (state.uploading) {
            saveMsg.textContent = '图片还在上传，稍等一下。';
            return;
        }
        var title = titleEl.value.trim();
        var content = contentEl.value.trim();
        if (!title || !content) {
            saveMsg.textContent = '标题和正文不能为空。';
            return;
        }

        var excerpt = excerptEl.value.trim();
        if (!excerpt) {
            excerpt = content.replace(/[#>*_`\[\]()!-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
        }

        var payload = {
            section: sectionEl.value,
            title: title,
            excerpt: excerpt,
            content: content,
            published: publishedEl.checked
        };

        saveBtn.disabled = true;
        saveMsg.textContent = '保存中…';
        var res;
        if (state.editingId) {
            res = await client.from('documents').update(payload).eq('id', state.editingId).select('id').single();
        } else {
            payload.author_id = state.user.id;
            res = await client.from('documents').insert(payload).select('id').single();
        }
        saveBtn.disabled = false;

        if (res.error) {
            saveMsg.textContent = '保存失败：' + res.error.message;
            return;
        }

        if (!state.editingId && res.data) {
            state.editingId = res.data.id;
            saveBtn.textContent = '保存修改';
            cancelBtn.hidden = false;
        }
        saveMsg.textContent = '已保存。';
        await loadDocs();
    });

    async function deleteDoc(doc) {
        if (!window.confirm('确定删除《' + doc.title + '》？')) return;
        var res = await client.from('documents').delete().eq('id', doc.id);
        if (res.error) {
            saveMsg.textContent = '删除失败：' + res.error.message;
            return;
        }
        if (state.editingId === doc.id) resetEditor();
        await loadDocs();
    }

    (async function boot() {
        var sessionRes = await client.auth.getSession();
        var session = sessionRes.data ? sessionRes.data.session : null;
        if (session && session.user) {
            await enterAdmin(session.user);
        } else {
            showAuth('');
        }
    })();
})();
