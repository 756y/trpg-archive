/* 登入、訪客模式、雲端硬碟存檔。要改登入或同步找這裡 */
'use strict';

/* ========== Google 登入授權與雲端硬碟 API ========== */
/* ---------- Google 雲端硬碟 ---------- */
const CLIENT_ID = '1005843650437-r0lh9ppu8l68ldlqk7keoslmql3jj697.apps.googleusercontent.com';
const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file';
const ROOT_NAME = 'TRPG 角色檔案館', IMG_FOLDER = '圖片', DATA_NAME = 'data.json', MARK = 'trpgArchive';
const API = 'https://www.googleapis.com/drive/v3', UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const TKEY = 'oc-gtoken', AKEY = 'oc-account';
let TOKEN = null, TOKEN_EXP = 0, ACC = '', ROOT = '', IMGDIR = '';
/* 訪客模式：資料只存在這個瀏覽器，完全不碰雲端 */
let GUEST = false;
const GKEY = 'oc-guest', GSTATE = 'state:guest';
let SYNC = {
    fileId: '',
    md5: '',
    refs:[]
};
let VER = 0, pushT, persistT, NEEDAUTH = false, CONFLICT = false, FAILED = '';
const store = {
    get(k) {
        try {
            return localStorage.getItem(k) || ''
        } catch (e) {
            return ''
        }
    },
    set(k, v) {
        try {
            v ? localStorage.setItem(k, v) : localStorage.removeItem(k)
        } catch (e) {}
    }
};

function loadGIS() {
    if (window.google?.accounts?.oauth2)
        return Promise.resolve();
    return loadGIS.p || (loadGIS.p = new Promise(
        (res, rej) => {
            const s = document.createElement('script');
            s.src = 'https://accounts.google.com/gsi/client';
            s.async = true;
            s.onload = res;
            s.onerror = () => {
                loadGIS.p = null;
                s.remove();
                rej(new Error('無法載入 Google 登入服務，請檢查網路後重新整理。'))
            };
            document.head.appendChild(s)
        }
    ))
}
function readToken() {
    try {
        const v = JSON.parse(store.get(TKEY) || 'null');
        if (v && v.exp > Date.now() + 60000) {
            TOKEN = v.t;
            TOKEN_EXP = v.exp;
            return true
        }
    } catch (e) {}
    return false
}
function dropToken() {
    TOKEN = null;
    TOKEN_EXP = 0;
    store.set(TKEY, '')
}
/* 必須直接由按鈕點擊觸發，否則瀏覽器會擋下登入視窗 */
function askToken() {
    return new Promise(
        (res, rej) => {
            if (!window.google?.accounts?.oauth2) {
                loadGIS().catch(() => {});
                return rej(new Error('Google 登入服務還在載入，請稍候再按一次。'))
            }
            google.accounts.oauth2.initTokenClient(
                {
                    client_id: CLIENT_ID,
                    scope: SCOPE,
                    ...(store.get(AKEY) ? {
                        login_hint: store.get(AKEY)
                    } : {}),
                    callback: r => {
                        if (!r || r.error || !r.access_token)
                            return rej(new Error('Google 授權失敗：' + (r?.error_description || r?.error || '沒有取得授權')));
                        if (r.scope && !r.scope.includes('drive.file'))
                            return rej(new Error('沒有取得雲端硬碟權限。請重新登入，並在授權畫面勾選 Google 雲端硬碟。'));
                        TOKEN = r.access_token;
                        TOKEN_EXP = Date.now() + (+r.expires_in || 3600) * 1000;
                        store.set(TKEY, JSON.stringify({
                            t: TOKEN,
                            exp: TOKEN_EXP
                        }));
                        res()
                    },
                    error_callback: e => rej(new Error('登入視窗沒有完成（' + (e?.type || e?.message || '已關閉') + '）。請允許彈出視窗後再試一次。'))
                }
            ).requestAccessToken({
                prompt: ''
            })
        }
    )
}
function authError() {
    const e = new Error('Google 登入已過期，請重新登入。');
    e.auth = true;
    return e
}
async function gfetch(url, opt = {}) {
    if (!TOKEN || TOKEN_EXP < Date.now() + 5000)
        throw authError();
    let r,
    net;
    for (let i = 0; i < 3; i++) {
        try {
            r = await fetch(url, {
                ...opt,
                headers: {
                    ...(opt.headers || {}),
                    Authorization: 'Bearer ' + TOKEN
                }
            });
            if (r.status !== 429 && r.status < 500)
                break
        } catch (e) {
            net = e
        }
        if (i < 2)
            await new Promise(x => setTimeout(x, 600 * (i + 1)))
    }
    if (!r)
        throw new Error('連不到 Google，請檢查網路。' + (net?.message ? '（' + net.message + '）' : ''));
    if (r.status === 401) {
        dropToken();
        throw authError()
    }
    if (!r.ok) {
        let m = '';
        try {
            m = (await r.json()).error.message
        } catch (e) {}
        const er = new Error(`Google 回應 ${r.status}${m ? '：' + m : ''}`);
        er.status = r.status;
        throw er
    }
    return r
}
const gjson = async(url, opt) => (await gfetch(url, opt)).json();
async function findOne(mark, parent) {
    const q = `appProperties has { key='${MARK}' and value='${mark}' } and trashed=false` + (parent ? ` and '${parent}' in parents` : '');
    const j = await gjson(
        `${API}/files?q=${encodeURIComponent(q)}&orderBy=createdTime&pageSize=10&fields=files(id,name,md5Checksum)`
    );
    return j.files?.[0] || null
}
async function ensureFolder(name, mark, parent) {
    const f = await findOne(mark, parent);
    if (f)
        return f.id;
    return(await gjson(
        `${API}/files?fields=id`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(
                {
                    name,
                    mimeType: 'application/vnd.google-apps.folder',
                    appProperties: {
                        [MARK]: mark
                    },
                    ...(parent ? {
                        parents:[parent]
                    } : {})
                }
            )
        }
    )).id
}
async function ensureFolders() {
    ROOT = await ensureFolder(ROOT_NAME, 'root');
    IMGDIR = await ensureFolder(IMG_FOLDER, 'images', ROOT)
}
/* 可續傳上傳：大張原圖也能用。有 id 時覆寫同一個檔案 */
async function putFile(id, meta, blob) {
    const r = await gfetch(
        `${UPLOAD}/files${id ? '/' + id : ''}?uploadType=resumable&fields=id,md5Checksum`, {
            method: id ? 'PATCH' : 'POST',
            headers: {
                'Content-Type': 'application/json; charset=UTF-8',
                'X-Upload-Content-Type': blob.type
            },
            body: JSON.stringify(id ? {} : meta)
        }
    );
    const loc = r.headers.get('location');
    if (!loc)
        throw new Error('Google 沒有回傳上傳網址。');
    return gjson(loc, {
        method: 'PUT',
        headers: {
            'Content-Type': blob.type
        },
        body: blob
    })
}
const setTrashed = (id, v) => gfetch(
    `${API}/files/${id}?fields=id`, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            trashed: v
        })
    }
);
const dataText = async id => (await gfetch(`${API}/files/${id}?alt=media`, {
    cache: 'no-store'
})).text();
const refsOf = text =>[...new Set([...String(text).matchAll(/drive:([A-Za-z0-9_-]+)/g)].map(m => m[1]))];
function parseData(text) {
    let d;
    try {
        d = JSON.parse(text)
    } catch (e) {}
    if (!d || typeof d !== 'object' || !Array.isArray(d.chars) || !Array.isArray(d.worlds))
        throw new Error('雲端硬碟裡的 data.json 格式不正確。為了避免蓋掉資料，這次沒有做任何寫入。可以在雲端硬碟用「管理版本」找回舊版。');
    return d
}

/* ========== 圖片處理與存檔同步 ========== */
/* ---------- 圖片：雲端抓原圖，縮圖只存在瀏覽器 ---------- */
const URLS = new Map(), PENDING = new Map(), QUEUE = [];
let RUNNING = 0;
const queued = fn => new Promise((res, rej) => {
    QUEUE.push({
        fn,
        res,
        rej
    });
    pump()
});
function pump() {
    while (RUNNING < 4 && QUEUE.length) {
        const j = QUEUE.shift();
        RUNNING++;
        j.fn().then(j.res, j.rej).finally(() => {
            RUNNING--;
            pump()
        })
    }
}
function once(key, fn) {
    if (!PENDING.has(key))
        PENDING.set(key, fn().finally(() => PENDING.delete(key)));
    return PENDING.get(key)
}
const fullBlob = id => once(
    'full:' + id,
    async() => {
        let b = await DB.blob('full:' + id);
        if (b)
            return b;
        b = await queued(async() => (await gfetch(`${API}/files/${id}?alt=media`)).blob());
        DB.putBlob('full:' + id,
        b);
        return b
    }
);
function shrink(blob) {
    return new Promise(
        res => {
            if (/gif|svg/.test(blob.type))
                return res(blob);
            const u = URL.createObjectURL(blob),
            im = new Image(),
            done = b => {
                URL.revokeObjectURL(u);
                res(b || blob)
            };
            im.onerror = () => done();
            im.onload = () => {
                try {
                    const k = Math.min(1, THUMB / Math.max(im.naturalWidth, im.naturalHeight)),
                    cv = document.createElement('canvas');
                    cv.width = Math.max(1, Math.round(im.naturalWidth * k));
                    cv.height = Math.max(1, Math.round(im.naturalHeight * k));
                    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
                    cv.toBlob(done, 'image/webp', .8)
                } catch (e) {
                    done()
                }
            };
            im.src = u
        }
    )
}
function imageURL(kind, id) {
    const key = kind + ':' + id;
    if (URLS.has(key))
        return Promise.resolve(URLS.get(key));
    return once(
        'url:' + key,
        async() => {
            let b;
            if (kind === 'thumb') {
                b = await DB.blob(key);
                if (!b) {
                    b = await shrink(await fullBlob(id));
                    DB.putBlob(key, b)
                }
            } else
                b = await fullBlob(id);
            const u = URL.createObjectURL(b);
            URLS.set(key, u);
            return u
        }
    )
}
const BLANK = 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%204%203%22%20width=%22400%22%20height=%22300%22/%3E';
const driveId = u => typeof u === 'string' && u.startsWith('drive:') ? u.slice(6) : '';
const holder = (kind, id) => URLS.get(kind + ':' + id) || `${BLANK}#drive=${kind}:${id}`;
/* 畫面上出現佔位圖時，捲到附近才去抓真正的圖 */
const srcOf = el => el.getAttribute(el.tagName.toLowerCase() === 'img' ? 'src' : 'href') || '';
function fill(el) {
    const was = srcOf(el),
    m = /#drive=(full|thumb):([A-Za-z0-9_-]+)$/.exec(was);
    if (!m)
        return;
    imageURL(m[1], m[2]).then(
        u => {
            if (srcOf(el) === was)
                el.setAttribute(el.tagName.toLowerCase() === 'img' ? 'src' : 'href', u)
        },
        e => {
            if (GUEST) {
                if (!fill.warned) {
                    fill.warned = true;
                    toast('訪客模式看不到存在雲端硬碟的圖片')
                }
            } else
                if (e.auth) {
                    NEEDAUTH = true;
                    status()
                } else
                    if (!fill.warned) {
                        fill.warned = true;
                        toast('有圖片讀不到：' + e.message)
                    }
        }
    )
}
const IO = window.IntersectionObserver ? new IntersectionObserver(
    es => es.forEach(e => {
        if (e.isIntersecting) {
            IO.unobserve(e.target);
            fill(e.target)
        }
    }),
    {
        rootMargin: '400px'
    }
) : null;
function watch(el) {
    if (!srcOf(el).includes('#drive='))
        return;
    if (IO && el.tagName.toLowerCase() === 'img')
        IO.observe(el);
    else
        fill(el)
}
new MutationObserver(
    ms => ms.forEach(
        m => {
            if (m.type === 'attributes')
                return watch(m.target);
            m.addedNodes.forEach(
                n => {
                    if (n.nodeType !== 1)
                        return;
                    if (/^(img|image)$/i.test(n.tagName))
                        watch(n);
                    n.querySelectorAll('img,image').forEach(watch)
                }
            )
        }
    )
).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter:['src', 'href']
});

/* ---------- 上傳新圖片 ---------- */
const EMB = /!\[[^\]]*\]\((data:image\/[^)\s]+)\)/g;
function collectImgs(o, set) {
    for (const k in o) {
        const v = o[k];
        if (typeof v === 'string') {
            if (v.startsWith('data:image/'))
                set.add(v);
            else
                if (v.includes('](data:image/'))
                    for (const m of v.matchAll(EMB))
                        set.add(m[1])
        } else
            if (v && typeof v === 'object')
                collectImgs(v, set)
    }
    return set
}
const UPLOADED = new Map();
function swapImgs(o) {
    for (const k in o) {
        const v = o[k];
        if (typeof v === 'string') {
            if (UPLOADED.has(v))
                o[k] = UPLOADED.get(v);
            else
                if (v.includes('](data:image/'))
                    o[k] = v.replace(EMB, (all, u) => UPLOADED.has(u) ? all.replace(u, UPLOADED.get(u)) : all)
        } else
            if (v && typeof v === 'object')
                swapImgs(v)
    }
}
function imgNames() {
    const m = new Map(),
    add = (o, label) => {
        for (const u of collectImgs(o, new Set()))
            if (!m.has(u))
                m.set(u, label)
    };
    S.chars.forEach(
        c => {
            add({
                a: c.avatar
            }, c.name + '_主圖');
            add(c.refs, c.name + '_設定圖');
            c.tabs.forEach(t => add(t, c.name + '_' + t.name));
            add(c, c.name)
        }
    );
    S.worlds.forEach(w => {
        add({
            a: w.cover
        }, w.name + '_封面');
        add(w, w.name)
    });
    add(S, '圖片');
    return m
}
async function uploadImages() {
    for (;;) {
        swapImgs(S);
        const todo = [...imgNames()];
        if (!todo.length)
            return;
        let i = 0;
        for (const[u, label]of todo) {
            status(`上傳圖片 ${++i}/${todo.length}`);
            if (UPLOADED.has(u))
                continue;
            const blob = await(await fetch(u)).blob(),
            ext = {
                'image/jpeg': 'jpg',
                'image/svg+xml': 'svg'
            }[blob.type] || blob.type.split('/')[1] || 'img';
            const name = label.replace(/[\\/:*?"<>|\n]+/g,
            ' ').slice(0,
            60) + '_' + uid().slice(0,
            6) + '.' + ext;
            const f = await putFile('',
            {
                name,
                parents:[IMGDIR],
                appProperties: {
                    [MARK]: 'image'
                }
            },
            blob);
            UPLOADED.set(u,
            'drive:' + f.id);
            await DB.putBlob('full:' + f.id,
            blob)
        }
    }
}

/* ---------- 存檔 ---------- */
function serialize() {
    const d = {
        ...S
    };
    delete d.sample;
    return JSON.stringify(d, null, 2)
}
const persist = () => {
    clearTimeout(persistT);
    if (!GUEST)
        return DB.set(
            'state:' + ACC,
            JSON.stringify({
                data: S,
                dirty: DIRTY,
                md5: SYNC.md5,
                refs: SYNC.refs,
                fid: SYNC.fileId
            })
        );
    const v = VER;
    return DB.set(GSTATE, JSON.stringify({
        data: S
    })).then(ok => {
        if (ok && v === VER) {
            DIRTY = false;
            status()
        }
        return ok
    })
};
function schedule(ms = 2500) {
    clearTimeout(pushT);
    pushT = setTimeout(() => push(), ms)
}
function save() {
    if (!READY)
        return;
    VER++;
    DIRTY = true;
    status();
    clearTimeout(persistT);
    persistT = setTimeout(
        async() => {
            const ok = await persist();
            if (!ok && !save.w) {
                save.w = 1;
                toast(GUEST ? '這個瀏覽器存不下，訪客資料沒有儲存成功' : '這個瀏覽器無法暫存，請等右上角顯示「已儲存」再關閉頁面')
            }
        },
        350
    );
    if (!GUEST)
        schedule()
}
function statusInfo() {
    if (GUEST)
        return [DIRTY ? '儲存中' : '訪客', ''];
    if (CONFLICT)
        return ['版本衝突', 'pri'];
    if (NEEDAUTH)
        return ['重新登入以儲存', 'pri'];
    if (BUSY)
        return [BUSY === true ? '儲存中…' : BUSY, 'busy'];
    if (FAILED)
        return ['儲存失敗，重試', 'pri'];
    return DIRTY ? ['尚未儲存', 'busy'] : ['已儲存', '']
}
function status(text) {
    if (text)
        BUSY = text;
    const b = $('[data-act=sync]', app);
    if (!b)
        return;
    const[t, c] = statusInfo();
    b.className = 'btn sm ' + c;
    b.lastElementChild.textContent = t
}
async function push(force) {
    if (GUEST || BUSY || !READY || !DIRTY || (CONFLICT && !force))
        return;
    if (!TOKEN || TOKEN_EXP < Date.now() + 5000) {
        NEEDAUTH = true;
        status();
        return
    }
    BUSY = true;
    FAILED = '';
    status();
    let again = false;
    try {
        let cur = null;
        if (SYNC.fileId) {
            try {
                cur = await gjson(`${API}/files/${SYNC.fileId}?fields=id,md5Checksum,trashed`,
                {
                    cache: 'no-store'
                })
            } catch (e) {
                if (e.status !== 404)
                    throw e
            }
            if (!cur || cur.trashed) {
                SYNC.fileId = '';
                cur = null
            }
        }
        if (!SYNC.fileId) {
            await ensureFolders();
            const f = await findOne('data',
            ROOT);
            if (f) {
                SYNC.fileId = f.id;
                cur = f
            }
        }
        if (cur && !force && cur.md5Checksum !== SYNC.md5) {
            CONFLICT = true;
            BUSY = false;
            await persist();
            status();
            conflictBox();
            return
        }
        const before = force && cur ? refsOf(await dataText(cur.id)) : SYNC.refs;
        if (!IMGDIR)
            await ensureFolders();
        await uploadImages();
        status('儲存中…');
        const ver = VER, text = serialize(), now = refsOf(text);
        const res = await putFile(
            SYNC.fileId,
            {
                name: DATA_NAME,
                parents:[ROOT],
                appProperties: {
                    [MARK]: 'data'
                }
            },
            new Blob([text],
            {
                type: 'application/json'
            })
        );
        const removed = force ? [] : before.filter(id => !now.includes(id)), added = now.filter(id => !before.includes(id));
        SYNC = {
            fileId: res.id,
            md5: res.md5Checksum,
            refs: now
        };
        CONFLICT = false;
        DIRTY = VER !== ver;
        again = DIRTY;
        await persist();
        /* data.json 寫成功之後才處理舊圖：移到垃圾桶而不是永久刪除 */
        await Promise.allSettled([...removed.map(id => setTrashed(id, true)),
        ...added.map(id => setTrashed(id, false))]);
    } catch (e) {
        if (e.auth)
            NEEDAUTH = true;
        else {
            FAILED = e.message;
            toast('儲存失敗：' + e.message);
            again = false;
            schedule(30000)
        }
        persist()
    }
    BUSY = false;
    status();
    if (again)
        schedule()
}
async function takeCloud() {
    const f = await findOne('data', ROOT);
    if (!f)
        throw new Error('雲端硬碟裡找不到 data.json。');
    const text = await dataText(f.id);
    S = norm(parseData(text));
    SYNC = {
        fileId: f.id,
        md5: f.md5Checksum,
        refs: refsOf(text)
    };
    DIRTY = false;
    CONFLICT = false;
    FAILED = '';
    await persist();
    applyLook();
    render()
}
function conflictBox() {
    if ($('.ov [data-conflict]'))
        return;
    const el = modal(
        {
            title: '雲端上的版本不一樣',
            body: '<p data-conflict>可能是你在另一台裝置也改過。要保留哪一份？</p><div class="row"><button type="button" class="btn pri" data-use="cloud">使用雲端的</button><button type="button" class="btn" data-use="local">用這台的覆蓋</button></div><p class="note" style="margin:0">選「使用雲端的」會放棄這台還沒儲存的修改。想保險一點，可以先按右上角關閉，到設定匯出備份。</p>'
        }
    );
    el.addEventListener(
        'click',
        async ev => {
            const b = ev.target.closest('[data-use]');
            if (!b)
                return;
            el.close();
            try {
                if (b.dataset.use === 'cloud') {
                    await takeCloud();
                    toast('已載入雲端版本')
                } else
                    await push(true)
            } catch (e) {
                toast(e.message)
            }
        }
    )
}

/* ========== 登入頁、訪客模式、登出、啟動流程 ========== */
/* ---------- 登入與載入 ---------- */
function gate(msg, busy) {
    READY = false;
    $$('.ov,.lb').forEach(x => x.remove());
    const who = store.get(AKEY);
    app.innerHTML = `<main class="gatepage"><h1>TRPG 角色檔案館</h1><p>登入 Google 後，角色資料和圖片會存在你自己雲端硬碟的「${ROOT_NAME}」資料夾。</p>
 <button class="btn pri" data-act="login" ${busy ? 'disabled' : ''}>${busy ? '載入中…' : who ? '以 ' + esc(who) + ' 繼續' : '使用 Google 帳號登入'}</button>
 ${who && !busy ? '<button class="lk" data-act="otherAccount">換一個帳號</button>' : ''}
 ${busy ? '' : '<button class="btn" data-act="guest">以訪客身分進入</button><p class="note">訪客的資料只存在這個瀏覽器，不會同步到雲端，適合拿來測試。</p>'}
 ${location.protocol === 'file:' ? '<p class="warn">你現在是直接開啟電腦裡的檔案，Google 不允許這樣登入。要登入請把這個檔案放到網站上（例如 GitHub Pages）；只是測試可以用訪客身分。</p>' : ''}
 ${msg ? `<p class="warn" role="alert">${esc(msg)}</p>` : ''}</main>`
}
function blankData() {
    return norm({
        templates:[{
            id: 'tcoc',
            name: 'CoC 7e 調查員',
            fields: cocFields()
        }]
    })
}
/* 之前版本的 TRPG 角色檔案館留在同一個瀏覽器裡的資料 */
function oldLocal() {
    return new Promise(
        res => {
            try {
                const r = indexedDB.open('trpg-none', 1);
                r.onupgradeneeded = () => r.result.createObjectStore('kv');
                r.onerror = () => res(null);
                r.onsuccess = () => {
                    try {
                        const q = r.result.transaction('kv').objectStore('kv').get('state');
                        q.onsuccess = () => {
                            try {
                                const d = JSON.parse(q.result);
                                res(d && !d.sample && (d.chars?.length || d.worlds?.length) ? d : null)
                            } catch (e) {
                                res(null)
                            }
                        };
                        q.onerror = () => res(null)
                    } catch (e) {
                        res(null)
                    }
                }
            } catch (e) {
                res(null)
            }
        }
    )
}
async function connect() {
    gate('', true);
    try {
        const me = await gjson('https://www.googleapis.com/oauth2/v3/userinfo');
        ACC = me.email || me.sub;
        store.set(AKEY, ACC);
        await ensureFolders();
        saveIds();
        let local = null;
        try {
            local = JSON.parse(await DB.get('state:' + ACC) || 'null')
        } catch (e) {}
        const file = await findOne('data', ROOT);
        let offer = null;
        SYNC = {
            fileId: file?.id || '',
            md5: '',
            refs:[]
        };
        DIRTY = false;
        CONFLICT = false;
        NEEDAUTH = false;
        FAILED = '';
        if (local?.dirty) {
            S = norm(local.data);
            SYNC.md5 = local.md5;
            SYNC.refs = local.refs || [];
            DIRTY = true
        } else
            if (file && local && local.md5 === file.md5Checksum) {
                S = norm(local.data);
                SYNC.md5 = local.md5;
                SYNC.refs = local.refs || []
            } else
                if (file) {
                    const text = await dataText(file.id);
                    S = norm(parseData(text));
                    SYNC.md5 = file.md5Checksum;
                    SYNC.refs = refsOf(text)
                } else {
                    S = blankData();
                    DIRTY = true;
                    offer = await oldLocal()
                }
        READY = true;
        R = parse(location.hash);
        applyLook();
        render();
        if (offer)
            confirmBox(
                '把瀏覽器裡的舊資料搬到雲端？',
                `這個瀏覽器裡有之前版本的資料（${offer.worlds?.length || 0} 個劇本、${offer.chars?.length || 0} 位角色）。`,
                () => {
                    importData(offer)
                },
                '搬過去'
            );
        if (DIRTY) {
            await persist();
            push()
        } else
            persist();
    } catch (e) {
        if (e.auth)
            dropToken();
        gate(e.message)
    }
}
async function enterGuest() {
    gate('', true);
    let local = null;
    try {
        local = JSON.parse(await DB.get(GSTATE) || 'null')
    } catch (e) {}
    GUEST = true;
    ACC = ROOT = IMGDIR = '';
    clearTimeout(pushT);
    SYNC = {
        fileId: '',
        md5: '',
        refs:[]
    };
    DIRTY = false;
    CONFLICT = false;
    NEEDAUTH = false;
    FAILED = '';
    try {
        sessionStorage.setItem(GKEY, '1')
    } catch (e) {}
    S = local?.data ? norm(local.data) : blankData();
    READY = true;
    R = parse(location.hash);
    applyLook();
    render()
}
/* 離開訪客模式不會動到 Google 的登入狀態和雲端資料 */
async function leaveGuest(wipe) {
    if (wipe) {
        clearTimeout(persistT);
        DB.del(GSTATE);
        try {
            if (!DB.db)
                localStorage.removeItem('oc-' + GSTATE)
        } catch (e) {}
    } else
        if (DIRTY && !await persist()) {
            toast('訪客資料存不下，請先匯出備份');
            return
        }
    try {
        sessionStorage.removeItem(GKEY)
    } catch (e) {}
    GUEST = false;
    DIRTY = false;
    READY = false;
    S = blankData();
    applyLook();
    go('');
    gate();
    loadGIS().catch(() => {})
}
/* 舊版 GitHub 網站的圖片是相對路徑 img/…，要從原網站抓回來 */
const OLDIMG = /^img\/[A-Za-z0-9_.-]+$/, OLDMD = /\]\((img\/[A-Za-z0-9_.-]+)\)/g;
function oldPaths(o, set) {
    for (const k in o) {
        const v = o[k];
        if (typeof v === 'string') {
            if (OLDIMG.test(v))
                set.add(v);
            else
                for (const m of v.matchAll(OLDMD))
                    set.add(m[1])
        } else
            if (v && typeof v === 'object')
                oldPaths(v, set)
    }
    return set
}
function importData(d) {
    const paths = [...oldPaths(d, new Set())];
    const apply = data => {
        S = norm(data);
        delete S.sample;
        applyLook();
        save();
        go('');
        toast(GUEST ? '已匯入到訪客資料' : '已匯入，正在存到雲端')
    };
    if (!paths.length)
        return apply(d);
    const el = modal(
        {
            title: '還需要舊網站的網址',
            ok: '抓取圖片',
            body: `<p style="margin:0">這份資料有 ${paths.length} 張圖片放在舊的 GitHub 網站上。</p>${fld('舊網站網址',
            inp('base', '', 'https://帳號.github.io/專案名稱/'))}<p class="note" data-err style="margin:0"></p>`,
            onOk: f => {
                let base = vals(f).base.trim();
                if (!/^https?:\/\//.test(base)) {
                    toast('請填完整網址');
                    return false
                }
                if (!base.endsWith('/'))
                    base += '/';
                const note = el.querySelector('[data-err]'),
                btn = f.querySelector('[type=submit]');
                btn.disabled = true;
                (async() => {
                    try {
                        const map = new Map();
                        let i = 0;
                        for (const p of paths) {
                            note.textContent = `抓取中 ${++i}/${paths.length}…`;
                            const r = await fetch(base + p);
                            if (!r.ok)
                                throw new Error(`抓不到 ${p}（${r.status}）`);
                            const b = await r.blob();
                            map.set(
                                p,
                                await new Promise(
                                    (res,
                                    rej) => {
                                        const fr = new FileReader();
                                        fr.onload = () => res(fr.result);
                                        fr.onerror = rej;
                                        fr.readAsDataURL(b)
                                    }
                                )
                            )
                        }
                        const out = JSON.parse(
                            JSON.stringify(d),
                            (k,
                            v) => typeof v !== 'string' ? v : map.get(v) || v.replace(OLDMD,
                            (a,
                            p) => map.has(p) ? '](' + map.get(p) + ')' : a)
                        );
                        el.close();
                        apply(out)
                    } catch (e) {
                        note.textContent = e.message + '。資料沒有匯入。';
                        btn.disabled = false
                    }
                })();
                return false
            }
        }
    )
}
async function logout() {
    const run = async() => {
        if (!DIRTY)
            await DB.wipe(ACC);
        dropToken();
        store.set(AKEY, '');
        store.set(IKEY, '');
        ACC = '';
        ROOT = IMGDIR = '';
        S = blankData();
        DIRTY = false;
        clearTimeout(pushT);
        URLS.forEach(u => URL.revokeObjectURL(u));
        URLS.clear();
        gate()
    };
    if (DIRTY)
        confirmBox('還有沒儲存的修改', '現在登出，這些修改會留在這個瀏覽器，下次用同一個帳號登入時再存到雲端。', run, '登出');
    else
        run()
}
function drivePanel() {
    if (GUEST)
        return `<p style="margin:0">目前是<b>訪客</b>。修改只存在這個瀏覽器，不會同步到雲端。清除瀏覽器資料的話會一起消失。</p>
 <div class="row"><button class="btn pri" data-act="exitGuest">離開訪客模式</button><button class="btn" data-act="wipeGuest">清除訪客資料並離開</button></div>`;
    return `<p style="margin:0">已登入 <b>${esc(ACC)}</b>。修改後幾秒會自動存到雲端硬碟的「${ROOT_NAME}」。</p>
 <div class="row"><a class="btn" href="https://drive.google.com/drive/folders/${esc(ROOT)}" target="_blank" rel="noopener">打開雲端資料夾</a><button class="btn" data-act="sync">${ic('cloud')}<span>立即儲存</span></button><button class="btn" data-act="reload">重新從雲端載入</button><button class="btn" data-act="clearCache">清除瀏覽器圖片快取</button><button class="btn" data-act="logout">登出</button></div>
 <p class="note" style="margin:0">刪掉的圖片會移到雲端硬碟垃圾桶，30 天內可以救回。垃圾桶裡的檔案仍然占容量，想立刻省空間請清空垃圾桶。</p>`
}

/* ---------- 快速啟動：先用這個瀏覽器暫存的資料開啟，再到背景和雲端核對 ----------
   重新整理不必再停在「載入中」。Google 的登入憑證本身只有約 1 小時（沒有後端就無法延長），
   過期後仍可先看暫存內容，要存檔時再登入一次；修改會先留在瀏覽器，不會遺失。 */
const IKEY = 'oc-ids', AUTO_REAUTH = true;
let STALE = false, AUTOTRY = false, WARNED = false;
function saveIds() {
    store.set(IKEY, JSON.stringify({
        acc: ACC,
        root: ROOT,
        img: IMGDIR
    }))
}
async function fastStart() {
    const who = store.get(AKEY);
    if (!who)
        return false;
    let local = null;
    try {
        local = JSON.parse(await DB.get('state:' + who) || 'null')
    } catch (e) {}
    if (!local || !local.data || !(local.md5 || local.dirty))
        return false;
    try {
        S = norm(local.data)
    } catch (e) {
        return false
    }
    ACC = who;
    SYNC = {
        fileId: local.fid || '',
        md5: local.md5 || '',
        refs: local.refs || []
    };
    DIRTY = !!local.dirty;
    CONFLICT = false;
    FAILED = '';
    try {
        const ids = JSON.parse(store.get(IKEY) || 'null');
        if (ids && ids.acc === who) {
            ROOT = ids.root || '';
            IMGDIR = ids.img || ''
        }
    } catch (e) {}
    READY = true;
    STALE = true;
    R = parse(location.hash);
    applyLook();
    render();
    if (readToken()) {
        NEEDAUTH = false;
        revalidate()
    } else {
        NEEDAUTH = true;
        status()
    }
    return true
}
/* 背景核對：雲端沒變就什麼都不做；雲端有新版而你還沒改東西，就換成雲端版本；你有未儲存的修改，交給存檔流程處理衝突 */
async function revalidate() {
    if (GUEST || !READY || BUSY)
        return;
    try {
        if (!ROOT || !IMGDIR) {
            await ensureFolders();
            saveIds()
        }
        if (DIRTY) {
            STALE = false;
            push();
            return
        }
        const v0 = VER;
        let cur = null;
        if (SYNC.fileId) {
            try {
                cur = await gjson(`${API}/files/${SYNC.fileId}?fields=id,md5Checksum,trashed`,
                {
                    cache: 'no-store'
                })
            } catch (e) {
                if (e.status !== 404)
                    throw e
            }
            if (cur && cur.trashed)
                cur = null
        }
        if (!cur) {
            const f = await findOne('data',
            ROOT);
            if (f) {
                cur = f;
                SYNC.fileId = f.id
            }
        }
        if (!cur || cur.md5Checksum === SYNC.md5) {
            STALE = false;
            return
        }
        if (DIRTY || VER !== v0) {
            STALE = false;
            push();
            return
        }
        await takeCloud();
        STALE = false;
        toast('已同步雲端最新內容')
    } catch (e) {
        if (e.auth) {
            NEEDAUTH = true;
            status()
        } else
            if (!WARNED) {
                WARNED = true;
                toast('暫時無法和雲端核對，目前顯示的是瀏覽器暫存的內容')
            }
    }
}
/* 重新取得授權之後，補做一次核對 */
const askToken0 = askToken;
askToken = async function () {
    await askToken0.apply(this, arguments);
    NEEDAUTH = false;
    AUTOTRY = false;
    if (STALE && READY && !GUEST)
        setTimeout(revalidate, 0)
};
/* 憑證過期時，第一次點頁面就自動試著靜默續期（已授權過的帳號通常會自己完成）；失敗就維持原本的「重新登入以儲存」按鈕 */
document.addEventListener(
    'click',
    e => {
        if (!AUTO_REAUTH || AUTOTRY || GUEST || !READY || !NEEDAUTH)
            return;
        if (e.target.closest('[data-act=sync],[data-act=login],[data-act=otherAccount]'))
            return;
        AUTOTRY = true;
        askToken().then(() => status(), () => {})
    },
    true
);

/* ---------- boot ---------- */
async function boot() {
    await DB.open();
    S = blankData();
    try {
        EDIT = localStorage.getItem('oc-edit') !== '0'
    } catch (e) {
        EDIT = true
    }
    applyLook();
    let guest = false;
    try {
        guest = sessionStorage.getItem(GKEY) === '1'
    } catch (e) {}
    if (!guest)
        loadGIS().catch(() => {});
    window.addEventListener(
        'beforeunload',
        e => {
            if (DIRTY || BUSY) {
                if (READY)
                    persist();
                e.preventDefault();
                e.returnValue = ''
            }
        }
    );
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && READY && DIRTY) {
            persist();
            push()
        }
    });
    if (guest)
        enterGuest();
    else
        if (!await fastStart()) {
            if (readToken())
                connect();
            else
                gate()
        }
}

/* 啟動網站（必須放在最後） */
boot();