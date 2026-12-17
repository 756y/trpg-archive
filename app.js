/* 網站功能：畫面、編輯、角色卡、劇本。要改功能找這裡 */
'use strict';

/* ========== 基本工具、資料格式、瀏覽器儲存 ========== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) =>[...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[c]));
const uid = () => Math.random().toString(36).slice(2, 10) || ('x' + Date.now());
const inl = t => t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>').replace(/~~([^~\n]+?)~~/g, '<s>$1</s>');
const FO = /^\[折疊\]\s*(.*)$/, FC = /^\[\/折疊\]$/, TO = /^\[分頁\]\s*(.*)$/, TC = /^\[\/分頁\]$/;
const md = s => mdL(esc(s).split('\n'));
function mdL(lines) {
    const out = [];
    let para = [];
    const flush = () => {
        if (para.length) {
            out.push(`<p>${para.map(inl).join('<br>')}</p>`);
            para = []
        }
    };
    for (let i = 0;
    i < lines.length;
    i++) {
        const l = lines[i],
        t = l.trim();
        if (!t) {
            flush();
            continue
        }
        let m;
        if (m = FO.exec(t)) {
            flush();
            const inner = [];
            let d = 1;
            i++;
            for (; i < lines.length; i++) {
                const u = lines[i].trim();
                if (FO.test(u))
                    d++;
                else
                    if (FC.test(u) && --d === 0)
                        break;
                inner.push(lines[i])
            }
            out.push(
                `<details class="fold"><summary>${inl(m[1] || '展開')}</summary><div class="fb">${mdL(inner)}</div></details>`
            );
            continue
        }
        if (m = TO.exec(t)) {
            flush();
            const tabs = [{
                n: m[1],
                ls:[]
            }];
            let d = 0;
            i++;
            for (;
            i < lines.length;
            i++) {
                const u = lines[i].trim();
                let k;
                if (FO.test(u))
                    d++;
                else
                    if (FC.test(u))
                        d--;
                if (d <= 0 && TC.test(u))
                    break;
                if (d <= 0 && (k = TO.exec(u))) {
                    tabs.push({
                        n: k[1],
                        ls:[]
                    });
                    continue
                }
                tabs[tabs.length - 1].ls.push(lines[i])
            }
            out.push(
                `<div class="mtabs"><div class="mtb" role="tablist">${tabs.map(
                    (x, j) => `<button type="button" role="tab" data-mt aria-selected="${j === 0}">${inl(x.n || '分頁 ' + (j + 1))}</button>`
                ).join('')}</div>${tabs.map((x,
                j) => `<div class="mtp" role="tabpanel"${j ? ' hidden' : ''}>${mdL(x.ls)}</div>`).join('')}</div>`
            );
            continue
        }
        if (FC.test(t) || TC.test(t))
            continue;
        if (m = /^!\[([^\]]*)\]\(((?:data:image\/|https?:\/\/|drive:)[^\s)]+)\)$/.exec(t)) {
            flush();
            const u = m[2].replace(/&amp;/g, '&');
            out.push(
                `<figure class="mimg"><img ${IM(u)} data-src="${esc(u)}" alt="${m[1]}" loading="lazy" decoding="async" data-zoom data-group="mimg" data-cap="${m[1]}">${m[1] ? `<figcaption>${m[1]}</figcaption>` : ''}</figure>`
            );
            continue
        }
        if (/^(-{3,}|\*{3,})$/.test(t)) {
            flush();
            out.push('<hr>');
            continue
        }
        if (t.startsWith('## ')) {
            flush();
            out.push(`<h3>${inl(t.slice(3))}</h3>`);
            continue
        }
        if (t.startsWith('&gt;')) {
            flush();
            const q = [];
            while (i < lines.length && lines[i].trim().startsWith('&gt;')) {
                q.push(lines[i].trim().replace(/^&gt;\s?/, ''));
                i++
            }
            i--;
            out.push(`<blockquote>${q.map(inl).join('<br>')}</blockquote>`);
            continue
        }
        if (/^[-・•]\s/.test(t)) {
            flush();
            const q = [];
            while (i < lines.length && /^[-・•]\s/.test(lines[i].trim())) {
                q.push(lines[i].trim().replace(/^[-・•]\s+/, ''));
                i++
            }
            i--;
            out.push(`<ul>${q.map(x => `<li>${inl(x)}</li>`).join('')}</ul>`);
            continue
        }
        para.push(t)
    }
    flush();
    return out.join('')
}
const fmt = md, fmtA = md;
document.addEventListener(
    'click',
    e => {
        const b = e.target.closest('[data-mt]');
        if (!b)
            return;
        const bar = b.parentElement,
        box = bar.parentElement,
        i = [...bar.children].indexOf(b);
        [...bar.children].forEach((x, j) => x.setAttribute('aria-selected', String(j === i)));
        [...box.children].filter(x => x.classList.contains('mtp')).forEach((x, j) => x.hidden = j !== i)
    }
);
const safeUrl = u => /^https?:\/\//i.test((u || '').trim()) ? u.trim() : '';
const first = s =>[...(String(s || '').trim())][0] || '?';
const today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
};
const app = $('#app');
const CE = (() => {
    try {
        const d = document.createElement('div');
        d.contentEditable = 'plaintext-only';
        return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'
    } catch (e) {
        return 'true'
    }
})();

const I = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    para: '<path d="M4 6h16M4 11h16M4 16h16M4 21h9"/>',
    sort: '<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    grip: '<circle class="f" cx="9" cy="6" r="1.6"/><circle class="f" cx="15" cy="6" r="1.6"/><circle class="f" cx="9" cy="12" r="1.6"/><circle class="f" cx="15" cy="12" r="1.6"/><circle class="f" cx="9" cy="18" r="1.6"/><circle class="f" cx="15" cy="18" r="1.6"/>',
    tabs: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M9 5v4"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.4 4.3 4.3 0 0 0 7 18z"/><path d="M12 15V10M9.5 12.5L12 10l2.5 2.5"/>',
    gh: '<path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6.2 0C6.6 2.8 5.6 3.1 5.6 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.2 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
    brush: '<path d="M18.5 3.5l2 2-8.5 8.5-2-2z"/><path d="M10 12c-2.5 0-4 1.6-4 3.8 0 1.2-.8 2.2-2 2.7 2.6 1.4 6.4.9 7.6-1.2.7-1.2.6-2.6.4-3.3"/>',
    branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M6 13c0-3 2-4 6-4h4"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
Object.assign(
    I,
    {
        expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-6 6M4 20l6-6"/>',
        fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
        grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
        list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'
    }
);

/* ---------- storage ---------- */
const DB = {
    db: null,
    ls: false,
    open() {
        return new Promise(
            res => {
                try {
                    const r = indexedDB.open('trpg-archive', 1);
                    r.onupgradeneeded = () => r.result.createObjectStore('kv');
                    r.onsuccess = () => {
                        this.db = r.result;
                        res(true)
                    };
                    r.onerror = () => res(this.tryLS())
                } catch (e) {
                    res(this.tryLS())
                }
            }
        )
    },
    tryLS() {
        try {
            localStorage.setItem('oc-t', '1');
            localStorage.removeItem('oc-t');
            this.ls = true
        } catch (e) {
            this.ls = false
        }
        return this.ls
    },
    get(k) {
        return new Promise(
            res => {
                if (!this.db) {
                    try {
                        res(this.ls ? localStorage.getItem('oc-' + k) : null)
                    } catch (e) {
                        res(null)
                    }
                    return
                }
                try {
                    const q = this.db.transaction('kv').objectStore('kv').get(k);
                    q.onsuccess = () => res(q.result ?? null);
                    q.onerror = () => res(null)
                } catch (e) {
                    res(null)
                }
            }
        )
    },
    del(k) {
        try {
            this.db?.transaction('kv', 'readwrite').objectStore('kv').delete(k)
        } catch (e) {}
    },
    async blob(k) {
        return this.db ? await this.get('img:' + k) : null
    },
    putBlob(k, v) {
        return this.db ? this.set('img:' + k, v) : Promise.resolve(false)
    },
    wipe(acc) {
        return new Promise(
            res => {
                if (!this.db) {
                    try {
                        if (acc)
                            localStorage.removeItem('oc-state:' + acc)
                    } catch (e) {}
                    return res()
                }
                try {
                    const tx = this.db.transaction('kv', 'readwrite'),
                    st = tx.objectStore('kv');
                    if (acc)
                        st.delete('state:' + acc);
                    const q = st.openKeyCursor(IDBKeyRange.bound('img:', 'img:￿'));
                    q.onsuccess = () => {
                        const c = q.result;
                        if (c) {
                            st.delete(c.primaryKey);
                            c.continue()
                        }
                    };
                    tx.oncomplete = tx.onerror = () => res()
                } catch (e) {
                    res()
                }
            }
        )
    },
    set(k, v) {
        return new Promise(
            res => {
                if (!this.db) {
                    try {
                        if (!this.ls)
                            return res(false);
                        localStorage.setItem('oc-' + k, v);
                        res(true)
                    } catch (e) {
                        res(false)
                    }
                    return
                }
                try {
                    const tx = this.db.transaction('kv', 'readwrite');
                    tx.objectStore('kv').put(v, k);
                    tx.oncomplete = () => res(true);
                    tx.onerror = () => res(false);
                    tx.onabort = () => res(false)
                } catch (e) {
                    res(false)
                }
            }
        )
    }
};

let DIRTY = false, BUSY = false, READY = false;
const U = u => driveId(u) ? holder('full', driveId(u)) : u;
const THUMB = 720;
const IM = u => driveId(u) ? `src="${esc(holder('thumb', driveId(u)))}" data-full="${esc(u)}"` : `src="${esc(u)}"`;
let S, EDIT = false, R = {
    v: 'home'
}, evF = 'all', GR = [], lastKey = '', lastPage = '';
const ROs = [], POS = {};
const W = id => S.worlds.find(w => w.id === id);
/* 劇本自己的圖片／影片／BGM：和角色的分頁同一種結構（tabs），所以新增、編輯、刪除、排序都共用角色那一套 */
const WT = [['gallery', 'wgal', '圖片'], ['video', 'wvid', '影片'], ['bgm', 'wbgm', 'BGM']];
const wTabs = w => {
    if (!Array.isArray(w.tabs))
        w.tabs = [];
    w.tabs.forEach(t => { if (!Array.isArray(t.items)) t.items = [] });
    WT.forEach(([type, id, name]) => {
        if (!w.tabs.some(t => t.type === type))
            w.tabs.push({ id, type, name, items: [] })
    });
    return w.tabs
};
const wTab = (w, type) => wTabs(w).find(t => t.type === type);
const isWid = id => !!id && !S.chars.some(c => c.id === id) && !(S.col || []).some(c => c.id === id) && S.worlds.some(w => w.id === id);
const tabOwner = t => S.worlds.find(w => Array.isArray(w.tabs) && w.tabs.includes(t)) || S.chars.find(c => c.tabs.includes(t));
const wOwnerOf = t => S.worlds.find(w => Array.isArray(w.tabs) && w.tabs.includes(t));
const isWTab = t => S.worlds.some(w => Array.isArray(w.tabs) && w.tabs.includes(t));
const C = id => S.chars.find(c => c.id === id) || (S.col || []).find(c => c.id === id);
/* 這個分頁是不是屬於「收藏」裡的作品／角色（收藏沒有 TRPG 劇本，也不能選 TRPG 角色） */
const inCol = t => (S.col || []).some(c => c.tabs.includes(t));
const charsOf = wid => (W(wid)?.cast || []).map(id => S.chars.find(c => c.id === id)).filter(Boolean);
const scnsOf = c => S.worlds.filter(w => (w.cast || []).includes(c.id));
const tplOf = id => S.templates.find(t => t.id === id);
const tabOf = (cid, tid) => {
    const c = C(cid);
    if (c)
        return c.tabs.find(t => t.id === tid);
    const w = W(cid);
    return w ? wTabs(w).find(t => t.id === tid) : null
};
const E = h => EDIT ? h : '';

const DEF_L = {
    worlds: '劇本／團',
    worldCount: '個劇本／團',
    charCount: '位角色',
    allWorlds: '所有劇本',
    wChars: '角色',
    wAbout: '世界設定',
    wTimeline: '時間線',
    wGraph: '關係圖',
    wParo: 'Paro 分支',
    graphNote: '拖曳可以調整位置，點角色前往個人頁。',
    paroNote: '從本篇長出去的平行宇宙，點任一分支看詳情。',
    main: '本篇',
    refs: '設定圖',
    relOut: '{name} → 對方',
    relIn: '對方 → {name}',
    paroChars: '這個分支的角色',
    paroKids: '再延伸出去的分支',
    footer: '',
    chars: '角色',
    scnPage: '劇本／團',
    navLibrary: '作品集',
    wCast: '參加角色',
    wGraphAll: '全部關係圖',
    wMedia: '收藏'
};
const L_DESC = [
    ['worlds', '首頁的「劇本」標題、頂列「劇本」'],
    
    ['charCount', '首頁統計：角色'],
    ['allWorlds', '回到首頁的連結'],
    ['wChars', '劇本分頁：角色'],
    ['wCast', '劇本分頁：角色區標題（參加角色）'],
    ['wMedia', '劇本分頁：收藏'],
    ['chars', '首頁、頂列、角色頁的「角色」標題'],
    
    ['navLibrary', '頂列與頁面標題：作品集'],
    ['wGraphAll', '全部關係圖標題'],
    ['wAbout', '劇本分頁：世界設定'],
    ['wTimeline', '劇本分頁：時間線'],
    ['wGraph', '關係圖：頂列、劇本分頁、頁面標題'],
    ['refs', '介紹裡的設定圖標題'],
    ['relOut', '關係：角色看對方（{name} 會換成角色名）'],
    ['relIn', '關係：對方看角色'],
    ['footer', '頁尾文字（留空顯示 © 年份 網站名稱）']
];
const L = k => k === 'scnPage' ? L('worlds') : k === 'worldCount' ? '個' + L('worlds') : S.labels[k] ?? DEF_L[k] ?? '';
const TYPES = {
    intro: {
        name: '介紹',
        label: '介紹＋設定圖',
        unique: 1
    },
    gallery: {
        name: '圖庫',
        label: '圖庫'
    },
    articles: {
        name: '文章',
        label: '文章'
    },
    text: {
        name: '自由文字',
        label: '自由文字'
    },
    timeline: {
        name: '時間線',
        label: '時間線',
        unique: 1
    },
    rel: {
        name: '關係',
        label: '關係',
        unique: 1
    },
    paro: {
        name: 'Paro',
        label: 'Paro 版本',
        unique: 1
    }
};
const DEF_TABS = ['intro', 'gallery', 'articles', 'timeline', 'rel', 'paro'];
const newTab = (type, name) => ({
    id: uid(),
    type,
    name: name || TYPES[type].name,
    items:[],
    body: ''
});

const arr = a => (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object').map(x => Object.assign({
    id: uid()
}, x));
/* 修復：圖片等分類若被舊版程式誤存成「自由文字」，依內容或名稱改回原本的類型 */
function fixTab(t) {
    if (!t || (t.type !== 'text' && TYPES[t.type]) || String(t.body || '').trim())
        return t;
    const items = Array.isArray(t.items) ? t.items.filter(x => x && typeof x === 'object') : [],
    byName = Object.keys(TYPES).find(k => k !== 'text' && TYPES[k].name === t.name) || (t.name === '委託圖庫' ? 'gallery' : '');
    let type = '';
    if (t.stats)
        type = 'sheet';
    else if (items.some(x => x.img))
        type = byName === 'sprites' ? 'sprites' : 'gallery';
    else if (items.some(x => x.url))
        type = byName === 'bgm' || items.some(x => x.lyrics) ? 'bgm' : 'video';
    else if (items.length)
        type = 'articles';
    else
        type = byName;
    return type && TYPES[type] ? Object.assign({}, t, {
        type
    }) : t
}
function fixTabs(list) {
    const out = arr(list).map(fixTab);
    /* 只能有一個的分類：丟掉多出來的空白分頁 */
    const full = t => (t.items || []).length || t.stats;
    return out.filter(t => !(TYPES[t.type]?.unique && !full(t) && out.some(o => o !== t && o.type === t.type && full(o))))
}
function norm(d) {
    d = d && typeof d === 'object' ? d : {};
    d.site = Object.assign({
        title: 'TRPG 角色檔案館',
        subtitle: '',
        accent: '#d7263d',
        theme: 'auto'
    }, d.site || {});
    d.labels = Object.assign({}, DEF_L, d.labels || {});
    d.defaultTabs = Array.isArray(d.defaultTabs) ? d.defaultTabs.map(fixTab).filter(t => t && TYPES[t.type]).map(t => t.type === 'gallery' && t.name === '委託圖庫' ? Object.assign({}, t, {
        name: '圖庫'
    }) : t) : null;
    d.templates = arr(d.templates).map(
        t => Object.assign(
            {
                name: '模板'
            },
            t,
            {
                fields: arr(t.fields).map(f => Object.assign({
                    label: '',
                    long: false
                }, f))
            }
        )
    );
    d.worlds = arr(d.worlds).map(
        w => Object.assign(
            {
                name: '未命名世界',
                tagline: '',
                cover: '',
                desc: ''
            },
            w,
            {
                tabs: arr(w.tabs).filter(t => t && typeof t === 'object').map(t => Object.assign({}, t, { items: arr(t.items).filter(x => x && typeof x === 'object').map(x => x.scn ? x : Object.assign({}, x, { scn: w.id })) })),
                sections: arr(w.sections).map(s => Object.assign({
                    title: '',
                    body: ''
                }, s)),
                paros: arr(w.paros).map(p => Object.assign({
                    name: '',
                    parent: '',
                    desc: '',
                    body: '',
                    cover: ''
                }, p)),
                events: arr(w.events).map(
                    e => Object.assign({
                        date: '',
                        title: '',
                        desc: ''
                    }, e, {
                        chars: Array.isArray(e.chars) ? e.chars : []
                    })
                )
            }
        )
    );
    d.chars = arr(d.chars).map(
        c => {
            const o = Object.assign(
                {
                    worldId: '',
                    name: '未命名角色',
                    subtitle: '',
                    avatar: '',
                    paroOf: '',
                    paroUnder: ''
                },
                c,
                {
                    tags: Array.isArray(c.tags) ? c.tags : [],
                    fields: arr(c.fields).map(f => Object.assign({
                        label: '',
                        value: '',
                        long: false
                    }, f)),
                    refs: arr(c.refs),
                    relations: arr(c.relations),
                    paros: arr(c.paros).map(v => Object.assign({}, v, {
                        fields: Array.isArray(v.fields) ? v.fields : []
                    }))
                }
            );
            if (!Array.isArray(o.tabs)) {
                o.tabs = DEF_TABS.map(t => newTab(t));
                const g = o.tabs.find(t => t.type === 'gallery'),
                a = o.tabs.find(t => t.type === 'articles');
                g.items = arr(c.gallery);
                a.items = arr(c.articles)
            }
            o.tabs = fixTabs(o.tabs).map(
                t => Object.assign(
                    {},
                    t,
                    {
                        type: TYPES[t.type] ? t.type : 'text',
                        name: (t.type === 'gallery' && t.name === '委託圖庫') ? '圖庫' : (t.name ?? TYPES[t.type]?.name ?? '分類'),
                        items: arr(t.items).map(
                            g => t.type === 'gallery' ? Object.assign({}, g, {
                                with: Array.isArray(g.with) ? g.with.filter(x => typeof x === 'string') : []
                            }) : g
                        ),
                        body: t.body || ''
                    }
                )
            );
            delete o.gallery;
            delete o.articles;
            return o
        }
    );
    return d
}
/* ---------- look ---------- */
const THEME0 = document.documentElement.getAttribute('data-theme');
function lum(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m)
        return 0;
    const n = parseInt(m[1], 16);
    const f = v => {
        v /= 255;
        return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
    };
    return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255)
}
function applyLook() {
    const r = document.documentElement,
    a = S.site.accent || '#d7263d';
    r.style.setProperty('--ac', a);
    r.style.setProperty('--on-ac', lum(a) > .32 ? '#111' : '#fff');
    const t = S.site.theme;
    if (t === 'light' || t === 'dark')
        r.setAttribute('data-theme', t);
    else
        if (THEME0)
            r.setAttribute('data-theme', THEME0);
        else
            r.removeAttribute('data-theme');
    document.title = S.site.title || 'TRPG 角色檔案館'
}

/* ========== 各個頁面的畫面：首頁、劇本、角色、設定、關係圖 ========== */
/* ---------- small renderers ---------- */
const ph = n => `<div class="ph"><span>${esc(first(n))}</span></div>`;
const pic = (src, name, group, cap) => src ? `<img ${IM(src)} alt="${esc(name)}" loading="lazy" decoding="async" draggable="false"${group ? ` data-zoom data-group="${group}" data-cap="${esc(cap ?? name)}"` : ''}>` : ph(name);
const empty = (t, extra = '') => `<div class="empty"><span>${t}</span>${extra}</div>`;
const ed = (key, text, tag = 'span') => EDIT ? `<${tag} class="ced" contenteditable="${CE}" spellcheck="false" data-edit="${esc(key)}" data-lbl="${esc(key)}">${esc(text)}</${tag}>` : `<${tag} data-lbl="${esc(key)}">${esc(text)}</${tag}>`;
const lbl = (key, text) => `<span data-lbl="${esc(key)}">${esc(text)}</span>`;
const grip = (cls = '') => `<span class="grip ${cls}" title="拖曳排序" aria-label="拖曳排序">${ic('grip')}</span>`;
function ctl(kind, p, id, o = {}) {
    const t = o.t ? ` data-t="${o.t}"` : '';
    const b = (act,
    icon,
    label) => `<button class="ib sm" data-act="${act}" data-p="${p}" data-id="${id}"${t} aria-label="${label}" title="${label}">${ic(icon)}</button>`;
    return `<span class="ctl">${o.grip === false ? '' : grip()}${o.extra || ''}${o.edit === false ? '' : b('ed' + kind, 'edit', '編輯')}${b('del' + kind, 'trash', '刪除')}</span>`
}
const credit = (artist, link) => {
    if (!artist)
        return '';
    const u = safeUrl(link),
    h = `${ic('brush')}<span>${esc(artist)}</span>`;
    return u ? `<a class="crc" href="${esc(u)}" target="_blank" rel="noopener" title="繪師：${esc(artist)}" aria-label="繪師：${esc(artist)}">${h}</a>` : `<span class="crc" title="繪師：${esc(artist)}" aria-label="繪師：${esc(artist)}">${h}</span>`
};
const capA = (cap, artist) =>[cap, artist ? '繪師：' + artist : ''].filter(Boolean).join(' · ');
const mav = list => list.length ? `<span class="mav">${list.slice(0, 4).map(c => `<span>${pic(c.avatar, c.name)}</span>`).join('')}</span>` : '';
function tabsBar(base, tabs, cur, sortP, extra = '') {
    return `<nav class="tabs" aria-label="分頁"${sortP ? ` data-sort="Tab" data-p="${sortP}" data-whole` : ''}>${tabs.map(
        t => `<a href="#${base}-${t.k}" class="${t.k === cur ? 'on' : ''}"${t.k === cur ? ' aria-current="page"' : ''}${sortP ? ` data-sid="${t.k}" draggable="false"` : ''}>${lbl(t.key, t.l)}${t.n ? `<span>${t.n}</span>` : ''}</a>`
    ).join('')}${extra}</nav>`
}

/* ---------- router ---------- */
function parse(h) {
    h = decodeURIComponent((h || '').replace(/^#/, ''));
    let m;
    if (h === 'settings')
        return {
            v: 'settings'
        };
    if (m = /^w-([a-z0-9]+)(?:-([a-z]+))?$/.exec(h))
        return {
            v: 'world',
            id: m[1],
            tab: m[2] || 'chars'
        };
    if (m = /^p-([a-z0-9]+)-([a-z0-9]+)$/.exec(h))
        return {
            v: 'paro',
            id: m[1],
            pid: m[2]
        };
    if (m = /^c-([a-z0-9]+)(?:-([a-z0-9]+))?(?:-([a-z0-9]+))?$/.exec(h))
        return {
            v: 'char',
            id: m[1],
            tab: m[2] || '',
            item: m[3] || ''
        };
    return {
        v: 'home'
    }
}
function go(h) {
    R = parse(h);
    try {
        if (location.hash.slice(1) !== h)
            history.pushState(null, '', '#' + h)
    } catch (e) {}
    render()
}
window.addEventListener('popstate', () => {
    if (READY)
        R = parse(location.hash);
    render()
});
window.addEventListener(
    'hashchange',
    () => {
        const r = parse(location.hash);
        if (JSON.stringify(r) !== JSON.stringify(R)) {
            R = r;
            render()
        }
    }
);
const charTab = (c, type) => c.tabs.find(t => t.type === type);
const charLink = (c, type) => {
    const t = type && charTab(c, type);
    return '#c-' + c.id + (t ? '-' + t.id : '')
};

function render() {
    if (!READY)
        return;
    ROs.splice(0).forEach(o => o.disconnect());
    GR = [];
    if (R.v === 'world' && !W(R.id))
        R = {
            v: 'home'
        };
    if (R.v === 'paro' && !(W(R.id) && W(R.id).paros.some(p => p.id === R.pid)))
        R = W(R.id) ? {
            v: 'world',
            id: R.id,
            tab: 'paro'
        } : {
            v: 'home'
        };
    if (R.v === 'char' && !C(R.id))
        R = {
            v: 'home'
        };
    const body = R.v === 'world' ? vWorld(W(R.id), R.tab) : R.v === 'paro' ? vParo(W(R.id), W(R.id).paros.find(p => p.id === R.pid)) : R.v === 'char' ? vChar(C(R.id), R.tab, R.item) : R.v === 'settings' ? vSettings() : vHome();
    const page = R.v + (R.id || ''),
    tabX = page === lastPage ? $('.tabs', app)?.scrollLeft || 0 : 0;
    lastPage = page;
    app.innerHTML = topbar() + '<main>' + body + '</main>' + footer();
    const bar = $('.tabs', app);
    if (bar)
        bar.scrollLeft = tabX;
    const key = R.v + (R.id || '') + (R.pid || '') + (R.item || '');
    if (key !== lastKey) {
        lastKey = key;
        window.scrollTo(0, 0)
    }
    mountGraphs();
    if (EDIT)
        mdBars(app)
}

function topbar() {
    let cr = '';
    const sep = '<span>/</span>';
    if (R.v === 'world' || R.v === 'paro') {
        const w = W(R.id);
        cr = `${sep}<a href="#w-${w.id}">${lbl('world:' + w.id + ':name',
        w.name)}</a>`;
        if (R.v === 'paro') {
            const p = w.paros.find(x => x.id === R.pid);
            cr += `${sep}<a href="#w-${w.id}-paro">${lbl('label:wParo', L('wParo'))}</a>${sep}<a href="#p-${w.id}-${p.id}">${lbl('paro:' + w.id + ':' + p.id + ':name', p.name)}</a>`
        }
    }
    if (R.v === 'char') {
        const c = C(R.id),
        w = null;
        cr = (w ? `${sep}<a href="#w-${w.id}">${lbl('world:' + w.id + ':name',
        w.name)}</a>` : '') + `${sep}<a href="#c-${c.id}">${lbl('char:' + c.id + ':name', c.name)}</a>`
    }
    if (R.v === 'settings')
        cr = sep + '<a href="#settings">設定</a>';
    return `<header class="top"><a class="brand" href="#"><i></i>${lbl('site:title', S.site.title)}</a><nav class="crumbs" aria-label="位置">${cr}</nav><div class="tools"><button class="btn sm ${statusInfo()[1]}" data-act="sync" title="雲端硬碟儲存狀態">${ic('cloud')}<span>${statusInfo()[0]}</span></button><button class="btn sm " data-act="toggleEdit" title="${EDIT ? '切換成訪客看到的樣子' : '開啟編輯'}">${ic(EDIT ? 'eye' : 'edit')}<span>${EDIT ? '預覽' : '編輯'}</span></button><a class="ib" href="#settings" aria-label="設定" title="設定">${ic('gear')}</a></div></header>`
}
function footer() {
    if (R.v === 'graph')
        return '';
    const f = L('footer') || `© ${new Date().getFullYear()} ${S.site.title}`;
    return `<footer class="foot"><span>${esc(f)}</span><span>${GUEST ? '訪客模式：資料只存在這個瀏覽器' : '資料存在你的 Google 雲端硬碟'}</span></footer>`
}

/* ---------- home ---------- */
/* 排列方式：S.site.lay = {chars:'grid'|'list', worlds:'grid'|'list'}，只有編輯模式看得到切換鈕，訪客會看到你選的排列 */
const lay = k => {
    const m = S.site.lay || {};
    const v = m[k] !== undefined ? m[k] : (k.startsWith('lib-') ? m.lib : undefined);
    return v === 'list' ? 'list' : 'grid'
};
/* 作品集：圖片、故事、影片、BGM 各自一組排列方式與每列數量 */
const libK = () => 'lib-' + fk;
/* 每列幾個：S.site.cols，手機與電腦各存一份（手機的 key 後面加 -m） */
const mqPhone = matchMedia('(max-width:640px)');
const colKey = k => k + (lay(k) === 'list' ? '-l' : '') + (mqPhone.matches ? '-m' : '');
const colsOf = k => {
    const n = +(S.site.cols || {})[colKey(k)];
    return n >= 1 && n <= 10 ? Math.min(6, Math.round(n)) : 0
};
const colsStyle = k => colsOf(k) ? ` style="grid-template-columns:repeat(${colsOf(k)},minmax(0,1fr))"` : '';
const colSlider = k => E(
    `<label class="colr"><input type="range" min="1" max="6" step="1" value="${colsOf(k) || (lay(k) === 'list' ? 1 : mqPhone.matches ? 3 : 5)}" data-cols="${k}" aria-label="每列幾個"><span class="cv">${colsOf(k) || ''}</span><small>個／列</small></label>`
);
const layBar = k => E(
    `<div class="seg lay" role="group" aria-label="排列方式">${[['grid', '圖表'], ['list', '列表']].map(
        ([v, l]) => `<button type="button" data-act="lay" data-k="${k}" data-v="${v}" class="${lay(k) === v ? 'on' : ''}" aria-pressed="${lay(k) === v}" aria-label="${l}" title="${l}">${ic(v)}</button>`
    ).join('')}</div>${colSlider(k)}`
);
const ccard = (c, sid, g) => CARD.ccard(c, sid, g), crow = (c, sid, g) => CARD.crow(c, sid, g);
const charList = (cs, sid) => {
    const srt = !sid && window.CSORT,
    list = srt ? CSORT.apply(window.CFILT ? CFILT.apply(cs) : cs) : cs,
    dr = !!srt && CSORT.canDrag(),
    at = dr ? ' data-sort="Char"' : '';
    if (srt && !list.length && cs.length)
        return empty('沒有符合篩選的角色，點上面的篩選圖示可以改成顯示全部。');
    return lay('chars') === 'list' ? `<div class="lrows" data-colgrid="chars"${colsStyle('chars')}${at}>${list.map(c => crow(c, sid || dr, dr)).join('')}</div>` : `<div class="cgrid" data-colgrid="chars"${colsStyle('chars')}${at}>${list.map(c => ccard(c, sid || dr, dr)).join('')}</div>`
};
const wrow = w => CARD.wrow(withCover(w));
const worldList = ws => lay('worlds') === 'list' ? `<div class="lrows" data-sort="World" data-colgrid="worlds"${colsStyle('worlds')}>${ws.map(wrow).join('')}</div>` : `<div class="wgrid" data-sort="World" data-colgrid="worlds"${colsStyle('worlds')}>${ws.map(wcard).join('')}</div>`;
function vHome() {
    if (R.v === 'library')
        return vLib();
    if (R.v === 'scenarios')
        return vScn();
    if (R.v === 'characters')
        return vChars();
    if (R.v === 'graph')
        return vGraphPage();
    const ws = S.worlds;
    return `<section class="hero"><h1>${ed('site:title', S.site.title)}</h1>${S.site.subtitle || EDIT ? `<p>${ed('site:subtitle',
    S.site.subtitle)}</p>` : ''}<div class="stat"><div class="jmp" data-act="jump" data-to="home-worlds" role="link" tabindex="0"><b>${ws.length}</b>${ed('label:worldCount', L('worldCount'))}</div><div class="jmp" data-act="jump" data-to="home-chars" role="link" tabindex="0"><b>${window.CFILT ? CFILT.apply(S.chars).length : S.chars.length}</b>${ed('label:charCount', L('charCount'))}</div></div>${S.sample && EDIT ? '<p class="smp">目前是範例內容。虛線框起來的文字都可以直接點開修改；卡片右上角的把手可以拖曳排序。</p>' : ''}</section><hr class="hr">
 <section class="band" id="home-chars"><div class="sec-h phead"><h2>${ed('label:chars', L('chars'))}</h2><div class="row">${E(`<button class="btn sm pri" data-act="addChar">${ic('plus')}新增角色</button>`)}${CSORT.bar()}${window.CFILT ? CFILT.bar() : ''}</div><div class="row vbar">${layBar('chars')}</div></div>${S.chars.length ? charList(S.chars) : empty('還沒有角色。')}</section>
 <section class="band" id="home-worlds"><div class="sec-h phead"><h2>${ed('label:worlds', L('worlds'))}</h2><div class="row">${E(`<button class="btn sm pri" data-act="addWorld">${ic('plus')}新增劇本</button>`)}</div><div class="row vbar">${layBar('worlds')}</div></div>
 ${ws.length ? worldList(ws) : empty('還沒有劇本。', EDIT ? `<button class="btn sm pri" data-act="addWorld">${ic('plus')}建立第一個劇本</button>` : '')}</section>`
}
function vChars() {
    const found = SEARCH.findChars(),
    list = window.CFILT ? CFILT.apply(found) : found,
    on = SEARCH.active('characters');
    return `<section class="band"><div class="sec-h phead"><h2>${ed('label:chars', L('chars'))}</h2>${S.chars.length ? SEARCH.box('characters') : ''}<div class="row">${E(`<button class="btn sm pri" data-act="addChar">${ic('plus')}新增角色</button>`)}${CSORT.bar()}${window.CFILT ? CFILT.bar() : ''}</div><div class="row vbar">${layBar('chars')}</div></div><div class="sres">${on ? `<p class="sinfo" role="status">找到 ${list.length} 位角色</p>` : ''}${found.length ? charList(found) : on ? empty('沒有符合的角色。') : empty('還沒有角色。', EDIT ? `<button class="btn sm pri" data-act="addChar">${ic('plus')}新增角色</button>` : '')}</div></section>`
}
function wcard(w) {
    return CARD.wcard(withCover(w))
}

/* ---------- world ---------- */
function vWorld(w, tab) {
    const cs = charsOf(w.id);
    const tabs = [
        {
            k: 'chars',
            key: 'label:wChars',
            l: L('wChars'),
            n: cs.length
        },
        {
            k: 'about',
            key: 'label:wAbout',
            l: L('wAbout')
        },
        {
            k: 'timeline',
            key: 'label:wTimeline',
            l: L('wTimeline'),
            n: w.events.length
        },
        {
            k: 'graph',
            key: 'label:wGraph',
            l: L('wGraph')
        },
        {
            k: 'media',
            key: 'label:wMedia',
            l: L('wMedia'),
            n: wMediaCount(w)
        }
    ];
    const body = tab === 'about' ? wAbout(w) : tab === 'timeline' ? timeline(w, null) : tab === 'graph' ? wGraph(w, cs) : tab === 'media' ? wMedia(w) : wChars(w, cs);
    return `<section class="whead">${wCover(w) ? `<div class="bg"><img src="${esc(U(wCover(w)))}" alt=""></div>` : ''}<div class="in"><a class="back" href="#">${ic('back')}${lbl('label:allWorlds', L('allWorlds'))}</a><h1>${ed('world:' + w.id + ':name', w.name)}</h1>${w.tagline || EDIT ? `<p>${ed('world:' + w.id + ':tagline', w.tagline)}</p>` : ''}${w.author || w.url ? `<div class="row" style="margin-top:12px">${w.author ? `<span>作者：${esc(w.author)}</span>` : ''}${safeUrl(w.url) ? `<a class="btn sm" href="${esc(w.url)}" target="_blank" rel="noopener">${ic('link')}劇本連結</a>` : ''}</div>` : ''}${E(
        `<div class="row" style="margin-top:18px"><button class="btn sm" data-act="editWorld" data-id="${w.id}">${ic('img')}封面與簡介</button><button class="btn sm" data-act="delWorld" data-id="${w.id}">${ic('trash')}刪除</button></div>`
    )}</div></section>
 ${tabsBar('w-' + w.id, tabs, tab)}<section class="band">${body}</section>`
}
function wChars(w, cs) {
    return `<div class="sec-h"><h2>${ed('label:wCast', L('wCast'))}</h2><div class="row">${layBar('chars')}${E(
        `<button class="btn" data-t="cast" data-k="${w.id}">選擇現有角色</button><button class="btn sm pri" data-act="addChar" data-w="${w.id}">${ic('plus')}新增角色</button>`
    )}</div></div>
 ${cs.length ? charList(cs, true) : empty(
        '這個劇本還沒有角色。',
        EDIT ? `<button class="btn sm pri" data-act="addChar" data-w="${w.id}">${ic('plus')}新增角色</button>` : ''
    )}`
}
function wAbout(w) {
    const has = w.desc || w.sections.length;
    return `<div class="sec-h"><h2>${ed('label:wAbout', L('wAbout'))}</h2>${E(
        `<div class="row"><button class="btn" data-act="editWorld" data-id="${w.id}">${ic('edit')}編輯總覽</button><button class="btn sm pri" data-act="addSec" data-w="${w.id}">${ic('plus')}新增設定段落</button></div>`
    )}</div>
 ${w.desc ? `<div class="prose lead">${fmt(w.desc)}</div>` : ''}${!has ? empty('尚未撰寫世界設定。') : ''}
 <div data-sort="Sec" data-p="${w.id}">${w.sections.map(
        s => `<article data-sid="${s.id}" style="margin-top:44px;max-width:760px"><div class="sec-h" style="margin-bottom:10px"><h2>${esc(s.title)}</h2>${E(ctl('Sec',
        w.id,
        s.id))}</div><div class="prose">${fmt(s.body)}</div></article>`
    ).join('')}</div>`
}
function timeline(w, cid, t) {
    const cs = charsOf(w.id);
    let f = cid || evF;
    if (!cid && f !== 'all' && !cs.some(c => c.id === f))
        f = 'all';
    const evs = f === 'all' ? w.events : w.events.filter(e => e.chars.includes(f));
    const filt = cid || !cs.length ? '' : `<div class="fchips" role="group" aria-label="篩選角色">${[['all', '全部'], ...cs.map(c =>[c.id, c.name])].map(
        ([k, l]) => `<button class="${k === f ? 'on' : ''}" data-act="evF" data-id="${k}">${esc(l)}</button>`
    ).join('')}</div>`;
    const h = t ? ed('tab:' + cid + ':' + t.id, t.name) : ed('label:wTimeline', L('wTimeline'));
    return `<div class="sec-h"><h2>${h}</h2>${E(
        `<button class="btn sm pri" data-act="addEv" data-p="${w.id}" data-c="${cid || ''}">${ic('plus')}新增事件</button>`
    )}</div>${cid ? `<p class="note">來自「${esc(w.name)}」的時間線，只顯示和這個角色有關的事件。</p>` : ''}${filt}
 ${evs.length ? `<ol class="tl" data-sort="Ev" data-p="${w.id}">${evs.map(
        e => `<li class="ev" data-sid="${e.id}"><span class="dot"></span><div class="dt">${esc(e.date)}</div><div class="bd"><div class="eh"><h3>${esc(e.title)}</h3>${E(ctl('Ev', w.id, e.id))}</div>${e.desc ? `<div class="prose">${fmt(e.desc)}</div>` : ''}${chipsOf(e.chars.map(C).filter(Boolean), e)}</div></li>`
    ).join('')}</ol>` : empty(cid ? '這個角色還沒有相關事件。' : '還沒有事件。')}`
}
const chipsOf = (list, ev) => list.length ? `<div class="chips">${list.map(
    c => {
        const age = ev && ev.per && ev.per[c.id] && ev.per[c.id].date;
        return `<a class="chip" href="#c-${c.id}"><span class="a">${pic(c.avatar,
        c.name)}</span>${esc(c.name)}${age ? `<small style="opacity:.65">${esc(age)}</small>` : ''}</a>`
    }
).join('')}</div>` : '';
/* 把關係資料整理成圖上的線：同一對角色只合併成一組，不再互相蓋掉 */
function relEdges(items) {
    const m = new Map();
    const add = (a, b, label, mu) => {
        if (!label)
            return;
        const k = a < b ? a + '|' + b : b + '|' + a;
        let e = m.get(k);
        if (!e) {
            e = { a: a < b ? a : b, b: a < b ? b : a, f: [], g: [], mu: false };
            m.set(k, e)
        }
        const side = e.a === a ? e.f : e.g;
        if (!side.includes(label))
            side.push(label);
        if (mu)
            e.mu = true
    };
    items.forEach(({ o, t, r }) => {
        add(o, t, r.label, r.mutual);
        add(t, o, r.mutual ? r.label : r.rlabel, r.mutual)
    });
    const out = [];
    m.forEach(e => {
        if (e.mu)
            out.push({ a: e.a, b: e.b, label: [...new Set([...e.f, ...e.g])].join('／'), mutual: true });
        else {
            if (e.f.length)
                out.push({ a: e.a, b: e.b, label: e.f.join('／'), mutual: false });
            if (e.g.length)
                out.push({ a: e.b, b: e.a, label: e.g.join('／'), mutual: false })
        }
    });
    return out
}
/* 設定關掉「顯示別人的角色」時，關係圖不畫別人的角色（全部都是別人的就照畫，免得空白） */
const graphHide = c => S.site.graphOthers === false && !!window.PLMINE && PLMINE.names().length > 0 && !PLMINE.isMine(c);
const isOther = c => !!window.PLMINE && PLMINE.names().length > 0 && !PLMINE.isMine(c);
/* 關係圖頭像：套用和角色主圖一樣的裁切（位置 + 縮放），而不是永遠置中裁切 */
const AVD = new Map();
function avDim(src, redraw) {
    if (AVD.has(src))
        return AVD.get(src);
    AVD.set(src, null);
    const id = driveId(src);
    Promise.resolve(id ? imageURL('full', id) : src).then(u => {
        const im = new Image();
        im.onload = () => {
            if (im.naturalWidth) {
                AVD.set(src, { w: im.naturalWidth, h: im.naturalHeight });
                redraw && redraw()
            }
        };
        im.src = u
    }).catch(() => {});
    return null
}
function avImg(n, r, dom, redraw) {
    const href = esc(U(n.avatar)), clip = `url(#cp-${dom})`, d = avDim(n.avatar, redraw);
    if (!d)
        return `<image href="${href}" x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="${clip}"/>`;
    const p = (n.avatarPos || '').split(' '),
    num = (v, dflt, a, b, div = 1) => isNaN(parseFloat(v)) ? dflt : Math.min(b, Math.max(a, parseFloat(v) / div)),
    px = num(p[0], .5, 0, 1, 100), py = num(p[1], .5, 0, 1, 100), z = num(p[2], 1, 1, 4),
    D = 2 * r, sc = Math.max(D / d.w, D / d.h) * z, w = d.w * sc, h = d.h * sc;
    return `<image href="${href}" x="${(-r + px * (D - w)).toFixed(2)}" y="${(-r + py * (D - h)).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" preserveAspectRatio="none" clip-path="${clip}"/>`
}
function graphData(w, cs) {
    const kept = cs.filter(c => !graphHide(c));
    if (kept.length)
        cs = kept;
    const ids = new Set(cs.map(c => c.id)),
    all = w.id === 'all',
    items = [];
    cs.forEach(
        c => c.relations.forEach(
            r => {
                /* 沒指定劇本的關係（在「全部關係」牽的）兩人都在這個劇本裡就也畫出來；指定了別的劇本才排除 */
                if (!ids.has(r.to) || r.to === c.id || (!all && r.scn && r.scn !== w.id))
                    return;
                items.push({ o: c.id, t: r.to, r })
            }
        )
    );
    return {
        key: 'w' + w.id,
        nodes: cs,
        edges: relEdges(items),
        center: null
    }
}
const gctl = () => `<div class="gctl"><button type="button" data-gz="in" aria-label="放大">+</button><button type="button" data-gz="out" aria-label="縮小">−</button><button type="button" data-gz="fit" aria-label="縮到看得到全部">${ic('fit')}</button></div>`;
/* 劇本頁與角色頁的關係圖是「預覽」，點一下會展開成無邊界畫布 */
function wGraph(w, cs) {
    const all = w.id === 'all';
    if (cs.length)
        GR.push(graphData(w, cs));
    return `<div class="sec-h"><h2>${all ? ed('label:wGraphAll', L('wGraphAll')) : ed('label:wGraph', L('wGraph'))}</h2>${E(`<button class="btn sm pri" data-t="link" data-k="${w.id}">${ic('plus')}牽線</button>`)}</div>${cs.length ? `<div class="fig" data-graph="w${w.id}" data-title="${esc(all ? '全部關係圖' : w.name + '・關係圖')}"><svg role="img" aria-label="角色關係圖"></svg></div>` : empty('先加入角色，才能畫出關係圖。')}`
}
/* 頂列「關係圖」：直接就是無邊界畫布，可以切換看哪個劇本 */
let gScn = 'all';
function vGraphPage() {
    if (gScn !== 'all' && !W(gScn))
        gScn = 'all';
    const w = gScn === 'all' ? {
        id: 'all'
    } : W(gScn),
    cs = gScn === 'all' ? S.chars : charsOf(gScn);
    const sel = `<select data-gsel aria-label="選擇劇本" style="width:auto"><option value="all">全部劇本</option>${S.worlds.map(x => `<option value="${x.id}" ${x.id === gScn ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
    const shown = SEARCH.findGraph(cs), on = SEARCH.active('graph');
    if (shown.length) {
        const g = graphData(w, shown);
        if (on) {
            g.key += '-q';
            delete POS[g.key]
        }
        GR.push(g)
    }
    return `<section class="gpage"><div class="gtop"><h2>${ed('label:wGraph', L('wGraph'))}</h2>${cs.length ? SEARCH.box('graph') : ''}<div class="row">${sel}${E(`<button class="btn pri sm" data-t="link" data-k="${gScn}">${ic('plus')}牽線</button>`)}</div></div><div class="sres gres">${on ? `<p class="sinfo" role="status" style="margin:0;padding:0 max(4vw,14px) 8px">顯示 ${shown.length} 位角色</p>` : ''}${shown.length ? `<div class="fig free" data-graph="w${w.id}${on ? '-q' : ''}"><svg role="img" aria-label="角色關係圖"></svg>${gctl()}</div>` : empty(on ? '沒有符合的角色。' : '先加入角色，才能畫出關係圖。')}</div></section>`
}
document.addEventListener(
    'change',
    e => {
        const t = e.target;
        if (t.dataset && t.dataset.gav !== undefined) {
            S.site.graphAvatar = t.checked;
            save();
            render()
        }
    }
);
document.addEventListener(
    'change',
    e => {
        const t = e.target;
        if (!t.dataset || t.dataset.nav === undefined)
            return;
        const hide = new Set(S.site.hideNav || []);
        if (t.checked)
            hide.delete(t.dataset.nav);
        else
            hide.add(t.dataset.nav);
        if (NAV.every(([k]) => hide.has(k)))
            hide.delete(t.dataset.nav);
        S.site.hideNav = [...hide];
        save();
        render()
    }
);
document.addEventListener(
    'change',
    e => {
        const t = e.target;
        if (t.dataset && t.dataset.gsel !== undefined) {
            gScn = t.value || 'all';
            render()
        }
    }
);

/* ---------- paro ---------- */
function paroKids(w, p) {
    return w.paros.filter(x => (w.paros.some(y => y.id === x.parent) ? x.parent : '') === p)
}
function paroAnc(w, p) {
    const out = [];
    let q = w.paros.find(x => x.id === p.parent),
    g = 0;
    while (q && g++ < 20) {
        out.unshift(q);
        const par = q.parent;
        q = w.paros.find(x => x.id === par)
    }
    return out
}
function paroPath(w, pid) {
    const p = w.paros.find(x => x.id === pid);
    return p ? [...paroAnc(w, p), p].map(x => x.name).join(' › ') : ''
}
const lnkOf = c => c && c.paroOf && c.paroOf !== (c.cid || c.id) ? C(c.paroOf) : null;
const links = () => {
    const out = S.chars.slice();
    S.chars.forEach(
        c => {
            const cw = W(c.worldId);
            c.paros.forEach(
                v => {
                    if (v.paroOf && v.paroOf !== c.id && (v.paroUnder || !lnkOf(c)))
                        out.push(
                            {
                                _v: 1,
                                id: 'v:' + v.id,
                                cid: c.id,
                                worldId: c.worldId,
                                paroOf: v.paroOf,
                                paroUnder: v.paroUnder || '',
                                name: v.title || c.name,
                                avatar: v.img || c.avatar,
                                avatarPos: v.img ? v.imgPos || '' : c.avatarPos || '',
                                subtitle: cw ? paroPath(cw, v.paroId) : '',
                                href: `#p-${c.worldId}-${v.paroId}`,
                                paros:[]
                            }
                        )
                }
            )
        }
    );
    return out
};
const linksTo = cid => links().filter(x => x.id !== cid && x.paroOf === cid);
const chainW = cid => {
    const out = [],
    seen = new Set();
    let c = C(cid);
    while (c && !seen.has(c.id)) {
        seen.add(c.id);
        if (!out.includes(c.worldId))
            out.push(c.worldId);
        c = lnkOf(c)
    }
    return out
};
const uW = x => {
    if (!x.paroUnder)
        return '';
    const w = S.worlds.find(w => w.paros.some(p => p.id === x.paroUnder));
    return w && lnkOf(x) && chainW(x.paroOf).includes(w.id) ? w.id : ''
};
const linkedIn = w => links().filter(
    x => {
        const o = lnkOf(x);
        if (!o || x.worldId === w.id)
            return false;
        const u = uW(x);
        return u ? u === w.id : o.worldId === w.id
    }
);
const linkUnder = (w, x) => x.paroUnder && w.paros.some(p => p.id === x.paroUnder) ? x.paroUnder : '';
const versOf = (w, pid) => {
    const a = S.chars.filter(c => c.paros.some(v => v.paroId === pid));
    linkedIn(w).forEach(x => {
        if (linkUnder(w, x) === pid && !a.includes(x))
            a.push(x)
    });
    return a
};
const extNodes = w => {
    const g = new Map();
    linkedIn(w).filter(x => !linkUnder(w, x)).forEach(x => {
        if (!g.has(x.worldId))
            g.set(x.worldId, []);
        g.get(x.worldId).push(x)
    });
    return [...g].filter(([wid]) => W(wid)).map(
        ([wid, cs]) => ({
            id: '@' + wid,
            ext: true,
            wid,
            name: W(wid).name,
            cs,
            seen: new Set([w.id, wid])
        })
    )
};
const rootKids = w =>[...paroKids(w, ''), ...extNodes(w)];
const grpW = xs => {
    const g = new Map();
    xs.forEach(x => {
        if (!g.has(x.worldId))
            g.set(x.worldId, []);
        g.get(x.worldId).push(x)
    });
    return g
};
function remoteNodes(wid, cs, seen, under) {
    const rw = W(wid);
    if (!rw)
        return [];
    const ids = new Set(cs.map(c => c.id)),
    rel = new Set();
    rw.paros.forEach(
        p => {
            if (cs.some(c => c.paros.some(v => v.paroId === p.id && !(v.paroOf && C(v.paroOf) && v.paroUnder)))) {
                rel.add(p.id);
                paroAnc(rw, p).forEach(a => rel.add(a.id))
            }
        }
    );
    const out = paroKids(rw, under).filter(p => rel.has(p.id)).map(
        p => ({
            id: '~' + wid + p.id,
            rb: true,
            wid,
            pid: p.id,
            name: p.name,
            desc: p.desc,
            cs,
            seen
        })
    );
    const ch = links().filter(
        x => ids.has(x.paroOf) && !ids.has(x.id) && !seen.has(x.worldId) && (!uW(x) || uW(x) === wid) && ((x.paroUnder && rel.has(x.paroUnder)) ? x.paroUnder : '') === under
    );
    return out.concat(
        [...grpW(ch)].filter(([k]) => W(k)).map(
            ([k, xs]) => ({
                id: '@' + k,
                ext: true,
                wid: k,
                name: W(k).name,
                cs: xs,
                seen: new Set([...seen, k])
            })
        )
    )
}
function kidsOf(w, p) {
    if (!p)
        return rootKids(w);
    if (p.ext)
        return remoteNodes(p.wid, p.cs, p.seen, '');
    if (p.rb)
        return remoteNodes(p.wid, p.cs, p.seen, p.pid);
    let extra = [];
    grpW(linkedIn(w).filter(x => linkUnder(w, x) === p.id)).forEach((xs, k) => {
        extra = extra.concat(remoteNodes(k, xs, new Set([w.id, k]), ''))
    });
    return paroKids(w, p.id).concat(extra)
}
function linksDeep(cid) {
    const out = [],
    seen = new Set([cid]),
    q = [cid],
    all = links();
    while (q.length) {
        const id = q.shift();
        all.forEach(
            x => {
                if (x.paroOf === id && !seen.has(x.id) && x.cid !== cid) {
                    seen.add(x.id);
                    out.push(x);
                    if (!x._v)
                        q.push(x.id)
                }
            }
        )
    }
    return out
}
const extHtml = (n, st) => n.p.rb ? (() => {
    const p = n.p,
    rw = W(p.wid),
    vs = p.cs.filter(c => c.paros.some(v => v.paroId === p.pid && !(v.paroOf && C(v.paroOf) && v.paroUnder)));
    return `<a class="pn ext" href="#p-${p.wid}-${p.pid}" ${st} title="${esc(p.desc || '')}"><b><span class="nm">${esc(p.name)}</span><span class="lki">${ic('link')}</span></b><small>${mav(vs)}${esc(rw ? rw.name : '')}</small></a>`
})() : `<a class="pn ext" href="#w-${n.p.wid}" ${st} title="前往「${esc(n.p.name)}」"><b><span class="nm">${esc(n.p.name)}</span><span class="lki">${ic('link')}</span></b><small>${mav(n.p.cs)}${esc(n.p.cs.map(c => c.name).join('、'))}</small></a>`;
function lkCards(list) {
    return list.length ? `<div class="lks">${list.map(
        x => {
            const xw = W(x.worldId);
            return `<a class="lk" href="${x.href || '#c-' + x.id}"><span class="av">${pic(x.avatar,
            x.name)}</span><span class="t"><b>${esc(x.name)}</b><small>${esc(xw ? xw.name : '')}${x.subtitle ? ' · ' + esc(x.subtitle) : ''}</small></span>${ic('link')}</a>`
        }
    ).join('')}</div>` : ''
}
function paroTreeV(w) {
    const IN = 26,
    NH = 56,
    RH = 68,
    Wt = Math.max(260, Math.min(innerWidth, 600) - 32);
    const rows = [];
    const walk = (p, depth, parentRow) => {
        const n = {
            p,
            depth,
            row: rows.length,
            parentRow
        };
        rows.push(n);
        if (depth < 12)
            kidsOf(w, p).forEach(k => walk(k, depth + 1, n.row))
    };
    walk(null, 0, -1);
    const X = n => n.depth * IN,
    Y = n => n.row * RH,
    Ht = rows.length * RH - (RH - NH);
    let paths = '';
    rows.forEach(
        n => {
            if (n.parentRow < 0)
                return;
            const pa = rows[n.parentRow],
            x1 = X(pa) + 14,
            y1 = Y(pa) + NH,
            x2 = X(n),
            y2 = Y(n) + NH / 2;
            paths += `<path class="pbr" stroke-width="${Math.max(1.4, 4 - pa.depth * 1.1)}" d="M${x1} ${y1}V${y2 - 12}Q${x1} ${y2} ${x1 + 12} ${y2}H${x2}"/>`
        }
    );
    const html = rows.map(
        n => {
            const st = `style="left:${X(n)}px;top:${Y(n)}px;width:${Wt - X(n)}px;height:${NH}px"`;
            if (!n.p)
                return `<a class="pn root" href="#w-${w.id}-about" ${st}><b>${esc(L('main'))}</b><small>${esc(w.name)}</small></a>`;
            if (n.p.ext || n.p.rb)
                return extHtml(n, st);
            const vs = versOf(w, n.p.id), k = kidsOf(w, n.p).length;
            return `<a class="pn" href="#p-${w.id}-${n.p.id}" ${st}><b>${esc(n.p.name)}</b><small>${mav(vs)}${vs.length ? vs.length + ' 位角色' : '尚無角色'}${k ? ` · ${k} 分支` : ''}</small></a>`
        }
    ).join('');
    return `<div class="ptree" style="width:${Wt}px;height:${Ht}px;max-width:100%"><svg width="${Wt}" height="${Ht}" aria-hidden="true">${paths}</svg>${html}</div>`
}
function paroTree(w) {
    if (innerWidth < 600)
        return paroTreeV(w);
    const sm = false,
    NW = sm ? 138 : 190,
    NH = sm ? 58 : 62,
    GX = sm ? 30 : 60,
    RH = NH + (sm ? 14 : 20);
    let leaf = 0,
    maxD = 0;
    const nodes = [];
    const build = (p, depth) => {
        const n = {
            p,
            depth,
            kids:[]
        };
        maxD = Math.max(maxD, depth);
        const ks = depth < 12 ? kidsOf(w, p) : [];
        ks.forEach(k => n.kids.push(build(k, depth + 1)));
        if (!n.kids.length)
            n.y = leaf++;
        else
            n.y = (n.kids[0].y + n.kids[n.kids.length - 1].y) / 2;
        nodes.push(n);
        return n
    };
    build(null, 0);
    const X = n => n.depth * (NW + GX),
    Y = n => n.y * RH,
    Wt = (maxD + 1) * (NW + GX) - GX,
    Ht = leaf * RH - (RH - NH);
    let paths = '';
    nodes.forEach(
        n => n.kids.forEach(
            k => {
                const x1 = X(n) + NW - 2,
                y1 = Y(n) + NH / 2,
                x2 = X(k) + 2,
                y2 = Y(k) + NH / 2,
                mx = x1 + (x2 - x1) * .55;
                paths += `<path class="pbr" stroke-width="${Math.max(1.4, 4.5 - n.depth * 1.2)}" d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}"/>`
            }
        )
    );
    const box = n => `style="left:${X(n)}px;top:${Y(n)}px;width:${NW}px;height:${NH}px"`;
    const html = nodes.map(
        n => {
            if (!n.p)
                return `<a class="pn root" href="#w-${w.id}-about" ${box(n)}><b>${esc(L('main'))}</b><small>${esc(w.name)}</small></a>`;
            if (n.p.ext || n.p.rb)
                return extHtml(n, box(n));
            const vs = versOf(w, n.p.id);
            return `<a class="pn" href="#p-${w.id}-${n.p.id}" ${box(n)} title="${esc(n.p.desc)}"><b>${esc(n.p.name)}</b><small>${mav(vs)}${vs.length ? vs.length + ' 位角色' : '尚無角色'}${n.kids.length ? ` · ${n.kids.length} 分支` : ''}</small></a>`
        }
    ).join('');
    return `<div class="pscroll"><div class="ptree" style="width:${Wt}px;height:${Ht}px"><svg width="${Wt}" height="${Ht}" aria-hidden="true">${paths}</svg>${html}</div></div>`
}
function wParo(w) {
    return `<div class="sec-h"><h2>${ed('label:wParo', L('wParo'))}</h2>${E(`<button class="btn sm pri" data-act="addParo" data-p="${w.id}">${ic('plus')}新增分支</button>`)}</div><p class="note">${ed('label:paroNote', L('paroNote'))}</p>${paroTree(w)}${w.paros.length || extNodes(w).length ? '' : empty(
        '還沒有分支。',
        EDIT ? `<button class="btn sm pri" data-act="addParo" data-p="${w.id}">${ic('plus')}長出第一個分支</button>` : ''
    )}`
}
function pvCards(list, w, fromParo) {
    return `<div class="pvs"${!fromParo && list.length ? ` data-sort="Pv" data-p="${list[0].c.id}"` : ''}>${list.map(
        ({ c, v }) => `<article class="pv" data-sid="${v.id}">${v.img ? `<div class="im"><img ${IM(v.img)} alt="${esc(v.title || c.name)}" loading="lazy" decoding="async" data-zoom data-group="pv${fromParo ? v.paroId : c.id}" data-cap="${esc(capA(v.title || c.name, v.imgArtist))}">${credit(v.imgArtist, v.imgLink)}</div>` : ''}<div class="b">${fromParo ? `<a class="who" href="#c-${c.id}"><span>${pic(c.avatar, c.name)}</span>${esc(c.name)}</a>` : `<div class="path"><a href="#p-${w.id}-${v.paroId}">${esc(paroPath(w, v.paroId))}</a></div>`}<h3>${esc(v.title || c.name)}</h3>${v.summary ? `<div class="prose">${fmt(v.summary)}</div>` : ''}${v.fields.length ? `<dl class="kv">${v.fields.map(f => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd>`).join('')}</dl>` : ''}${E(
            `<div class="row" style="justify-content:flex-end">${ctl('Pv', c.id, v.id, {
                grip: !fromParo
            })}</div>`
        )}</div></article>`
    ).join('')}</div>`
}
function vParo(w, p) {
    const anc = paroAnc(w, p),
    kids = paroKids(w, p.id);
    const all = versOf(w, p.id),
    vs = all.filter(c => c.paros.some(v => v.paroId === p.id)).map(c => ({
        c,
        v: c.paros.find(v => v.paroId === p.id)
    })),
    lk = all.filter(c => !c.paros.some(v => v.paroId === p.id));
    const k = 'paro:' + w.id + ':' + p.id + ':';
    return `<section class="band phead"><a class="back" href="#w-${w.id}-paro" style="color:var(--mut)">${ic('back')}${esc(w.name)} · ${esc(L('wParo'))}</a>
 <div class="pathline"><a href="#w-${w.id}-paro">${esc(L('main'))}</a>${anc.map(a => `<span>›</span><a href="#p-${w.id}-${a.id}">${esc(a.name)}</a>`).join('')}<span>›</span><span>${lbl(k + 'name', p.name)}</span></div>
 <h1>${ed(k + 'name', p.name)}</h1>${p.desc || EDIT ? `<p class="lead2">${ed(k + 'desc', p.desc)}</p>` : ''}
 ${E(
        `<div class="row" style="margin-top:20px"><button class="btn sm" data-act="edParo" data-p="${w.id}" data-id="${p.id}">${ic('edit')}編輯分支</button><button class="btn sm" data-act="addParo" data-p="${w.id}" data-parent="${p.id}">${ic('branch')}長出子分支</button><button class="btn sm" data-act="delParo" data-p="${w.id}" data-id="${p.id}">${ic('trash')}刪除</button></div>`
    )}</section>
 ${p.cover ? `<div class="band" style="padding-top:8px;padding-bottom:8px"><div class="pcover"><img src="${esc(U(p.cover))}" alt="${esc(p.name)}" data-zoom data-group="pc${p.id}" data-cap="${esc(capA(p.name, p.coverArtist))}">${credit(p.coverArtist, p.coverLink)}</div></div>` : ''}
 ${p.body ? `<section class="band" style="padding-bottom:0"><div class="prose lead">${fmtA(p.body)}</div></section>` : ''}
 <section class="band"><div class="sec-h"><h2>${ed('label:paroChars', L('paroChars'))}</h2>${E(
        `<button class="btn sm pri" data-act="addPvP" data-p="${w.id}" data-id="${p.id}">${ic('plus')}加入角色版本</button>`
    )}</div>${vs.length ? pvCards(vs, w, true) : lk.length ? '' : empty('還沒有角色在這個分支。')}${lk.length ? `<p class="note" style="margin-top:${vs.length ? 24 : 0}px">在其他劇本的版本：</p>${lkCards(lk)}` : ''}</section>
 ${kids.length || EDIT ? `<section class="band" style="padding-top:0"><div class="sec-h"><h2>${ed('label:paroKids', L('paroKids'))}</h2></div>${kids.length ? `<div class="kgrid">${kids.map(
        x => {
            const n = versOf(w, x.id).length;
            return `<a class="kcard" href="#p-${w.id}-${x.id}"><b>${esc(x.name)}</b>${x.desc ? `<p>${esc(x.desc)}</p>` : ''}<small>${n} 位角色 · ${paroKids(w, x.id).length} 個分支</small></a>`
        }
    ).join('')}</div>` : empty(
        '還沒有子分支。',
        `<button class="btn" data-act="addParo" data-p="${w.id}" data-parent="${p.id}">${ic('branch')}長出子分支</button>`
    )}</section>` : ''}`
}

/* ---------- character ---------- */
function vChar(c, tabId, item) {
    const w = null;
    const nEv = S.worlds.flatMap(w => w.events).filter(e => e.chars.includes(c.id)).length;
    const t = c.tabs.find(x => x.id === tabId) || c.tabs[0];
    const cnt = x => x.type === 'gallery' ? x.items.length + sharedFor(c, x).length : x.type === 'articles' ? x.items.length + sharedArts(c, x).length : x.type === 'timeline' ? (window.tlCount ? tlCount(c) : nEv) : x.type === 'paro' ? c.paros.length + linksDeep(c.id).length : x.type === 'intro' ? 0 : 0;
    const tabs = c.tabs.map(x => ({
        k: x.id,
        key: 'tab:' + c.id + ':' + x.id,
        l: x.name,
        n: cnt(x)
    }));
    const k = 'char:' + c.id + ':';
    return `<section class="chead"><div class="pic">${pic(c.avatar, c.name, 'av' + c.id, capA(c.name, c.avatarArtist))}${c.avatar ? credit(c.avatarArtist,
    c.avatarLink) : ''}</div><div class="info"><a class="back" href="#">${ic('back')}所有角色</a><div class="tags">${scnsOf(c).map(s => `<a class="tag acc" href="#w-${s.id}">${esc(s.name)}</a>`).join('')}</div>${w ? `<a class="back" href="#w-${w.id}">${ic('back')}${esc(w.name)}</a>` : ''}<h1>${ed(k + 'name', c.name)}</h1>${c.subtitle || EDIT ? `<p class="sub">${ed(k + 'subtitle', c.subtitle)}</p>` : ''}${(() => {
        const o = lnkOf(c),
        ow = o && W(o.worldId);
        return o ? `<p class="pof">${ic('link')}<span><a href="#c-${o.id}">${esc(ow ? ow.name + '・' : '')}${esc(o.name)}</a> 的 Paro</span></p>` : ''
    })()}${c.tags.length ? `<div class="tags">${c.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}${E(
        `<div class="row" style="margin-top:20px"><button class="btn sm" data-act="editChar" data-id="${c.id}">${ic('edit')}<span>主圖、標籤與劇本</span></button><button class="btn sm" data-act="tabMgr" data-id="${c.id}">${ic('tabs')}<span>管理分類</span></button><button class="btn sm" data-act="delChar" data-id="${c.id}">${ic('trash')}<span>刪除角色</span></button></div>`
    )}</div></section>
 ${tabsBar(
        'c-' + c.id,
        tabs,
        t ? t.id : '',
        EDIT ? c.id : '',
        E(
            `<button class="ib sm tadd" data-act="tabMgr" data-id="${c.id}" title="新增、刪除、排序分類" aria-label="新增、刪除、排序分類">${ic('plus')}</button>`
        )
    )}
 <section class="band">${t ? tabBody(c, t, item) : empty(
        '這個角色還沒有任何分類。',
        EDIT ? `<button class="btn sm pri" data-act="tabMgr" data-id="${c.id}">${ic('plus')}新增分類</button>` : ''
    )}</section>`
}
const H = (c, t) => `<h2>${ed('tab:' + c.id + ':' + t.id, t.name)}</h2>`;
function tabBody(c, t, item) {
    const w = W(c.worldId);
    switch (t.type) {
        case 'intro':
            return cIntro(c, t);
        case 'gallery':
            return cGal(c, t);
        case 'articles':
            return cArts(c, t, item);
        case 'text':
            return cText(c, t);
        case 'timeline':
            return cTime(c, t);
        case 'rel':
            return cRel(c, t);
        case 'paro':
            return cParo(c, w, t)
    }
    return ''
}
function cIntro(c, t) {
    let h = '';
    if (EDIT) {
        /* 編輯時長得跟預覽一樣：短欄位排成名稱／內容，長文是標題＋內容；輸入框平常幾乎看不出來，點到那一格才變深色 */
        const ctls = f => `<span class="ctl"><button class="ib sm ${f.long ? 'on' : ''}" data-act="longFld" data-p="${c.id}" data-id="${f.id}" title="${f.long ? '改成短欄位' : '改成長文'}" aria-label="切換長文">${ic('para')}</button><button class="ib sm" data-act="delFld" data-p="${c.id}" data-id="${f.id}" aria-label="刪除">${ic('trash')}</button></span>`;
        const kin = f => `<input class="ie-i ie-k" value="${esc(f.label)}" placeholder="欄位名稱" data-in="fl" data-c="${c.id}" data-i="${f.id}" aria-label="欄位名稱">`;
        const shorts = c.fields.filter(f => !f.long), longs = c.fields.filter(f => f.long);
        h = `<div class="sec-h ie-head">${H(c, t)}<div class="row">${S.templates.length ? `<select class="ie-tpl" data-ch="applyTpl" data-id="${c.id}" aria-label="套用模板"><option value="">套用模板</option>${S.templates.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>` : ''}${c.fields.length > 1 ? `<button class="btn sm" data-act="sortFld" data-id="${c.id}">${ic('sort')}排序</button>` : ''}<button class="btn sm pri" data-act="addFld" data-id="${c.id}">${ic('plus')}欄位</button></div></div>
 ${c.fields.length ? `${shorts.length ? `<dl class="dl ie-dl">${shorts.map(f => `<div data-fid="${f.id}"><dt>${kin(f)}</dt><dd><input class="ie-i ie-v" value="${esc(f.value)}" placeholder="點此輸入" data-in="fv" data-c="${c.id}" data-i="${f.id}" aria-label="${esc(f.label)}">${ctls(f)}</dd></div>`).join('')}</dl>` : ''}${longs.length ? `<div class="long ie-long${shorts.length ? '' : ' ie-top'}">${longs.map(f => `<section data-fid="${f.id}"><div class="ie-h"><h3>${kin(f)}</h3>${ctls(f)}</div><textarea rows="4" data-md data-in="fv" data-c="${c.id}" data-i="${f.id}" aria-label="${esc(f.label)}">${esc(f.value)}</textarea></section>`).join('')}</div>` : ''}` : empty('還沒有欄位。從模板套用，或自己新增。')}`
    } else {
        const sh = c.fields.filter(f => !f.long && String(f.value).trim()),
        lg = c.fields.filter(f => f.long && String(f.value).trim());
        h = !sh.length && !lg.length ? (c.refs.length ? '' : empty('尚未填寫介紹。')) : `${sh.length ? `<dl class="dl">${sh.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>` : ''}${lg.length ? `<div class="long">${lg.map(f => `<section><h3>${esc(f.label)}</h3><div class="prose">${fmt(f.value)}</div></section>`).join('')}</div>` : ''}`
    }
    if (c.refs.length || EDIT)
        h += `<section style="margin-top:60px"${EDIT ? ` class="dz" data-drop="ref" data-p="${c.id}"` : ''}><div class="sec-h"><h2>${ed('label:refs', L('refs'))}</h2>${E(`<button class="btn sm pri" data-act="addRef" data-id="${c.id}">${ic('plus')}上傳設定圖</button>`)}</div>${E('<p class="note">可以一次選很多張，或直接把圖片拖進這一區。長按圖片再拖曳，就能調整順序。</p>')}
 ${c.refs.length ? `<div class="refs" data-sort="Ref" data-p="${c.id}">${c.refs.map(
            r => `<figure class="ref" data-sid="${r.id}"><img ${IM(r.img)} alt="${esc(r.caption || c.name)}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="ref${c.id}" data-cap="${esc(capA(r.caption, r.artist))}">${EDIT ? `<div class="rcap">${grip()}<input class="rc1" value="${esc(r.caption)}" placeholder="圖說，例如：正面三視圖" data-in="refcap" data-k="caption" data-c="${c.id}" data-i="${r.id}" aria-label="圖說"><input value="${esc(r.artist || '')}" placeholder="繪師" data-in="refcap" data-k="artist" data-c="${c.id}" data-i="${r.id}" aria-label="繪師"><input value="${esc(r.link || '')}" placeholder="繪師連結 https://" data-in="refcap" data-k="link" data-c="${c.id}" data-i="${r.id}" aria-label="繪師連結">${ctl('Ref', c.id, r.id, {
                edit: false,
                grip: false
            })}</div>` : (r.caption || r.artist ? `<figcaption><span>${esc(r.caption)}</span>${r.artist ? (safeUrl(r.link) ? `<a class="by" href="${esc(safeUrl(r.link))}" target="_blank" rel="noopener">${ic('brush')}${esc(r.artist)}</a>` : `<span class="by">${ic('brush')}${esc(r.artist)}</span>`) : ''}</figcaption>` : '')}</figure>`
        ).join('')}</div>` : empty('還沒有設定圖。')}</section>`;
    return h
}
const wNames = g => (g.with || []).map(id => C(id)).filter(Boolean).map(x => x.name);
/* ft. 名單：這張圖的擁有者 + 勾選的角色，排除「正在看的這位」自己 */
const ftOf = (g, o, self) => {
    const seen = new Set(self ? [self.id] : []), out = [];
    /* 圖是放在「作品」（底下有角色的那一層）時，ft. 只列角色，不列作品本身 */
    const parent = x => x && !x.of && S.chars.some(y => y.of === x.id);
    [!o || parent(o) || isWid(o.id) ? null : o, ...(g.with || []).map(id => C(id))].forEach(x => {
        if (x && !seen.has(x.id)) {
            seen.add(x.id);
            out.push(x)
        }
    });
    return out
};
function galCap(g, o, self) {
    const w = ftOf(g, o, self).map(x => x.name);
    return [g.artist ? '繪師：' + g.artist : '', g.date ? '日期：' + g.date : '', g.note, w.length ? 'ft. ' + w.join('、') : ''].filter(Boolean).join(' · ')
}
const wOf = id => S.worlds.find(w => w.id === id);
function sharedFor(c, t) {
    const first = c.tabs.find(x => x.type === 'gallery');
    if (!first || first.id !== t.id)
        return [];
    const out = [];
    S.chars.forEach(
        o => {
            if (o.id === c.id)
                return;
            o.tabs.forEach(
                x => {
                    if (x.type !== 'gallery')
                        return;
                    x.items.forEach(g => {
                        if ((g.with || []).includes(c.id) || o.of === c.id)
                            out.push({
                                g,
                                o,
                                x
                            })
                    })
                }
            )
        }
    );
    S.worlds.forEach(o => wTabs(o).forEach(x => {
        if (x.type === 'gallery')
            x.items.forEach(g => {
                if ((g.with || []).includes(c.id))
                    out.push({ g, o, x })
            })
    }));
    return out
}
const withLine = (g, o, self) => {
    const ns = ftOf(g, o, self);
    return ns.length ? `<p class="gw">ft. ${ns.map(x => `<a href="#c-${x.id}">${esc(x.name)}</a>`).join('、')}</p>` : ''
};
/* 選角色：只先列出和這位角色有關係的（和已經勾的），其他人用上面的框打名字找 */
const relatedIds = id => new Set(
    S.chars.flatMap(a => a.relations.filter(r => a.id === id || r.to === id).map(r => a.id === id ? r.to : a.id))
);
function pickChip(o, ownerId, on) {
    const ow = isWid(ownerId) ? o.worldId : (C(ownerId) || {}).worldId,
    w = o.worldId !== ow && wOf(o.worldId);
    return `<button type="button" class="chip" data-cid="${o.id}" aria-pressed="${!!on}">${esc(o.name)}${otag(o)}${w ? `<small>${esc(w.name)}</small>` : ''}</button>`
}
function charPick(sel, ownerId) {
    const set = new Set(sel || []),
    rel = isWid(ownerId) ? new Set(W(ownerId).cast || []) : relatedIds(ownerId),
    others = S.chars.filter(o => o.id !== ownerId);
    if (!others.length)
        return '<p class="note" style="margin:0">還沒有其他角色可以勾選。</p>';
    const list = others.filter(o => rel.has(o.id) || set.has(o.id));
    return `<div class="pick" data-cp data-owner="${ownerId}"><input type="text" class="pq" placeholder="打名字找其他角色" aria-label="打名字找其他角色" autocomplete="off" spellcheck="false"><div class="plist" hidden></div><div class="cpick">${list.map(o => pickChip(o, ownerId, set.has(o.id))).join('')}</div>${list.length ? '' : `<p class="note pnone" style="margin:0">${isWid(ownerId) ? '這個劇本還沒有參加角色，打名字就能找到其他人。' : '還沒有和他建立關係的角色，打名字就能找到其他人。'}</p>`}</div>`
}
/* 劇本勾選清單上面的篩選框 */
const wFilter = () => `<input type="text" class="wq" placeholder="打字篩選劇本" aria-label="篩選劇本" autocomplete="off" spellcheck="false"><p class="note wsum" style="margin:6px 0" hidden></p>`;
const pickedIds = root =>[...root.querySelectorAll('.chip[aria-pressed=true]')].map(b => b.dataset.cid || 'npc:' + b.dataset.npc);
/* 存檔時才真的建立「新增 NPC」的角色，回傳角色 id 清單 */
const pickedSave = root => [...new Set(pickedIds(root).map(id => String(id).startsWith('npc:') ? (quickNpc(String(id).slice(4)) || {}).id : id).filter(Boolean))];
document.addEventListener(
    'click',
    e => {
        const b = e.target.closest('.cpick .chip');
        if (!b)
            return;
        b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
        const d = b.closest('details.wsel');
        if (d) {
            const n = d.querySelectorAll('.chip[aria-pressed=true]').length;
            d.querySelector('summary span').textContent = n ? ' ' + n + ' 位' : ''
        }
    }
);
const RATES = {
    r15: {
        n: 'R15',
        d: '含輕度暴力或暗示性內容',
        b: '我已滿 15 歲，顯示'
    },
    r18: {
        n: 'R18',
        d: '含成人向內容，未滿 18 歲請勿查看',
        b: '我已年滿 18 歲，顯示'
    },
    r18g: {
        n: 'R18G',
        d: '含血腥、肢體殘缺或重口味描寫，可能引起不適',
        b: '我已年滿 18 歲，可以接受，顯示'
    }
};
const RK = new Set();
const rOf = x => x && RATES[x.rate] ? x.rate : '';
const rOk = r => {
    try {
        return(sessionStorage.getItem('oc-ok') || '').split(',').includes(r)
    } catch (e) {
        return false
    }
};
const rGated = x => {
    const r = rOf(x);
    return !!r && !EDIT && !RK.has(x.id) && !rOk(r)
};
const rCls = x => rGated(x) ? ' nsf' : '';
const rData = x => rOf(x) ? ` data-gid="${x.id}" data-gr="${x.rate}"` : '';
const rBadge = x => rOf(x) ? `<span class="rb ${x.rate}">${RATES[x.rate].n}</span>` : '';
const rGate = x => rGated(x) ? `<div class="gate" role="group" aria-label="內容警告"><span class="rb ${x.rate}">${RATES[x.rate].n}</span><p>${RATES[x.rate].d}</p><button type="button" class="btn pri sm" data-act="gateOk">${RATES[x.rate].b}</button><label class="ck"><input type="checkbox">本次瀏覽不再提醒 ${RATES[x.rate].n}</label></div>` : '';
const rOpts = v =>[['', '無分級'], ['r15', 'R15'], ['r18', 'R18'], ['r18g', 'R18G']].map(([k, l]) => `<option value="${k}" ${(v || '') === k ? 'selected' : ''}>${l}</option>`).join('');
const ratePick = v => `<div class="rpick" role="radiogroup" aria-label="內容分級">${[['', '無'], ['r15', 'R15'], ['r18', 'R18'], ['r18g', 'R18G']].map(
    ([k, l]) => `<label class="rp"><input type="radio" name="rate" value="${k}" ${(v || '') === k ? 'checked' : ''}><span>${l}</span></label>`
).join('')}</div>`;
const rField = v => fldD('內容分級', ratePick(v), '勾選後，別人看的時候會先模糊，按下確認才看得到；自己編輯時不會模糊');
const nwImg = (g, imgHtml) => `<div class="nw${rCls(g)}"${rData(g)}>${imgHtml}${rBadge(g)}${rGate(g)}</div>`;
function cGal(c, t) {
    const avBtn = (p, tid, g) => `<button type="button" class="ib sm" data-act="galAvatar" aria-label="設為主圖" title="設為主圖" data-c="${c.id}" data-p="${p}" data-t="${tid}" data-id="${g.id}">${ic('img')}</button>`,
    sh = sharedFor(c, t),
    artists = new Set(t.items.concat(sh.map(x => x.g)).map(g => g.artist).filter(Boolean)),
    link = u => u ? `<figcaption class="cr"><span></span><a href="${esc(u)}" target="_blank" rel="noopener" aria-label="繪師連結">${ic('link')}</a></figcaption>` : '',
    /* 自己的圖：可以編輯、排序 */
    own = g => `<figure class="gi" data-sid="${g.id}" data-sk="${c.id}/${t.id}/${g.id}">${nwImg(
        g,
        `<img ${IM(g.img)} alt="${esc(g.artist ? c.name + '，繪師 ' + g.artist : c.name)}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="gal${t.id}" data-cap="${esc(galCap(g, null, c))}">`
    )}${g.note ? `<p class="gn">${esc(g.note)}</p>` : ''}${withLine(g, null, c)}${link(safeUrl(g.link))}${E(
        `<div class="row" style="justify-content:flex-end">${ctl('Gal', c.id, g.id, {
            t: t.id, extra: avBtn(c.id, t.id, g)
        })}</div>`
    )}</figure>`,
    /* 別處新增、但有 ft. 到這個人（或屬於這部作品）的圖：和自己的圖放在一起，在這裡也能編輯、刪除（改的是同一張圖） */
    other = ({ g, o, x }) => `<figure class="gi" data-sk="${o.id}/${x.id}/${g.id}">${nwImg(
        g,
        `<img ${IM(g.img)} alt="${esc(o.name + ' 的圖庫')}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="gal${t.id}" data-cap="${esc(galCap(g, o, c))}">`
    )}${g.note ? `<p class="gn">${esc(g.note)}</p>` : ''}${withLine(g, o, c)}${link(safeUrl(g.link))}${E(`<div class="row" style="justify-content:flex-end">${ctl('Gal', o.id, g.id, {
            t: x.id, extra: isWid(o.id) ? '' : avBtn(o.id, x.id, g), grip: false
        })}</div>`)}</figure>`;
    return `${EDIT ? `<div class="dz" data-drop="gal" data-p="${c.id}" data-t="${t.id}">` : ''}<div class="sec-h">${H(c, t)}${E(
        `<div class="row"><button class="btn sm" data-act="addGal" data-p="${c.id}" data-t="${t.id}">${ic('plus')}新增一張</button><button class="btn pri" data-act="batchGal" data-p="${c.id}" data-t="${t.id}">${ic('img')}批量上傳</button></div>`
    )}</div>${E('<p class="note">可以一次選很多張，也可以直接把圖片拖進這一區。</p>')}${t.items.length + sh.length ? `<p class="note">${t.items.length + sh.length} 張作品${artists.size ? `，來自 ${artists.size} 位繪師` : ''}。點圖可放大。</p>` : ''}
 ${t.items.length + sh.length ? `<div class="mas" data-sort="Gal" data-p="${c.id}" data-t="${t.id}">${t.items.map(own).join('')}${sh.map(other).join('')}</div>` : empty(
        '還沒有圖片。',
        EDIT ? `<button class="btn pri" data-act="batchGal" data-p="${c.id}" data-t="${t.id}">${ic('img')}選擇圖片（可多選）</button>` : ''
    )}${EDIT ? '</div>' : ''}`
}

const excerpt = s => String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/^\s*\[\/(折疊|分頁)\]\s*$/gm, '').replace(/^\s*\[(折疊|分頁)\]\s*/gm, '').replace(/^## .*$/gm, '').replace(/^>\s?/gm, '').replace(/[*~]|^-{3,}$/gm, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 90);
const artWith = (a, skip, plain) => {
    const ns = (a.with || []).map(id => C(id)).filter(x => x && x.id !== skip);
    return ns.length ? `<p class="arw">ft. ${ns.map(x => plain ? esc(x.name) : `<a href="#c-${x.id}">${esc(x.name)}</a>`).join('、')}</p>` : ''
};
function sharedArts(c, t) {
    const first = c.tabs.find(x => x.type === 'articles');
    if (!first || first.id !== t.id)
        return [];
    const out = [];
    S.chars.forEach(
        o => {
            if (o.id === c.id)
                return;
            o.tabs.forEach(
                x => {
                    if (x.type === 'articles')
                        x.items.forEach(a => {
                            if ((a.with || []).includes(c.id))
                                out.push({
                                    a,
                                    o,
                                    x
                                })
                        })
                }
            )
        }
    );
    return out
}
function cArts(c, t, item) {
    const a = item && t.items.find(x => x.id === item);
    if (a)
        return artView(c, t, a);
    const sh = sharedArts(c, t);
    return `<div class="sec-h">${H(c, t)}${E(
        `<button class="btn sm pri" data-act="addArt" data-p="${c.id}" data-t="${t.id}">${ic('plus')}寫新文章</button>`
    )}</div>
 ${t.items.length + sh.length ? `<div class="arts" data-sort="Art" data-p="${c.id}" data-t="${t.id}">${t.items.map(
        x => `<article class="art${rCls(x)}" data-sid="${x.id}"${rData(x)}><a href="#c-${c.id}-${t.id}-${x.id}" class="${x.cover ? '' : 'nc'}" draggable="false">${x.cover ? `<div class="th"><img ${IM(x.cover)} alt="" loading="lazy" decoding="async" draggable="false"></div>` : ''}<div>${rOf(x) || x.date ? `<time>${rBadge(x)}${esc(x.date || '')}</time>` : ''}<h3>${esc(x.title)}</h3><p class="ex">${esc(excerpt(x.body))}</p>${artWith(x, c.id, 1)}</div></a>${E(ctl('Art', c.id, x.id, {
            t: t.id
        }))}</article>`
    ).join('')}${sh.map(
        ({ a: x, o, x: tt }) => `<article class="art${rCls(x)}"${rData(x)}><a href="#c-${o.id}-${tt.id}-${x.id}" class="${x.cover ? '' : 'nc'}" draggable="false">${x.cover ? `<div class="th"><img ${IM(x.cover)} alt="" loading="lazy" decoding="async" draggable="false"></div>` : ''}<div>${rOf(x) || x.date ? `<time>${rBadge(x)}${esc(x.date || '')}</time>` : ''}<h3>${esc(x.title)}</h3><p class="ex">${esc(excerpt(x.body))}</p><p class="arw">ft. ${[o.name, ...(x.with || []).filter(id => id !== c.id && id !== o.id).map(id => C(id)).filter(Boolean).map(y => y.name)].map(esc).join('、')}</p></div></a></article>`
    ).join('')}</div>` : (sh.length ? '' : empty(
        '還沒有文章。',
        EDIT ? `<button class="btn sm pri" data-act="addArt" data-p="${c.id}" data-t="${t.id}">${ic('plus')}寫第一篇</button>` : ''
    ))}`
}
function artView(c, t, a) {
    const i = t.items.indexOf(a),
    pv = t.items[i - 1],
    nx = t.items[i + 1],
    base = `#c-${c.id}-${t.id}`;
    return `<article class="artv"><a class="back" href="${base}" style="color:var(--mut)">${ic('back')}${esc(t.name)}</a><h1>${esc(a.title)}</h1><div class="meta">${rBadge(a)}${a.date ? `<span>${esc(a.date)}</span>` : ''}<span>${esc(c.name)}</span>${E(ctl('Art', c.id, a.id, {
        t: t.id,
        grip: false
    }))}</div>${artWith(a, c.id)}<div class="rw${rCls(a)}"${rData(a)}>${a.cover ? `<div class="cov2"><img src="${esc(U(a.cover))}" alt="${esc(a.title)}" data-zoom data-group="art${a.id}" data-cap="${esc(capA(a.title, a.coverArtist))}">${credit(a.coverArtist, a.coverLink)}</div>` : ''}<div class="prose">${fmtA(a.body) || '<p class="note">（尚無內文）</p>'}</div>${rGate(a)}</div>
 ${pv || nx ? `<nav class="anav">${pv ? `<a href="${base}-${pv.id}"><small>上一篇</small>${esc(pv.title)}</a>` : '<span></span>'}${nx ? `<a class="nx" href="${base}-${nx.id}"><small>下一篇</small>${esc(nx.title)}</a>` : ''}</nav>` : ''}</article>`
}
function cText(c, t) {
    return `<div class="sec-h">${H(c, t)}</div>${EDIT ? `<textarea rows="16" data-md data-in="tabbody" data-c="${c.id}" data-t="${t.id}" placeholder="自由撰寫。可用上方按鈕加入粗體、斜體、引言等格式。">${esc(t.body)}</textarea>` : (t.body ? `<div class="prose lead" style="max-width:72ch">${fmtA(t.body)}</div>` : empty('尚未撰寫內容。'))}`
}
function cRel(c, t) {
    const list = S.chars.flatMap(
        a => a.relations.filter(r => (a === c || r.to === c.id) && C(r.to)).map(r => ({
            a,
            r,
            o: a === c ? C(r.to) : a
        }))
    );
    /* 一筆關係拆成兩列：記錄的人看對方、對方看記錄的人，各自一列 */
    const rows = list.flatMap(({ a, r }) => {
        const t = C(r.to),
        back = r.mutual || r.rlabel || r.rnote;
        return [
            { from: a, to: t, label: r.label, note: r.note, a, r },
            back ? { from: t, to: a, label: r.mutual ? r.label : r.rlabel, note: r.rnote, a, r } : null
        ].filter(Boolean)
    });
    const out = rows.filter(x => x.from.id === c.id),
    inc = rows.filter(x => x.to.id === c.id);
    const item = ({ from, to, label, note, a, r }) => {
        const o = from.id === c.id ? to : from;
        return `<div class="rel"><a class="ra" href="#c-${o.id}" aria-label="${esc(o.name)}">${pic(o.avatar, o.name)}</a><div><a class="nm" href="#c-${o.id}">${esc(o.name)}</a> <span class="w">${esc(scnName(r.scn) || '未指定劇本')}</span>${label ? `<div><b>${esc(label)}</b>${r.mutual ? ' <span class="w">雙向</span>' : ''}</div>` : ''}${note ? `<p>${esc(note)}</p>` : ''}</div>${E(
            `<span><button class="ib sm" data-t="rel" data-k="${a.id}/${r.id}" aria-label="編輯">${ic('edit')}</button><button class="ib sm" data-t="relDel" data-k="${a.id}/${r.id}" aria-label="刪除">${ic('trash')}</button></span>`
        ) || '<span></span>'}</div>`
    };
    const group = (title, xs) => xs.length ? `<div><h3>${esc(title)}</h3>${xs.map(item).join('')}</div>` : '';
    return `<div class="sec-h">${H(c, t)}${E(`<button class="btn sm pri" data-t="rel" data-k="${c.id}">${ic('plus')}新增關係</button>`)}</div>${list.length ? `<div class="rels">${group(L('relOut').replace('{name}', c.name), out)}${group(L('relIn').replace('{name}', c.name), inc)}</div>${relPreview(c, list)}` : empty('還沒有關係。')}`
}
function cParo(c, w, t) {
    const ps = w ? w.paros : [];
    const vs = c.paros.filter(v => ps.some(p => p.id === v.paroId)).map(v => ({
        c,
        v
    }));
    const lk = linksDeep(c.id),
    o = lnkOf(c);
    return `<div class="sec-h">${H(c, t)}${E(
        ps.length ? `<button class="btn sm pri" data-act="addPv" data-id="${c.id}">${ic('plus')}新增 Paro 版本</button>` : ''
    )}</div>
 ${EDIT && !ps.length && w ? `<p class="note">先到「${esc(w.name)}」的 Paro 分支建立分支，才能幫角色新增版本。 <a href="#w-${w.id}-paro">前往 Paro 分支</a></p>` : ''}
 ${vs.length ? pvCards(vs, w, false) : lk.length || o ? '' : (ps.length || !EDIT ? empty('這個角色還沒有 Paro 版本。') : '')}
 ${lk.length ? `<h3 class="lkh">在其他劇本的版本</h3>${lkCards(lk)}` : ''}
 ${o ? `<h3 class="lkh">本體</h3>${lkCards([o])}` : ''}`
}

/* ---------- settings ---------- */
/* 設定頁的收合區塊：預設收起，重畫畫面時記住打開的 */
const FOLD = new Set();
const fold = (k, title, body) => `<details class="fold" data-fold="${k}"${FOLD.has(k) ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
document.addEventListener(
    'toggle',
    e => {
        const k = e.target.dataset && e.target.dataset.fold;
        if (k) {
            if (e.target.open)
                FOLD.add(k);
            else
                FOLD.delete(k)
        }
    },
    true
);
document.addEventListener(
    'input',
    e => {
        const t = e.target;
        if (t.dataset && t.dataset.in === 'tpln') {
            const s = t.closest('details.fold')?.querySelector('summary');
            if (s)
                s.textContent = t.value || '未命名模板'
        }
    }
);
function vSettings() {
    const s = S.site,
    presets = ['#d7263d', '#e2622b', '#c99a06', '#1f9d7a', '#2f6fed', '#7c4dff', '#d6457f', '#111111'];
    const by = new Blob([JSON.stringify(S)]).size,
    size = by < 1048576 ? Math.max(1, Math.round(by / 1024)) + ' KB' : (by / 1048576).toFixed(1) + ' MB';
    return `<section class="band"><div class="sec-h"><h2 style="font-size:clamp(30px,5vw,44px)">設定</h2></div><div class="set">
 <section><h2>網站</h2><div class="g2"><label class="fl"><span>網站名稱</span><input value="${esc(s.title)}" data-in="site" data-k="title"></label><label class="fl"><span>副標題</span><input value="${esc(s.subtitle)}" data-in="site" data-k="subtitle" placeholder="例如：我的原創角色與世界"></label></div></section>
 <section><h2>外觀</h2><div class="fl"><span>重點色</span><div class="sw">${presets.map(
        p => `<button style="background:${p}" class="${p.toLowerCase() === String(s.accent).toLowerCase() ? 'on' : ''}" data-act="accent" data-v="${p}" aria-label="重點色 ${p}"></button>`
    ).join('')}<label class="cpick"><input type="color" value="${esc(s.accent)}" data-in="accentPick" aria-label="自訂重點色">自訂</label></div></div>
 <div class="fl"><span>主題</span><div class="seg">${[['auto', '跟隨系統'], ['light', '淺色'], ['dark', '深色']].map(
        ([k, l]) => `<button class="${s.theme === k ? 'on' : ''}" data-act="theme" data-v="${k}">${l}</button>`
    ).join('')}</div></div>
 <div class="fl"><span>關係圖</span><div class="row"><label class="ck"><input type="checkbox" data-gav ${s.graphAvatar === false ? '' : 'checked'}>顯示角色頭像</label><label class="ck"><input type="checkbox" data-gox ${s.graphOthers === false ? '' : 'checked'}>顯示別人的角色（含 NPC）</label></div><small>別人的角色會用虛線外框標示；要先在下面設定「我的 PL 名稱」才分得出來。</small></div>
 <div class="fl"><span>頂列分頁</span><div class="row">${NAV.map(
        ([k, l]) => `<label class="ck"><input type="checkbox" data-nav="${k}" ${(s.hideNav || []).includes(k) ? '' : 'checked'}>${esc(L(l))}</label>`
    ).join('')}</div><small>取消勾選的分頁不會顯示在頂列（至少要留一個）。</small></div>
 <div class="demo"><span class="btn pri">主要按鈕</span><span class="tag acc">標籤</span><span class="ln">連結文字</span><span class="note" style="margin:0">預覽重點色</span></div></section>
 <section><h2>我的 PL</h2><label class="fl"><span>我的 PL 名稱</span><input value="${esc(s.bulkPl || '')}" data-in="site" data-k="bulkPl" placeholder="例如：小明, 阿明（留空＝不分，全部都算我的）" autocomplete="off"><small>角色卡的 PL 欄包含這些名字，就是我的角色（PL 欄空白也算我的），可用逗號隔開多個。一鍵更新只更新我的角色。</small></label></section>
 ${CARD.panel()}
${vTrash()}
 <section>${fold(
        'labels',
        '<h2>介面文字</h2>',
        `<p class="note" style="margin:0">網站上的固定文字都可以換成你想要的說法。大部分標題在編輯模式下也能直接在頁面上點開修改。</p><div class="lblg">${L_DESC.map(
            ([k, d]) => `<label class="fl"><span>${esc(d)}</span><input value="${esc(L(k))}" data-in="label" data-k="${k}" placeholder="${esc(DEF_L[k])}"></label>`
        ).join('')}</div><div><button class="btn sm" data-act="resetLabels">還原預設文字</button></div>`
    )}</section>
 <section>${fold(
        'tpls',
        '<h2>介紹模板</h2>',
        `<div><button class="btn sm pri" data-act="addTpl">${ic('plus')}新增模板</button></div><p class="note" style="margin:0">建立角色時可選擇模板，也能在角色的介紹分類隨時套用。勾「長文」的欄位會以段落顯示。</p>
 <div class="tpls">${S.templates.map(
            t => `<div class="tplw" data-sid="${t.id}" >${fold(
                'tpl-' + t.id,
                esc(t.name) || '未命名模板',
                `<div class="tplc"><div class="trow"><input class="tn" value="${esc(t.name)}" data-in="tpln" data-t="${t.id}" aria-label="模板名稱"><span></span><button class="ib sm" data-act="delTpl" data-id="${t.id}" aria-label="刪除模板">${ic('trash')}</button></div><div data-sort="Tf" data-p="${t.id}" style="display:grid;gap:8px">${t.fields.map(
                    f => `<div class="trow" data-sid="${f.id}" style="grid-template-columns:auto minmax(0,1fr) auto auto">${grip()}<input value="${esc(f.label)}" data-in="tfl" data-t="${t.id}" data-f="${f.id}" aria-label="欄位名稱"><label class="ck"><input type="checkbox" ${f.long ? 'checked' : ''} data-in="tflong" data-t="${t.id}" data-f="${f.id}">長文</label><button class="ib sm" data-act="delTf" data-p="${t.id}" data-id="${f.id}" aria-label="刪除">${ic('trash')}</button></div>`
                ).join('')}</div><div><button class="btn sm" data-act="addTf" data-t="${t.id}">${ic('plus')}新增欄位</button></div></div>`
            )}</div>`
        ).join('') || empty('還沒有模板。')}</div>`
    )}</section>
 <section><div class="sec-h" style="margin:0"><h2>${GUEST ? '訪客模式' : 'Google 雲端硬碟'}</h2></div>${drivePanel()}</section>
 <section><h2>備份與檔案</h2><p class="note" style="margin:0">文字資料目前約 ${size}。匯出的壓縮檔包含文字和圖片；匯入也支援舊的 .json 備份。</p>
<div class="row"><button class="btn" data-act="exportJSON">匯出備份（含圖片 .zip）</button><button class="btn" data-act="exportText">只匯出文字（.json）</button><button class="btn" data-act="importJSON">匯入備份</button><button class="btn" data-act="resetAll">清空所有角色與劇本</button></div></section>
 </div></section>`
}

/* ---------- graph ---------- */
function sim(st, ids, edges, fix) {
    const n = ids.length;
    if (n < 2) {
        if (n)
            st[ids[0]] = {
                x: 0,
                y: 0
            };
        return
    }
    for (let it = 0; it < 360; it++) {
        const t = 1 - it / 360,
        F = {};
        ids.forEach(i => F[i] = {
            x: 0,
            y: 0
        });
        for (let a = 0; a < n; a++)
            for (let b = a + 1; b < n; b++) {
                const p = st[ids[a]],
                q = st[ids[b]];
                let dx = p.x - q.x,
                dy = p.y - q.y,
                d2 = dx * dx + dy * dy;
                if (d2 < 1) {
                    dx = Math.random() - .5;
                    dy = Math.random() - .5;
                    d2 = 1
                }
                const d = Math.sqrt(d2),
                f = 90000 / d2;
                F[ids[a]].x += dx / d * f;
                F[ids[a]].y += dy / d * f;
                F[ids[b]].x -= dx / d * f;
                F[ids[b]].y -= dy / d * f
            }
        edges.forEach(
            e => {
                const p = st[e.a],
                q = st[e.b];
                if (!F[e.a] || !F[e.b] || e.a === e.b)
                    return;
                const dx = q.x - p.x,
                dy = q.y - p.y,
                d = Math.hypot(dx, dy) || 1,
                f = (d - 230) * .06;
                F[e.a].x += dx / d * f;
                F[e.a].y += dy / d * f;
                F[e.b].x -= dx / d * f;
                F[e.b].y -= dy / d * f
            }
        );
        ids.forEach(
            i => {
                const p = st[i];
                F[i].x -= p.x * .015;
                F[i].y -= p.y * .015;
                const m = Math.hypot(F[i].x, F[i].y),
                cap = 40 * t + 1,
                k = m > cap ? cap / m : 1;
                p.x += F[i].x * k;
                p.y += F[i].y * k
            }
        );
        if (fix && st[fix]) {
            st[fix].x = 0;
            st[fix].y = 0
        }
    }
}
function Graph(host, g, o) {
    o = o || {};
    const svg = host.querySelector('svg'),
    { key, nodes, edges, center } = g,
    st = POS[key] || (POS[key] = {}),
    free = !!o.free,
    dom = key + (free ? '-f' : ''),
    dense = nodes.length > 40;
    const fresh = nodes.some(n => !st[n.id]);
    nodes.forEach(
        (n, i) => {
            if (!st[n.id]) {
                const a = i / nodes.length * Math.PI * 2 + .4;
                st[n.id] = {
                    x: Math.cos(a) * 220,
                    y: Math.sin(a) * 220
                }
            }
        }
    );
    if (fresh)
        sim(st, nodes.map(n => n.id), edges, center);
    const pair = new Set(edges.map(e => e.a + '>' + e.b));
    let T = {
        k: 1,
        tx: 0,
        ty: 0
    },
    touched = false,
    raf = 0,
    minK = .35;
    /* 預覽人很多時圓點縮小；畫布裡縮小到看不清時先隱藏文字，放大才顯示 */
    const av = S.site.graphAvatar !== false,
    base = () => av ? (!free && dense ? 10 : (host.clientWidth < 520 ? 18 : 22)) : 6,
    rad = () => base() * Math.max(.5, Math.min(2.6, T.k));
    const P = id => ({
        x: st[id].x * T.k + T.tx,
        y: st[id].y * T.k + T.ty
    });
    const paint = () => {
        const r = rad(),
        showEl = !dense || T.k >= .5,
        fz = Math.max(1, Math.min(1.8, T.k)),
        showNl = nodes.length <= 36 || T.k >= (dense ? .6 : .45);
        let s = `<defs><marker id="ar-${dom}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" class="ah"/></marker><clipPath id="cp-${dom}"><circle r="${r}"/></clipPath></defs><g class="vw">`, lb = '';
        edges.forEach(
            e => {
                if (e.a === e.b || !st[e.a] || !st[e.b])
                    return;
                const a = P(e.a),
                b = P(e.b),
                dx = b.x - a.x,
                dy = b.y - a.y,
                d = Math.hypot(dx,
                dy) || 1,
                ux = dx / d,
                uy = dy / d;
                const off = !e.mutual && pair.has(e.b + '>' + e.a) ? 44 : 0;
                const sx = a.x + ux * (r + 3),
                sy = a.y + uy * (r + 3),
                ex = b.x - ux * (r + (e.mutual ? 3 : 7)),
                ey = b.y - uy * (r + (e.mutual ? 3 : 7)),
                cx = (a.x + b.x) / 2 - uy * off,
                cy = (a.y + b.y) / 2 + ux * off;
                s += `<path class="edge" d="M${sx.toFixed(1)} ${sy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}"${e.mutual ? '' : ` marker-end="url(#ar-${dom})"`}/>`;
                if (e.label && showEl) {
                    const mx = .25 * sx + .5 * cx + .25 * ex,
                    my = .25 * sy + .5 * cy + .25 * ey;
                    lb += `<text class="el" x="${mx.toFixed(1)}" y="${(my + 4).toFixed(1)}" style="font-size:${(11 * fz).toFixed(1)}px">${esc(e.label)}</text>`
                }
            }
        );
        s += lb + nodes.map(
            n => {
                const p = P(n.id),
                ctr = n.id === center;
                const body = av ? `<circle class="nb" r="${r.toFixed(1)}"/>${n.avatar ? `${avImg(n, r, dom, sched)}` : `<text class="ni" y="${(r * .33).toFixed(1)}" style="font-size:${(r * .9).toFixed(0)}px">${esc(first(n.name))}</text>`}` : `<circle r="18" fill="transparent"/><circle class="gd" r="${(ctr ? r * 1.7 : r).toFixed(1)}"/>`;
                return `<g class="nd${ctr ? ' ctr' : ''}${isOther(n) ? ' oth' : ''}" data-n="${n.id}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})" tabindex="0" role="link" aria-label="${esc(n.name)}">${body}${isOther(n) ? `<circle class="nrg" r="${((av ? r : (ctr ? r * 1.7 : r)) + 3).toFixed(1)}"/>` : ''}${showNl ? `<text class="nl" y="${(r + (av ? 15 * fz : ctr ? 22 : 17)).toFixed(1)}" style="font-size:${(12 * fz).toFixed(1)}px">${esc(n.name)}</text>` : ''}</g>`
            }
        ).join('') + '</g>';
        svg.innerHTML = s
    };
    const sched = () => {
        if (raf)
            return;
        raf = requestAnimationFrame(() => {
            raf = 0;
            paint()
        })
    };
    this.fit = force => {
        const Wd = host.clientWidth,
        Hh = host.clientHeight;
        if (!Wd || !Hh)
            return;
        if (free && touched && !force) {
            paint();
            return
        }
        const ps = nodes.map(n => st[n.id]),
        xs = ps.map(p => p.x),
        ys = ps.map(p => p.y);
        let x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        y0 = Math.min(...ys),
        y1 = Math.max(...ys);
        if (center && st[center]) {
            const c = st[center],
            dx = Math.max(c.x - x0, x1 - c.x),
            dy = Math.max(c.y - y0, y1 - c.y);
            x0 = c.x - dx;
            x1 = c.x + dx;
            y0 = c.y - dy;
            y1 = c.y + dy
        }
        const pad = base() + 40;
        let k = Math.min((Wd - pad * 2) / ((x1 - x0) || 1), (Hh - pad * 2 - 24) / ((y1 - y0) || 1), 1.25);
        if (free)
            k = Math.max(k, minK);
        T = {
            k,
            tx: Wd / 2 - (x0 + x1) / 2 * k,
            ty: (Hh - 24) / 2 - (y0 + y1) / 2 * k + 8
        };
        paint()
    };
    if (free) {
        const ptrs = new Map();
        let drag = null,
        pan = null,
        pv = null;
        const zoomAt = (cx, cy, nk) => {
            nk = Math.max(.06, Math.min(4, nk));
            const r = nk / T.k;
            T.tx = cx - (cx - T.tx) * r;
            T.ty = cy - (cy - T.ty) * r;
            T.k = nk
        };
        svg.addEventListener(
            'pointerdown',
            e => {
                ptrs.set(e.pointerId, {
                    x: e.clientX,
                    y: e.clientY
                });
                try {
                    svg.setPointerCapture(e.pointerId)
                } catch (_) {}
                if (ptrs.size >= 2) {
                    drag = null;
                    pan = null;
                    const[a, b] = [...ptrs.values()];
                    pv = {
                        d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
                        mx: (a.x + b.x) / 2,
                        my: (a.y + b.y) / 2
                    };
                    touched = true;
                    return
                }
                const n = e.target.closest('.nd');
                if (n)
                    drag = {
                        id: n.dataset.n,
                        x0: e.clientX,
                        y0: e.clientY,
                        moved: false
                    };
                else
                    pan = {
                        x0: e.clientX,
                        y0: e.clientY,
                        dx: 0,
                        dy: 0,
                        on: false
                    }
            }
        );
        svg.addEventListener(
            'pointermove',
            e => {
                if (!ptrs.has(e.pointerId))
                    return;
                ptrs.set(e.pointerId, {
                    x: e.clientX,
                    y: e.clientY
                });
                const rc = svg.getBoundingClientRect();
                if (pv && ptrs.size >= 2) {
                    const[a, b] = [...ptrs.values()],
                    d = Math.hypot(a.x - b.x, a.y - b.y) || 1,
                    mx = (a.x + b.x) / 2,
                    my = (a.y + b.y) / 2;
                    T.tx += mx - pv.mx;
                    T.ty += my - pv.my;
                    zoomAt(mx - rc.left, my - rc.top, T.k * d / pv.d);
                    pv = {
                        d,
                        mx,
                        my
                    };
                    sched();
                    return
                }
                if (drag) {
                    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6)
                        return;
                    drag.moved = true;
                    st[drag.id] = {
                        x: (e.clientX - rc.left - T.tx) / T.k,
                        y: (e.clientY - rc.top - T.ty) / T.k
                    };
                    sched()
                } else
                    if (pan) {
                        pan.dx = e.clientX - pan.x0;
                        pan.dy = e.clientY - pan.y0;
                        if (!pan.on && Math.hypot(pan.dx, pan.dy) < 4)
                            return;
                        pan.on = true;
                        const v = svg.querySelector('.vw');
                        if (v)
                            v.setAttribute('transform', `translate(${pan.dx} ${pan.dy})`)
                    }
            }
        );
        const end = e => {
            ptrs.delete(e.pointerId);
            if (ptrs.size < 2)
                pv = null;
            if (ptrs.size)
                return;
            const d = drag,
            p = pan;
            drag = null;
            pan = null;
            if (d && !d.moved && e.type === 'pointerup' && d.id !== center)
                (o.nav || (id => go('c-' + id)))(d.id);
            if (p && p.on) {
                T.tx += p.dx;
                T.ty += p.dy;
                touched = true;
                paint()
            }
        };
        svg.addEventListener('pointerup', end);
        svg.addEventListener('pointercancel', end);
        svg.addEventListener(
            'wheel',
            e => {
                e.preventDefault();
                const rc = svg.getBoundingClientRect();
                zoomAt(e.clientX - rc.left, e.clientY - rc.top, T.k * Math.exp(-e.deltaY * .0015));
                touched = true;
                sched()
            },
            {
                passive: false
            }
        );
        svg.addEventListener(
            'keydown',
            e => {
                const n = e.target.closest && e.target.closest('.nd');
                if (n && e.key === 'Enter' && n.dataset.n !== center)
                    (o.nav || (id => go('c-' + id)))(n.dataset.n)
            }
        );
        host.addEventListener(
            'click',
            e => {
                const b = e.target.closest('[data-gz]');
                if (!b)
                    return;
                const a = b.dataset.gz,
                cx = host.clientWidth / 2,
                cy = host.clientHeight / 2;
                if (a === 'fit') {
                    touched = false;
                    minK = .06;
                    this.fit(true)
                } else {
                    zoomAt(cx, cy, T.k * (a === 'in' ? 1.4 : 1 / 1.4));
                    touched = true;
                    paint()
                }
            }
        );
    }
    this.fit()
}
function mountGraphs() {
    GR.forEach(
        g => {
            const host = app.querySelector(`[data-graph="${g.key}"]`);
            if (!host)
                return;
            const free = host.classList.contains('free');
            const G = new Graph(host,
            g,
            {
                free
            });
            const graphRO = new ResizeObserver(() => G.fit());
            graphRO.observe(host);
            ROs.push(graphRO);
            if (!free) {
                host.classList.add('prevw');
                host.tabIndex = 0;
                host.setAttribute('role', 'button');
                host.setAttribute('aria-label', '展開關係圖');
                host.insertAdjacentHTML('beforeend', `<span class="gex">${ic('expand')}<span>點一下展開</span></span>`);
                const open = () => openGraph(g,
                host.dataset.title);
                host.addEventListener('click',
                open);
                host.addEventListener('keydown',
                e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        open()
                    }
                })
            }
        }
    )
}
/* 展開的關係圖：全螢幕、無邊界，可以拖曳平移、滾輪或兩指縮放 */
let GOV = null;
function closeGraph() {
    if (!GOV)
        return;
    GOV.ro.disconnect();
    GOV.el.remove();
    GOV = null;
    document.body.style.overflow = ''
}
function openGraph(g, title) {
    closeGraph();
    const el = document.createElement('div');
    el.className = 'gov';
    el.innerHTML = `<header class="gbar"><button type="button" class="ib" data-gx aria-label="關閉">${ic('x')}</button><b>${esc(title || '關係圖')}</b><small>拖曳空白處移動，兩指或滾輪縮放，點角色前往</small></header><div class="fig free"><svg role="img" aria-label="角色關係圖"></svg>${gctl()}</div>`;
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    const host = el.querySelector('.fig'), G = new Graph(host, g, {
        free: true,
        nav: id => {
            closeGraph();
            go('c-' + id)
        }
    }), ro = new ResizeObserver(() => G.fit());
    ro.observe(host);
    GOV = {
        el,
        ro
    };
    el.querySelector('[data-gx]').addEventListener('click', closeGraph)
}
document.addEventListener(
    'keydown',
    e => {
        if (e.key === 'Escape')
            closeGraph();
        const j = e.target.closest && e.target.closest('.jmp');
        if (j && (e.key === 'Enter' || e.key === ' ') && e.target === j) {
            e.preventDefault();
            A.jump(j.dataset)
        }
    }
);
window.addEventListener('popstate', closeGraph);
window.addEventListener('hashchange', closeGraph);

/* ========== 編輯功能：視窗、表單、編輯器、拖曳排序、按鈕動作 ========== */
/* ---------- modal + forms ---------- */
/* 保留原檔：瀏覽器能直接顯示的格式不縮小、不重新壓縮 */
function readImg(file) {
    const asURL = () => new Promise(
        (res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.onerror = rej;
            fr.readAsDataURL(file)
        }
    );
    return asURL().then(
        u => new Promise(
            (res, rej) => {
                const im = new Image();
                im.onerror = rej;
                im.onload = () => {
                    if (/^data:image\/(jpeg|png|webp|gif|svg\+xml|avif)[;,]/.test(u))
                        return res(u);
                    const cv = document.createElement('canvas');
                    cv.width = im.naturalWidth;
                    cv.height = im.naturalHeight;
                    cv.getContext('2d').drawImage(im, 0, 0);
                    res(cv.toDataURL('image/png'))
                };
                im.src = u
            }
        )
    )
}
/* Android：不限定 accept，才會開「檔案選擇器」而不是相簿，保留下載日期 */
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const IMG_ACCEPT = IS_ANDROID ? '' : 'image/*';
const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|avif|bmp|svg|heic|heif)$/i.test(f.name);
/* 選到非圖片時擋下（要比其他 change 監聽先執行） */
document.addEventListener('change', e => {
    const t = e.target;
    if (t.type !== 'file' || !t.dataset.img || !t.files?.length || [...t.files].every(isImg))
        return;
    e.stopImmediatePropagation();
    t.value = '';
    alert('請選擇圖片檔案')
}, true);
function pickFiles(multi, cb, accept = 'image/*') {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept === 'image/*' ? IMG_ACCEPT : accept;
    i.multiple = multi;
    i.hidden = true;
    document.body.appendChild(i);
    i.addEventListener('change', () => {
        let fs = [...i.files];
        if (accept === 'image/*') {
            const n = fs.length;
            fs = fs.filter(isImg);
            if (fs.length < n)
                alert('已略過非圖片檔案')
        }
        i.remove();
        if (fs.length)
            cb(fs)
    });
    i.click()
}
const fld = (l, inner, hint) => `<label class="fl"><span>${l}</span>${inner}${hint ? `<small>${hint}</small>` : ''}</label>`;
const fldD = (l, inner, hint) => `<div class="fl"><span>${l}</span>${inner}${hint ? `<small>${hint}</small>` : ''}</div>`;
const inp = (n, v, ph = '') => `<input name="${n}" value="${esc(v)}" placeholder="${esc(ph)}">`;
const ta = (n, v, rows = 4, ph = '') => `<textarea name="${n}" rows="${rows}" placeholder="${esc(ph)}"${n === 'fields' ? '' : ' data-md'}>${esc(v)}</textarea>`;
const posOk = x => /^\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%( \d(\.\d+)?)?$/.test(x || '') ? x : '';
const imgF = (n, v, max, pos, ratio) => `<div class="imgf"><div class="prev" data-pv="${n}">${v ? `<img src="${esc(U(v))}" alt="">` : '<span>尚未選擇</span>'}</div><input type="hidden" name="${n}" value="${esc(v || '')}">${ratio ? `<input type="hidden" name="${n}Pos" value="${esc(pos || '')}">` : ''}<div class="row"><label class="btn sm">${ic('img')}選擇圖片<input type="file" accept="${IMG_ACCEPT}" data-img="${n}" data-max="${max}" hidden></label><button type="button" class="btn sm" data-clr="${n}">移除</button></div>${ratio ? '<small class="pph">想調整顯示的範圍：存檔後，在頁面上直接點這張圖，就能拖曳、放大縮小。</small>' : ''}</div>`;
const MDHINT = '選取文字後按上方按鈕加格式；圖片可以直接貼上（Ctrl+V）或拖進來；「折疊」「分頁」會直接插入方塊，點標題或分頁名稱就能改字，按 ＋ 新增分頁';
const imgFA = (n, v, max, o) => imgF(n, v, max, o?.[n + 'Pos'], n === 'avatar' ? '3 / 4' : '16 / 9') + `<div class="g2" style="margin-top:8px"><input name="${n}Artist" value="${esc(o?.[n + 'Artist'] || '')}" placeholder="繪師（選填）" aria-label="繪師"><input name="${n}Link" value="${esc(o?.[n + 'Link'] || '')}" placeholder="繪師連結 https://（選填）" aria-label="繪師連結"></div>`;
const artOf = (v, n) => ({
    [n + 'Pos']: posOk(v[n + 'Pos']),
    [n + 'Artist']: (v[n + 'Artist'] || '').trim(),
    [n + 'Link']: safeUrl(v[n + 'Link'])
});
const vals = f => {
    const o = {};
    new FormData(f).forEach((v, k) => {
        if (typeof v === 'string')
            o[k] = v
    });
    return o
};
function modal({ title, body, ok = '儲存', danger = false, onOk, wide }) {
    const el = document.createElement('div');
    el.className = 'ov';
    el.innerHTML = `<form class="md${wide ? ' wide' : ''}" novalidate role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button type="button" class="ib" data-x aria-label="關閉">${ic('x')}</button></header><div class="mb">${body}</div><footer>${onOk ? `<button type="button" class="btn" data-x>取消</button><button class="btn ${danger ? 'danger' : 'pri'}" type="submit">${ok}</button>` : '<button type="button" class="btn" data-x>完成</button>'}</footer></form>`;
    const f = el.querySelector('form'), close = () => {
        el.remove();
        document.removeEventListener('keydown', kd)
    }, kd = e => {
        const o = $$('.ov');
        if (e.key === 'Escape' && o[o.length - 1] === el)
            close()
    };
    document.addEventListener('keydown', kd);
    el.addEventListener(
        'click',
        e => {
            if (e.target.closest('[data-x]') || (e.target === el && !onOk))
                return close();
            const c = e.target.closest('[data-clr]');
            if (c) {
                f.elements[c.dataset.clr].value = '';
                if (f.elements[c.dataset.clr + 'Pos'])
                    f.elements[c.dataset.clr + 'Pos'].value = '';
                el.querySelector(`[data-pv="${c.dataset.clr}"]`).innerHTML = '<span>尚未選擇</span>'
            }
        }
    );
    el.addEventListener(
        'change',
        async e => {
            const t = e.target;
            if (t.type !== 'file' || !t.dataset.img || !t.files[0])
                return;
            const pv = el.querySelector(`[data-pv="${t.dataset.img}"]`);
            pv.innerHTML = '<span>處理中…</span>';
            try {
                const u = await readImg(t.files[0], +t.dataset.max || 1600);
                const wrap = pv.closest('.imgf');
                let st = wrap.querySelector('.dupst');
                if (!st)
                    wrap.insertAdjacentHTML('beforeend', '<span class="pph dupst" role="status"></span>');
                st = wrap.querySelector('.dupst');
                st.style.color = '';
                st.textContent = '⏳ 正在比對有沒有新增過…';
                const old = f.elements[t.dataset.img].value;
                findDup(u, imgScope(old)).then(where => {
                    if (!st.isConnected)
                        return;
                    st.style.color = where ? '#b3261e' : '';
                    st.textContent = where ? `⚠ 已經在${where}新增過了` : '✓ 沒有發現重複'
                }).catch(() => { st.textContent = '' });
                f.elements[t.dataset.img].value = u;
                if (f.elements[t.dataset.img + 'Pos'])
                    f.elements[t.dataset.img + 'Pos'].value = '';
                pv.innerHTML = `<img src="${u}" alt="">`
            } catch (_) {
                pv.innerHTML = '<span>無法讀取</span>'
            }
        }
    );
    f.addEventListener('submit', e => {
        e.preventDefault();
        if (onOk && onOk(f, el) === false)
            return;
        close()
    });
    el.close = close;
    document.body.appendChild(el);
    mdBars(el);
    setTimeout(
        () => {
            const x = f.querySelector('.mb input:not([type=hidden]):not([type=file]):not([type=checkbox]),.mb textarea');
            if (x && matchMedia('(pointer:fine)').matches)
                x.focus()
        },
        40
    );
    return el
}
function confirmBox(title, text, fn, ok = '刪除') {
    modal({
        title,
        body: `<p>${esc(text)}</p>`, ok, danger: true, onOk: () => {
            fn()
        }
    })
}
function toast(m) {
    let t = $('.toast');
    if (!t) {
        t = document.createElement('div');
        t.className = 'toast';
        t.setAttribute('role', 'status');
        document.body.appendChild(t)
    }
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), 2600)
}
const need = (v, msg) => {
    if (!String(v || '').trim()) {
        toast(msg);
        return false
    }
    return true
};

function worldForm(w) {
    const n = !w;
    modal(
        {
            title: n ? '新增劇本' : '封面與簡介',
            body: fld('名稱', inp('name', w?.name || '', '例如：霧港')) + fld('一句話介紹', inp('tagline', w?.tagline || '')) + fldD('封面圖', imgF('cover', w?.cover, 2000, w?.coverPos, '16 / 9'), '建議使用橫式圖片') + fld('作者', inp('author', w?.author || '')) + fld('劇本連結', inp('url', w?.url || '', 'https://…')) + fld('劇本總覽', ta('desc', w?.desc || '', 6), '空一行會分成新段落；細節可以在「劇本設定」分頁分段新增'),
            onOk: f => {
                const v = vals(f);
                if (!need(v.name, '請填寫名稱'))
                    return false;
                if (n) {
                    w = {
                        id: uid(),
                        sections:[],
                        paros:[],
                        events:[]
                    };
                    S.worlds.push(w)
                }
                Object.assign(
                    w,
                    {
                        name: v.name.trim(),
                        tagline: v.tagline.trim(),
                        cover: v.cover,
                        coverVid: v.cover !== w.cover ? '' : w.coverVid || '',
                        coverPos: posOk(v.coverPos),
                        desc: v.desc,
                        author: v.author.trim(),
                        url: safeUrl(v.url)
                    }
                );
                save();
                n ? go('w-' + w.id) : render()
            }
        }
    )
}
function pofFld(c, lbl) {
    const others = S.chars.filter(x => !c || x.id !== c.id),
    cur = c?.paroOf || '',
    cws = cur && C(cur) ? chainW(cur) : [];
    if (!others.length)
        return '';
    const osel = `<select name="paroOf"><option value="">選擇角色…</option>${S.worlds.map(
        w => {
            const cs = others.filter(x => x.worldId === w.id);
            return cs.length ? `<optgroup label="${esc(w.name)}">${cs.map(
                x => `<option value="${x.id}" data-w="${chainW(x.id).join(' ')}" ${cur === x.id ? 'selected' : ''}>${esc(x.name)}${lnkOf(x) ? '（' + esc(chainW(x.id).slice(1).map(i => W(i) ? W(i).name : '').join(' › ')) + ' 的 Paro）' : ''}</option>`
            ).join('')}</optgroup>` : ''
        }
    ).join('')}</select>`;
    const usel = `<select name="paroUnder"><option value="">新分支（用這個角色的劇本名稱）</option>${S.worlds.map(
        w => w.paros.map(
            p => `<option value="${p.id}" data-w="${w.id}" ${cws.includes(w.id) ? '' : 'hidden'} ${c?.paroUnder === p.id ? 'selected' : ''}>併入「${esc(w.name)}」的分支：${esc(paroPath(w, p.id))}</option>`
        ).join('')
    ).join('')}</select>`;
    return `<div class="fl pofbox"><label class="pchk"><input type="checkbox" name="isParo" ${cur ? 'checked' : ''}><span>${lbl || '這是另一個劇本某個角色的 Paro'}</span></label><div class="pofw" ${cur ? '' : 'hidden'}>${fld('本體是誰', osel, '會出現在那個角色的 Paro 分頁，也會出現在那個劇本的 Paro 分支樹')}${fld('在那邊的分支樹顯示成', usel, '可以併進本體那條線上任何一個劇本的分支，包括最上層的主樹')}</div></div>`
}
document.addEventListener(
    'change',
    e => {
        const t = e.target;
        if (t.name === 'isParo') {
            const w = t.closest('.pofbox').querySelector('.pofw');
            w.hidden = !t.checked
        } else
            if (t.name === 'paroOf' && t.closest('.pofbox')) {
                const o = t.selectedOptions[0],
                ws = o && o.dataset.w ? o.dataset.w.split(' ') : [],
                u = t.closest('.pofbox').querySelector('select[name=paroUnder]');
                [...u.options].forEach(x => {
                    if (x.dataset.w)
                        x.hidden = !ws.includes(x.dataset.w)
                });
                if (u.selectedOptions[0] && u.selectedOptions[0].hidden)
                    u.value = ''
            }
    }
);
/* 一張全新的角色卡（預設分類＋欄位模板） */
function blankChar() {
    const layout = S.defaultTabs && S.defaultTabs.length ? S.defaultTabs : DEF_TABS.map(type => ({
        type,
        name: TYPES[type].name
}));
    const t = S.templates[0];
    return {
        id: uid(),
        created: Date.now(),
        refs:[],
        relations:[],
        paros:[],
        tabs: layout.map(x => newTab(x.type, x.name)),
        fields: t ? t.fields.map(x => ({
            id: uid(),
            label: x.label,
            value: '',
            long: !!x.long
        })) : []
    }
}
/* 快速新增 NPC：只填名字，PL 自動填 NPC。同名的角色已經有就直接用他，不重複建立 */
function quickNpc(name) {
    name = String(name || '').trim();
    if (!name)
        return null;
    const key = x => String(x || '').normalize('NFKC').toLowerCase().trim(),
    had = S.chars.find(x => key(x.name) === key(name));
    if (had)
        return had;
    const c = blankChar();
    Object.assign(c, {
        name,
        subtitle: '',
        avatar: '',
        tags: []
    });
    const f = c.fields.find(f => String(f.label || '').replace(/[.．\s　]/g, '').toUpperCase() === 'PL');
    if (f)
        f.value = 'NPC';
    else
        c.fields.unshift({
            id: uid(),
            label: 'PL',
            value: 'NPC',
            long: false
        });
    S.chars.push(c);
    return c
}
/* 別人的角色（含 NPC）在選單裡的小標籤，選角色時「我的」排前面 */
function otag(c) {
    const t = window.PLMINE ? PLMINE.tag(c) : '';
    return t ? `<small class="otag">（${esc(t)}）</small>` : ''
}
function castChars() {
    return window.PLMINE ? [...S.chars].sort((a, b) => !PLMINE.tag(a) === !PLMINE.tag(b) ? 0 : PLMINE.tag(a) ? 1 : -1) : S.chars
}
const npcAddBox = () => `<div class="npcadd"><input type="text" class="nq" placeholder="找不到？輸入名字新增 NPC" aria-label="新增 NPC 的名字" autocomplete="off" spellcheck="false"><button type="button" class="btn sm" data-npcadd>新增</button></div>`;
/* 劇本「選擇參加角色」視窗：先放進清單，按確定才真的建立（取消就不會留下多餘的角色） */
let NPCSEQ = 0;
function addNpcRow(input) {
    const m = input.closest('.md') || document,
    name = input.value.trim(),
    box = m.querySelector('.checks');
    if (!name) {
        toast('請輸入 NPC 的名字');
        return
    }
    if (!box)
        return;
    const had = [...box.querySelectorAll('input[data-npc]')].find(x => x.dataset.npc.toLowerCase() === name.toLowerCase());
    if (had)
        had.checked = true;
    else {
        const lab = document.createElement('label');
        lab.innerHTML = `<input type="checkbox" value="npc:${++NPCSEQ}" data-npc="${esc(name)}" checked>${esc(name)}<small class="otag">NPC・新</small>`;
        box.prepend(lab)
    }
    input.value = ''
}
document.addEventListener(
    'click',
    e => {
        const b = e.target.closest('[data-npcadd]');
        if (b)
            addNpcRow(b.parentElement.querySelector('.nq'))
    }
);
document.addEventListener(
    'keydown',
    e => {
        if (e.key === 'Enter' && e.target.matches && e.target.matches('.nq')) {
            e.preventDefault();
            addNpcRow(e.target)
        }
    }
);
const splitTags = v => String(v || '').split(/[,，、]/).map(s => s.trim()).filter(Boolean);
function charForm(c, wid) {
    const n = !c,
    mine = n ? (wid ? [wid] : []) : scnsOf(c).map(w => w.id);
    modal(
        {
            title: n ? '新增角色' : '角色基本資料',
            body: fld('名字', inp('name', c?.name || '')) + fld('稱號／一句話', inp('subtitle', c?.subtitle || '')) + fldD('角色主圖', imgFA('avatar', c?.avatar, 1400, c), '會裁成 3:4 直式顯示') + fld('標籤', inp('tags', (c?.tags || []).join('、'), '用頓號或逗號分隔')) + (S.worlds.length ? fldD(
                '參加的劇本（可不選）',
                `${wFilter()}<div class="checks wlist">${S.worlds.map(
                    w => `<label><input type="checkbox" data-scn="${w.id}" ${mine.includes(w.id) ? 'checked' : ''}>${esc(w.name)}</label>`
                ).join('')}</div>`
            ) : ''), onOk: f => {
                const v = vals(f);
                if (!need(v.name,
                '請填寫名字'))
                    return false;
                if (n) {
                    c = blankChar();
                    S.chars.push(c)
                }
                Object.assign(
                    c,
                    artOf(v,
                    'avatar'),
                    {
                        name: v.name.trim(),
                        subtitle: v.subtitle.trim(),
                        avatar: v.avatar,
                        tags: splitTags(v.tags)
                    }
                );
                f.querySelectorAll('[data-scn]').forEach(b => setCast(W(b.dataset.scn),
                c.id,
                b.checked));
                save();
                n ? go('c-' + c.id) : render()
            }
        }
    )
}
function secForm(wid, sid) {
    const w = W(wid),
    s = sid ? w.sections.find(x => x.id === sid) : null;
    modal(
        {
            title: s ? '編輯設定段落' : '新增設定段落',
            body: fld('標題', inp('title', s?.title || '', '例如：地理、勢力、魔法體系')) + fld('內容', ta('body', s?.body || '', 10), '空一行會分成新段落'),
            onOk: f => {
                const v = vals(f);
                if (!need(v.title, '請填寫標題'))
                    return false;
                if (s)
                    Object.assign(s, v);
                else
                    w.sections.push({
                        id: uid(),
                        ...v
                    });
                save();
                render()
            }
        }
    )
}
function evForm(wid, eid, cid) {
    const w = W(wid),
    e = eid ? w.events.find(x => x.id === eid) : null,
    cs = charsOf(wid),
    sel = e ? e.chars : (cid ? [cid] : []);
    const pos = e ? '' : fld(
        '放在',
        `<select name="pos"><option value="end">最後面</option><option value="start">最前面</option>${w.events.map(x => `<option value="${x.id}">「${esc(x.title)}」之後</option>`).join('')}</select>`, '之後也可以直接拖曳調整順序'
    );
    modal(
        {
            title: e ? '編輯事件' : '新增事件',
            body: fld('時間',
            inp('date', e?.date || '', '例如：霧港曆 318 年冬、高中二年級')) + fld('事件',
            inp('title', e?.title || '')) + fld('說明',
            ta('desc', e?.desc || '', 4)) + (cs.length ? fldD(
                '相關角色',
                `<div class="checks">${cs.map(
                    c => `<label><input type="checkbox" name="chars" value="${c.id}" ${sel.includes(c.id) ? 'checked' : ''}>${esc(c.name)}</label>`
                ).join('')}</div>`
            ) : '') + pos, onOk: f => {
                const v = vals(f);
                if (!need(v.title,
                '請填寫事件名稱'))
                    return false;
                const chars = $$('input[name=chars]:checked', f).map(x => x.value);
                const d = {
                    date: v.date.trim(),
                    title: v.title.trim(),
                    desc: v.desc,
                    chars
                };
                if (e)
                    Object.assign(e, d);
                else {
                    const x = {
                        id: uid(),
                        ...d
                    };
                    if (v.pos === 'start')
                        w.events.unshift(x);
                    else {
                        const i = w.events.findIndex(y => y.id === v.pos);
                        i < 0 ? w.events.push(x) : w.events.splice(i + 1,
                        0,
                        x)
                    }
                }
                save();
                render()
            }
        }
    )
}
function paroForm(wid, pid, parent) {
    const w = W(wid),
    p = pid ? w.paros.find(x => x.id === pid) : null;
    const bad = new Set();
    if (p) {
        const walk = id => {
            bad.add(id);
            w.paros.filter(x => x.parent === id).forEach(x => {
                if (!bad.has(x.id))
                    walk(x.id)
            })
        };
        walk(p.id)
    }
    const cur = p ? p.parent : (parent || '');
    modal(
        {
            title: p ? '編輯分支' : '新增 Paro 分支',
            body: fld('分支名稱', inp('name', p?.name || '', '例如：現代 AU、學園 AU')) + fld(
                '從哪裡長出來',
                `<select name="parent"><option value="">${esc(L('main'))}</option>${w.paros.filter(x => !bad.has(x.id)).map(
                    x => `<option value="${x.id}" ${cur === x.id ? 'selected' : ''}>${esc(paroPath(w,
                    x.id))}</option>`
                ).join('')}</select>`
            ) + fld('一句話說明', inp('desc', p?.desc || '', '這個平行世界和本篇有什麼不同')) + fldD('分支圖片', imgFA('cover', p?.cover, 2000, p)) + fld('詳細設定', ta('body', p?.body || '', 8), MDHINT), onOk: f => {
                const v = vals(f);
                if (!need(v.name,
                '請填寫分支名稱'))
                    return false;
                const d = {
                    name: v.name.trim(),
                    parent: v.parent,
                    desc: v.desc.trim(),
                    cover: v.cover,
                    body: v.body,
                    ...artOf(v,
                    'cover')
                };
                if (p)
                    Object.assign(p, d);
                else
                    w.paros.push({
                        id: uid(),
                        ...d
                    });
                save();
                render()
            }
        }
    )
}
function pvForm({ cid, vid, wid, pid }) {
    let c = cid ? C(cid) : null;
    const w = W(c ? c.worldId : wid);
    if (!w)
        return;
    const v = vid && c ? c.paros.find(x => x.id === vid) : null;
    if (!c) {
        const cs = charsOf(w.id).filter(o => !o.paros.some(x => x.paroId === pid));
        if (!cs.length) {
            toast(charsOf(w.id).length ? '這個劇本的角色都已經在這個分支了' : '這個劇本還沒有角色');
            return
        }
    }
    const csel = c ? '' : fld(
        '角色',
        `<select name="cid">${charsOf(w.id).filter(o => !o.paros.some(x => x.paroId === pid)).map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select>`
    );
    const cur = v ? v.paroId : pid;
    modal(
        {
            title: v ? '編輯 Paro 版本' : '新增 Paro 版本',
            body: csel + fld(
                '分支',
                `<select name="paroId">${w.paros.map(
                    p => `<option value="${p.id}" ${cur === p.id ? 'selected' : ''}>${esc(paroPath(w,
                    p.id))}</option>`
                ).join('')}</select>`
            ) + fld('這個版本的名字或身分', inp('title', v?.title || '', c ? c.name : '留空就用角色名字')) + fldD('圖片', imgFA('img', v?.img, 1800, v)) + pofFld(
                c ? {
                    id: c.id,
                    paroOf: v?.paroOf || '',
                    paroUnder: v?.paroUnder || ''
                } : null,
                '這個版本也是另一個角色的 Paro（併進那邊的分支樹）'
            ) + fld('簡介', ta('summary', v?.summary || '', 4)) + fld(
                '不同的設定',
                ta(
                    'fields',
                    (v?.fields || []).map(f => f.label + '：' + f.value).join('\n'),
                    4,
                    '每行一項，例如\n職業：高中生\n年齡：17'
                ),
                '格式：欄位：內容'
            ), onOk: f => {
                const x = vals(f);
                const cc = c || C(x.cid);
                if (!cc)
                    return false;
                const fields = x.fields.split('\n').map(
                    l => {
                        const m = /^\s*([^:：]+)[:：]\s*(.*)$/.exec(l);
                        return m ? {
                            label: m[1].trim(),
                            value: m[2].trim()
                        } : null
                    }
                ).filter(Boolean);
                const d = {
                    paroId: x.paroId,
                    paroOf: x.isParo && x.paroOf && x.paroOf !== cc.id ? x.paroOf : '',
                    paroUnder: x.isParo && x.paroOf ? (x.paroUnder || '') : '',
                    title: x.title.trim(),
                    img: x.img,
                    summary: x.summary,
                    fields,
                    ...artOf(x,
                    'img')
                };
                if (v)
                    Object.assign(v, d);
                else
                    cc.paros.push({
                        id: uid(),
                        ...d
                    });
                save();
                render()
            }
        }
    )
}
function galForm(cid, tid, gid) {
    const t = tabOf(cid, tid),
    g = gid ? t.items.find(x => x.id === gid) : null;
    modal(
        {
            title: g ? '編輯圖片' : '新增圖片',
            body: fldD('圖片', imgF('img', g?.img, 2400)) + '<div class="g2">' + fld('繪師', inp('artist', g?.artist || '')) + fldD('日期', typeof dtField === 'function' ? dtField('date', g?.date || '', '例如：2026-05') : inp('date', g?.date || '', '例如：2026-05')) + '</div>' + fld('繪師連結', inp('link', g?.link || '', 'https://…'), '會顯示在圖片右下角') + fld('備註', inp('note', g?.note || '', '例如：生日賀圖、私人委託')) + fldD('ft. 角色', charPick(g?.with, cid), '勾選後，這張圖也會出現在他們的圖庫裡') + rField(g?.rate),
            onOk: f => {
                const v = vals(f);
                if (!need(v.img, '請選擇圖片'))
                    return false;
                const d = {
                    img: v.img,
                    artist: v.artist.trim(),
                    date: v.date.trim(),
                    link: safeUrl(v.link),
                    note: v.note.trim(),
                    with: pickedSave(f),
                    rate: RATES[v.rate] ? v.rate : ''
                };
                if (v.link.trim() && !d.link) {
                    toast('連結需以 http:// 或 https:// 開頭');
                    return false
                }
                if (g)
                    Object.assign(g, d);
                else
                    t.items.unshift({
                        id: uid(),
                        ...d
                    });
                save();
                render()
            }
        }
    )
}
function artForm(cid, tid, aid) {
    const t = tabOf(cid, tid),
    a = aid ? t.items.find(x => x.id === aid) : null;
    modal(
        {
            title: a ? '編輯文章' : '寫新文章',
            body: fld('標題', inp('title', a?.title || '')) + fldD('日期', typeof dtField === 'function' ? dtField('date', a ? a.date : today(), '例如：2026-05-20') : inp('date', a ? a.date : today())) + fldD('封面圖（可不放）', imgFA('cover', a?.cover, 2000, a)) + fldD('文章裡還有誰', charPick(a?.with, cid), '勾選的角色，文章也會出現在他們的文章分頁') + rField(a?.rate) + fld('內文', ta('body', a?.body || '', 16), MDHINT),
            onOk: f => {
                const v = vals(f);
                if (!need(v.title, '請填寫標題'))
                    return false;
                const d = {
                    title: v.title.trim(),
                    date: v.date.trim(),
                    cover: v.cover,
                    body: v.body,
                    with: pickedSave(f),
                    rate: RATES[v.rate] ? v.rate : '',
                    ...artOf(v, 'cover')
                };
                if (a) {
                    Object.assign(a, d);
                    save();
                    render()
                } else {
                    const x = {
                        id: uid(),
                        ...d
                    };
                    t.items.unshift(x);
                    save();
                    go(`c-${cid}-${tid}-${x.id}`)
                }
            }
        }
    )
}
document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.name === 'mutual' && t.type === 'checkbox') {
        const d = (t.form || t.closest('.md') || document).querySelector('[data-rl]');
        if (d)
            d.hidden = t.checked
    }
});
function relForm(cid, rid, wid) {
    const c = C(cid),
    r = rid ? c.relations.find(x => x.id === rid) : null;
    const others = S.chars.filter(o => o.id !== cid);
    const mineL = others.filter(o => !PLMINE.tag(o)),
    otherL = others.filter(o => PLMINE.tag(o));
    const groups = (otherL.length ? [['我的角色', mineL], ['別人的角色（含 NPC）', otherL]] : [['角色', others]]).filter(g => g[1].length);
    modal(
        {
            title: r ? '編輯關係' : '新增關係',
            body: fld('劇本', scnSel(rid ? r?.scn : wid), '不指定的話，只出現在全部關係圖') + fld(
                '對象',
                `<select name="to">${groups.map(
                    ([n, l]) => `<optgroup label="${esc(n)}">${l.map(
                        o => `<option value="${o.id}" ${r && r.to === o.id ? 'selected' : ''}>${esc(o.name)}</option>`
                    ).join('')}</optgroup>`
                ).join('')}</select>`
            ) + fld('或新增 NPC', inp('npc', '', '只填名字'), '填了就會建立一位 NPC 當作對象（PL 自動填 NPC），上面的選擇會被忽略；已有同名角色就直接用他') + fld(`關係名稱（${esc(c.name)}眼中）`, inp('label', r?.label || '', '例如：青梅竹馬、宿敵、師徒')) + `<label class="ck"><input type="checkbox" name="mutual" ${r?.mutual ? 'checked' : ''}>雙向（對方也這樣稱呼這段關係，名稱一樣）</label><div data-rl ${r?.mutual ? 'hidden' : ''}>${fld('對方眼中的名稱', inp('rlabel', r?.rlabel || '', '不填＝單向，只有你看他'))}</div>` + fld(`${esc(c.name)}的想法`, ta('note', r?.note || '', 3)) + fld('對方的想法', ta('rnote', r?.rnote || '', 3), '兩邊的想法各自保存，不會被「雙向」蓋掉'), onOk: f => {
                const v = vals(f);
                if (!need(v.label, '請填寫關係'))
                    return false;
                if (!need(v.to || (v.npc || '').trim(), '請選擇對象，或填 NPC 的名字'))
                    return false;
                if ((v.npc || '').trim())
                    v.to = quickNpc(v.npc).id;
                if (v.to === cid) {
                    toast('對象不能是自己');
                    return false
                }
                if (v.scn) {
                    setCast(W(v.scn), cid, true);
                    setCast(W(v.scn), v.to, true)
                }
                const d = {
                    scn: v.scn,
                    to: v.to,
                    label: v.label.trim(),
                    mutual: !!v.mutual,
                    rlabel: v.mutual ? '' : (v.rlabel || '').trim(),
                    note: v.note,
                    rnote: v.rnote || ''
                };
                if (r)
                    Object.assign(r, d);
                else
                    c.relations.push({
                        id: uid(),
                        ...d
                    });
                save();
                render()
            }
        }
    )
}

