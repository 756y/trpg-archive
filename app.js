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
const C = id => S.chars.find(c => c.id === id) || (S.col || []).find(c => c.id === id);
/* 這個分頁是不是屬於「收藏」裡的作品／角色（收藏沒有 TRPG 劇本，也不能選 TRPG 角色） */
const inCol = t => (S.col || []).some(c => c.tabs.includes(t));
const charsOf = wid => (W(wid)?.cast || []).map(id => S.chars.find(c => c.id === id)).filter(Boolean);
const scnsOf = c => S.worlds.filter(w => (w.cast || []).includes(c.id));
const tplOf = id => S.templates.find(t => t.id === id);
const tabOf = (cid, tid) => {
    const c = C(cid);
    return c ? c.tabs.find(t => t.id === tid) : null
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
const wrow = w => CARD.wrow(w);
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
    return CARD.wcard(w)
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
            l: L('wMedia')
        }
    ];
    const body = tab === 'about' ? wAbout(w) : tab === 'timeline' ? timeline(w, null) : tab === 'graph' ? wGraph(w, cs) : tab === 'media' ? wMedia(w) : wChars(w, cs);
    return `<section class="whead">${w.cover ? `<div class="bg"><img src="${esc(U(w.cover))}" alt=""></div>` : ''}<div class="in"><a class="back" href="#">${ic('back')}${lbl('label:allWorlds', L('allWorlds'))}</a><h1>${ed('world:' + w.id + ':name', w.name)}</h1>${w.tagline || EDIT ? `<p>${ed('world:' + w.id + ':tagline', w.tagline)}</p>` : ''}${w.author || w.url ? `<div class="row" style="margin-top:12px">${w.author ? `<span>作者：${esc(w.author)}</span>` : ''}${safeUrl(w.url) ? `<a class="btn sm" href="${esc(w.url)}" target="_blank" rel="noopener">${ic('link')}劇本連結</a>` : ''}</div>` : ''}${E(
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
        e => `<li class="ev" data-sid="${e.id}"><span class="dot"></span><div class="dt">${esc(e.date)}</div><div class="bd"><div class="eh"><h3>${esc(e.title)}</h3>${E(ctl('Ev', w.id, e.id))}</div>${e.desc ? `<div class="prose">${fmt(e.desc)}</div>` : ''}${chipsOf(e.chars.map(C).filter(Boolean))}</div></li>`
    ).join('')}</ol>` : empty(cid ? '這個角色還沒有相關事件。' : '還沒有事件。')}`
}
const chipsOf = list => list.length ? `<div class="chips">${list.map(
    c => `<a class="chip" href="#c-${c.id}"><span class="a">${pic(c.avatar,
    c.name)}</span>${esc(c.name)}</a>`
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
        h = `<div class="sec-h">${H(c, t)}<div class="row">${S.templates.length ? `<select data-ch="applyTpl" data-id="${c.id}" aria-label="套用模板" style="width:auto"><option value="">套用模板…</option>${S.templates.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>` : ''}<button class="btn sm pri" data-act="addFld" data-id="${c.id}">${ic('plus')}新增欄位</button></div></div>
 <p class="note">拖曳左側把手排序；右側段落圖示切換「長文」。套用模板會把欄位換成整套模板（名稱相同的保留內容）；空白欄位訪客看不到。</p>
 ${c.fields.length ? `<div data-sort="Fld" data-p="${c.id}">${c.fields.map(
            f => `<div class="erow" data-sid="${f.id}">${grip()}<input class="k" value="${esc(f.label)}" data-in="fl" data-c="${c.id}" data-i="${f.id}" aria-label="欄位名稱"><div class="v">${f.long ? `<textarea rows="4" data-md data-in="fv" data-c="${c.id}" data-i="${f.id}" aria-label="${esc(f.label)}">${esc(f.value)}</textarea>` : `<input value="${esc(f.value)}" data-in="fv" data-c="${c.id}" data-i="${f.id}" aria-label="${esc(f.label)}">`}</div><span class="ctl"><button class="ib sm ${f.long ? 'on' : ''}" data-act="longFld" data-p="${c.id}" data-id="${f.id}" title="切換長文" aria-label="切換長文">${ic('para')}</button><button class="ib sm" data-act="delFld" data-p="${c.id}" data-id="${f.id}" aria-label="刪除">${ic('trash')}</button></span></div>`
        ).join('')}</div>` : empty('還沒有欄位。從模板套用，或自己新增。')}`
    } else {
        const sh = c.fields.filter(f => !f.long && String(f.value).trim()),
        lg = c.fields.filter(f => f.long && String(f.value).trim());
        h = !sh.length && !lg.length ? (c.refs.length ? '' : empty('尚未填寫介紹。')) : `${sh.length ? `<dl class="dl">${sh.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>` : ''}${lg.length ? `<div class="long">${lg.map(f => `<section><h3>${esc(f.label)}</h3><div class="prose">${fmt(f.value)}</div></section>`).join('')}</div>` : ''}`
    }
    if (c.refs.length || EDIT)
        h += `<section style="margin-top:60px"${EDIT ? ` class="dz" data-drop="ref" data-p="${c.id}"` : ''}><div class="sec-h"><h2>${ed('label:refs', L('refs'))}</h2>${E(`<button class="btn sm pri" data-act="addRef" data-id="${c.id}">${ic('plus')}上傳設定圖</button>`)}</div>${E('<p class="note">可以一次選很多張，或直接把圖片拖進這一區。拖曳把手排序。</p>')}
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
    [parent(o) ? null : o, ...(g.with || []).map(id => C(id))].forEach(x => {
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
    const ow = (C(ownerId) || {}).worldId,
    w = o.worldId !== ow && wOf(o.worldId);
    return `<button type="button" class="chip" data-cid="${o.id}" aria-pressed="${!!on}">${esc(o.name)}${otag(o)}${w ? `<small>${esc(w.name)}</small>` : ''}</button>`
}
function charPick(sel, ownerId) {
    const set = new Set(sel || []),
    rel = relatedIds(ownerId),
    others = S.chars.filter(o => o.id !== ownerId);
    if (!others.length)
        return '<p class="note" style="margin:0">還沒有其他角色可以勾選。</p>';
    const list = others.filter(o => rel.has(o.id) || set.has(o.id));
    return `<div class="pick" data-cp data-owner="${ownerId}"><input type="text" class="pq" placeholder="打名字找其他角色" aria-label="打名字找其他角色" autocomplete="off" spellcheck="false"><div class="plist" hidden></div><div class="cpick">${list.map(o => pickChip(o, ownerId, set.has(o.id))).join('')}</div>${list.length ? '' : '<p class="note pnone" style="margin:0">還沒有和他建立關係的角色，打名字就能找到其他人。</p>'}</div>`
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
    own = g => `<figure class="gi" data-sid="${g.id}">${nwImg(
        g,
        `<img ${IM(g.img)} alt="${esc(g.artist ? c.name + '，繪師 ' + g.artist : c.name)}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="gal${t.id}" data-cap="${esc(galCap(g, null, c))}">`
    )}${g.note ? `<p class="gn">${esc(g.note)}</p>` : ''}${withLine(g, null, c)}${link(safeUrl(g.link))}${E(
        `<div class="row" style="justify-content:flex-end">${ctl('Gal', c.id, g.id, {
            t: t.id, extra: avBtn(c.id, t.id, g)
        })}</div>`
    )}</figure>`,
    /* 別處新增、但有 ft. 到這個人（或屬於這部作品）的圖：和自己的圖放在一起，在這裡也能編輯、刪除（改的是同一張圖） */
    other = ({ g, o, x }) => `<figure class="gi">${nwImg(
        g,
        `<img ${IM(g.img)} alt="${esc(o.name + ' 的圖庫')}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="gal${t.id}" data-cap="${esc(galCap(g, o, c))}">`
    )}${g.note ? `<p class="gn">${esc(g.note)}</p>` : ''}${withLine(g, o, c)}${link(safeUrl(g.link))}${E(`<div class="row" style="justify-content:flex-end">${ctl('Gal', o.id, g.id, {
            t: x.id, extra: avBtn(o.id, x.id, g), grip: false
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
    return ns.length ? `<p class="arw">也有出場：${ns.map(x => plain ? esc(x.name) : `<a href="#c-${x.id}">${esc(x.name)}</a>`).join('、')}</p>` : ''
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
 <section><h2>我的 PL</h2><label class="fl"><span>我的 PL 名稱</span><input value="${esc(s.bulkPl || '')}" data-in="site" data-k="bulkPl" placeholder="例如：小明, 阿明（留空＝不分，全部都算我的）" autocomplete="off"><small>角色卡的 PL 欄包含這些名字，就是我的角色（PL 欄空白也算我的），可用逗號隔開多個。一鍵更新只更新我的角色；角色頁會多一顆篩選鈕，可以切換看我的／別人的。留空就不分，全部更新、全部顯示。</small></label></section>
 ${CARD.panel()}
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
                const body = av ? `<circle class="nb" r="${r.toFixed(1)}"/>${n.avatar ? `<image href="${esc(U(n.avatar))}" x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp-${dom})"/>` : `<text class="ni" y="${(r * .33).toFixed(1)}" style="font-size:${(r * .9).toFixed(0)}px">${esc(first(n.name))}</text>`}` : `<circle r="18" fill="transparent"/><circle class="gd" r="${(ctr ? r * 1.7 : r).toFixed(1)}"/>`;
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
function pickFiles(multi, cb, accept = 'image/*') {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.multiple = multi;
    i.hidden = true;
    document.body.appendChild(i);
    i.addEventListener('change', () => {
        const fs = [...i.files];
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
const imgF = (n, v, max, pos, ratio) => `<div class="imgf"><div class="prev" data-pv="${n}">${v ? `<img src="${esc(U(v))}" alt="">` : '<span>尚未選擇</span>'}</div><input type="hidden" name="${n}" value="${esc(v || '')}">${ratio ? `<input type="hidden" name="${n}Pos" value="${esc(pos || '')}">` : ''}<div class="row"><label class="btn sm">${ic('img')}選擇圖片<input type="file" accept="image/*" data-img="${n}" data-max="${max}" hidden></label><button type="button" class="btn sm" data-clr="${n}">移除</button></div>${ratio ? '<small class="pph">想調整顯示的範圍：存檔後，在頁面上直接點這張圖，就能拖曳、放大縮小。</small>' : ''}</div>`;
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
    return t ? `<small class="otag">${t}</small>` : ''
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

/* ---------- format toolbar ---------- */
const MDOPS = [
    ['b', '<b>B</b>', '粗體'],
    ['i', '<i>I</i>', '斜體'],
    ['s', '<s>S</s>', '刪除線'],
    ['q', '引言', '引言'],
    ['h', '小標題', '小標題'],
    ['l', '清單', '清單'],
    ['hr', '分隔線', '分隔線'],
    ['fold', '折疊', '折疊區塊（點標題展開）'],
    ['tabs', '分頁', '分頁區塊（像 Notion 的 Tab）'],
    ['a', '連結', '連結'],
    ['img', '圖片', '插入圖片（也可以直接貼上或拖進來）']
];
/* ---------- visual editor (stores the same text format) ---------- */
const WY_EMPTY = '<p><br></p>';
function wyFromMd(src) {
    const h = document.createElement('div');
    h.innerHTML = md(src || '');
    h.querySelectorAll('figure.mimg').forEach(
        f => {
            const i = f.querySelector('img'),
            c = f.querySelector('figcaption');
            f.replaceWith(wyImg(i ? i.dataset.src : '', c ? c.textContent : '', i ? i.getAttribute('src') : ''))
        }
    );
    [...h.querySelectorAll('details.fold,.mtabs')].reverse().forEach(
        d => {
            if (d.tagName === 'DETAILS') {
                const t = d.querySelector(':scope>summary'),
                b = d.querySelector(':scope>.fb');
                d.replaceWith(wyFold(t ? t.textContent : '', b ? b.innerHTML : ''))
            } else {
                const ns = [...d.querySelectorAll(':scope>.mtb>button')].map(x => x.textContent),
                ps = [...d.querySelectorAll(':scope>.mtp')].map(x => x.innerHTML);
                d.replaceWith(wyTabs(ns.map((n, i) =>[n, ps[i] || ''])))
            }
        }
    );
    return h.innerHTML || WY_EMPTY
}
function wyImg(src, cap, shown) {
    const f = document.createElement('figure');
    f.className = 'wimg';
    f.contentEditable = 'false';
    f.innerHTML = `<img src="${esc(shown || U(src))}" data-src="${esc(src)}" alt=""><input class="wi-c" value="${esc(cap || '')}" placeholder="圖片說明（可不填）"><span class="wy-x" title="移除圖片">✕</span>`;
    return f
}
async function wyAddFiles(ed, files) {
    const fs = [...files].filter(f => /^image\//.test(f.type));
    if (!fs.length)
        return false;
    for (const f of fs) {
        try {
            const u = await readImg(f, 1800);
            wyInsertBlock(ed, wyImg(u, '', u))
        } catch (e) {
            toast('有一張圖片讀不出來')
        }
    }
    return true
}
function wyFold(title, body) {
    const d = document.createElement('div');
    d.className = 'wf';
    d.innerHTML = `<div class="wf-h" contenteditable="false"><span class="wf-tri" title="收合／展開"></span><input class="wf-t" value="${esc(title || '')}" placeholder="折疊標題（點這裡輸入）"><span class="wy-x" title="移除這個折疊（保留內容）">✕</span></div><div class="wf-b">${body || WY_EMPTY}</div>`;
    return d
}
const wyTabIn = n => `<input class="wt-n" value="${esc(n || '')}" placeholder="分頁名稱" size="${wySz(n)}">`;
const wySz = n => Math.max(5, [...String(n || '')].reduce((a, ch) => a + (/[\x00-\xff]/.test(ch) ? 1 : 2), 0) + 1);
function wyTabs(list) {
    const d = document.createElement('div');
    d.className = 'wt';
    d.innerHTML = `<div class="wt-bar" contenteditable="false">${list.map(
        ([n], i) => `<span class="wt-tab" aria-selected="${i === 0}">${wyTabIn(n)}<span class="wt-del" title="刪除這個分頁">✕</span></span>`
    ).join('')}<button type="button" class="wt-add" title="新增分頁">＋</button><span class="wy-x" title="移除整組分頁（保留內容）">✕</span></div>${list.map(([,
    p], i) => `<div class="wt-p"${i ? ' hidden' : ''}>${p || WY_EMPTY}</div>`).join('')}`;
    return d
}
function wyInline(n) {
    let o = '';
    n.childNodes.forEach(
        c => {
            if (c.nodeType === 3) {
                o += c.textContent.replace(/ /g, ' ');
                return
            }
            if (c.nodeType !== 1)
                return;
            const t = c.tagName,
            x = wyInline(c);
            if (t === 'BR')
                o += '\n';
            else
                if (!x.trim())
                    o += x;
                else
                    if (t === 'B' || t === 'STRONG')
                        o += '**' + x + '**';
                    else
                        if (t === 'I' || t === 'EM')
                            o += '*' + x + '*';
                        else
                            if (t === 'S' || t === 'STRIKE' || t === 'DEL')
                                o += '~~' + x + '~~';
                            else
                                if (t === 'A' && c.getAttribute('href'))
                                    o += `[${x}](${c.getAttribute('href')})`;
                                else
                                    if (/^(DIV|P)$/.test(t))
                                        o += (o && !o.endsWith('\n') ? '\n' : '') + x;
                                    else
                                        o += x
        }
    );
    return o
}
function wyBlocks(root) {
    const out = [];
    let buf = '';
    const push = s => {
        s = s.replace(/^\n+|\n+$/g, '');
        if (s.trim())
            out.push(s)
    };
    const fl = () => {
        push(buf);
        buf = ''
    };
    root.childNodes.forEach(
        c => {
            if (c.nodeType === 3) {
                buf += c.textContent.replace(/ /g, ' ');
                return
            }
            if (c.nodeType !== 1)
                return;
            const t = c.tagName;
            if (t === 'BR') {
                buf += '\n';
                return
            }
            if (/^(B|STRONG|I|EM|S|STRIKE|DEL|A|SPAN|U|FONT)$/.test(t)) {
                buf += wyInline({
                    childNodes:[c]
                });
                return
            }
            fl();
            if (c.classList.contains('wf')) {
                const ti = c.querySelector(':scope>.wf-h>.wf-t'),
                b = c.querySelector(':scope>.wf-b');
                out.push(
                    `[折疊] ${(ti ? ti.value : '').replace(/\n/g, ' ').trim() || '展開'}\n${b ? wyBlocks(b) : ''}\n[/折疊]`
                );
                return
            }
            if (c.classList.contains('wt')) {
                const ns = [...c.querySelectorAll(':scope>.wt-bar .wt-n')],
                ps = [...c.querySelectorAll(':scope>.wt-p')];
                out.push(
                    ps.map(
                        (p, i) => `[分頁] ${(ns[i] ? ns[i].value : '').replace(/\n/g, ' ').trim() || '分頁 ' + (i + 1)}\n${wyBlocks(p)}`
                    ).join('\n') + '\n[/分頁]'
                );
                return
            }
            if (c.classList.contains('wimg')) {
                const i = c.querySelector('img'),
                cp = c.querySelector('.wi-c');
                if (i && i.dataset.src)
                    out.push(`![${(cp ? cp.value : '').replace(/[\[\]\n]/g,
                    ' ').trim()}](${i.dataset.src})`);
                return
            }
            if (t === 'HR') {
                out.push('---');
                return
            }
            if (/^H[1-6]$/.test(t)) {
                push('## ' + wyInline(c).replace(/\n/g, ' '));
                return
            }
            if (t === 'BLOCKQUOTE') {
                const s = wyBlocks(c).split('\n').filter(x => x.trim());
                if (s.length)
                    out.push(s.map(x => '> ' + x).join('\n'));
                return
            }
            if (t === 'UL' || t === 'OL') {
                const s = [...c.children].map(li => wyInline(li).replace(/\n/g, ' ').trim()).filter(Boolean);
                if (s.length)
                    out.push(s.map(x => '- ' + x).join('\n'));
                return
            }
            if (c.querySelector('.wf,.wt,blockquote,ul,ol,hr,h3,p,div')) {
                const s = wyBlocks(c);
                if (s)
                    out.push(s);
                return
            }
            push(wyInline(c))
        }
    );
    fl();
    return out.join('\n\n')
}
function wyTail(ed) {
    [ed, ...ed.querySelectorAll('.wf-b,.wt-p')].forEach(
        box => {
            const l = box.lastElementChild;
            const blank = l && /^(P|DIV)$/.test(l.tagName) && !l.classList.length && !l.textContent.trim() && !l.querySelector('img');
            if (!blank) {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                box.appendChild(p)
            }
        }
    )
}
function wySync(ed) {
    wyTail(ed);
    const t = ed._ta;
    if (!t)
        return;
    const v = wyBlocks(ed);
    if (t.value !== v) {
        t.value = v;
        t.dispatchEvent(new Event('input', {
            bubbles: true
        }))
    }
}
function wyMount(t) {
    try {
        document.execCommand('defaultParagraphSeparator', false, 'p')
    } catch (e) {}
    const ed = document.createElement('div');
    ed.className = 'wy prose';
    ed.contentEditable = 'true';
    ed.spellcheck = false;
    ed._ta = t;
    ed.innerHTML = wyFromMd(t.value);
    ed.dataset.ph = t.placeholder || '';
    const rows = +t.getAttribute('rows') || 4;
    ed.style.minHeight = Math.max(3, rows) * 1.75 + 'em';
    t.hidden = true;
    t.style.display = 'none';
    t.after(ed);
    wyTail(ed);
    ed.addEventListener('input', () => wySync(ed));
    ed.addEventListener(
        'paste',
        e => {
            if (e.target.tagName === 'INPUT')
                return;
            e.preventDefault();
            const cd = e.clipboardData || window.clipboardData;
            const fs = [...(cd.files || [])].filter(f => /^image\//.test(f.type));
            if (!fs.length && cd.items)
                [...cd.items].forEach(
                    it => {
                        if (it.kind === 'file' && /^image\//.test(it.type)) {
                            const f = it.getAsFile();
                            if (f)
                                fs.push(f)
                        }
                    }
                );
            if (fs.length) {
                wyAddFiles(ed, fs);
                return
            }
            const s = cd.getData('text/plain');
            document.execCommand('insertText', false, s)
        }
    );
    ed.addEventListener(
        'dragover',
        e => {
            if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) {
                e.preventDefault();
                e.stopPropagation()
            }
        }
    );
    ed.addEventListener(
        'drop',
        e => {
            const fs = e.dataTransfer && [...e.dataTransfer.files].filter(f => /^image\//.test(f.type));
            if (fs && fs.length) {
                e.preventDefault();
                e.stopPropagation();
                const r = document.caretRangeFromPoint && document.caretRangeFromPoint(e.clientX, e.clientY);
                if (r) {
                    const s = getSelection();
                    s.removeAllRanges();
                    s.addRange(r)
                }
                wyAddFiles(ed, fs)
            }
        }
    );
    ed.addEventListener(
        'input',
        e => {
            if (e.target.classList && e.target.classList.contains('wt-n'))
                e.target.size = wySz(e.target.value)
        }
    );
    ed.addEventListener(
        'keydown',
        e => {
            if (e.key === 'Enter' && e.target.closest && (e.target.closest('.wt-n') || e.target.closest('.wf-t'))) {
                e.preventDefault();
                const blk = e.target.closest('.wf,.wt');
                const body = blk.classList.contains('wf') ? blk.querySelector(':scope>.wf-b') : blk.querySelector(':scope>.wt-p:not([hidden])');
                if (body)
                    wyCaret(body.firstElementChild || body, true)
            }
        }
    );
    return ed
}
function wyCaret(el, start) {
    const r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(!!start);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    (el.closest('[contenteditable=true]') || el).focus?.()
}
function wyBlockAt(ed) {
    const s = getSelection();
    let n = s.rangeCount ? s.getRangeAt(0).startContainer : null;
    if (!n || !ed.contains(n))
        return {
            box: ed,
            blk: null
        };
    while (n && n !== ed) {
        const p = n.parentNode;
        if (p === ed || (p.classList && (p.classList.contains('wf-b') || p.classList.contains('wt-p'))))
            return {
                box: p,
                blk: n
            };
        n = p
    }
    return {
        box: ed,
        blk: null
    }
}
function wyInsertBlock(ed, node) {
    const { box, blk } = wyBlockAt(ed);
    const empty = blk && blk.nodeType === 1 && /^(P|DIV)$/.test(blk.tagName) && !blk.textContent.trim() && !blk.querySelector('img');
    if (blk && empty)
        blk.replaceWith(node);
    else
        if (blk)
            blk.after(node);
        else
            box.appendChild(node);
    if (!node.nextSibling) {
        const p = document.createElement('p');
        p.innerHTML = '<br>';
        node.after(p)
    }
    const first = node.querySelector('.wf-t,.wt-n');
    if (first)
        first.focus();
    wySync(ed)
}
function wyApply(ed, op) {
    ed.focus();
    const sel = getSelection();
    if (!sel.rangeCount || !ed.contains(sel.anchorNode))
        wyCaret(ed, false);
    const cur = () => {
        const n = getSelection().anchorNode;
        return n && (n.nodeType === 1 ? n : n.parentElement)
    };
    if (op === 'b')
        document.execCommand('bold');
    else
        if (op === 'i')
            document.execCommand('italic');
        else
            if (op === 's')
                document.execCommand('strikeThrough');
            else
                if (op === 'q') {
                    const q = cur() && cur().closest('blockquote');
                    document.execCommand('formatBlock', false, q && ed.contains(q) ? 'p' : 'blockquote')
                } else
                    if (op === 'h') {
                        const q = cur() && cur().closest('h3');
                        document.execCommand('formatBlock', false, q && ed.contains(q) ? 'p' : 'h3')
                    } else
                        if (op === 'l')
                            document.execCommand('insertUnorderedList');
                        else
                            if (op === 'hr') {
                                const hr = document.createElement('hr');
                                wyInsertBlock(ed, hr);
                                const n = hr.nextElementSibling;
                                if (n)
                                    wyCaret(n, true)
                            } else
                                if (op === 'a') {
                                    const u = prompt('連結網址（https:// 開頭）', 'https://');
                                    if (u && /^https?:\/\/\S+$/.test(u.trim())) {
                                        if (getSelection().isCollapsed)
                                            document.execCommand('insertHTML', false, `<a href="${esc(u.trim())}">${esc(u.trim())}</a>`);
                                        else
                                            document.execCommand('createLink',
                                            false,
                                            u.trim())
                                    }
                                } else
                                    if (op === 'img') {
                                        const sv = getSelection().rangeCount ? getSelection().getRangeAt(0).cloneRange() : null;
                                        pickFiles(
                                            true,
                                            fs => {
                                                if (sv) {
                                                    const s = getSelection();
                                                    s.removeAllRanges();
                                                    s.addRange(sv)
                                                }
                                                wyAddFiles(ed, fs)
                                            }
                                        );
                                        return
                                    } else
                                        if (op === 'fold')
                                            wyInsertBlock(ed, wyFold('',
                                            ''));
                                        else
                                            if (op === 'tabs')
                                                wyInsertBlock(ed, wyTabs([['', ''], ['', '']]));
    wySync(ed)
}
document.addEventListener(
    'click',
    e => {
        const ed = e.target.closest && e.target.closest('.wy');
        if (!ed)
            return;
        const tri = e.target.closest('.wf-tri');
        if (tri) {
            tri.closest('.wf').classList.toggle('closed');
            return
        }
        const x = e.target.closest('.wy-x');
        if (x && x.closest('.wimg')) {
            x.closest('.wimg').remove();
            wySync(ed);
            return
        }
        if (x) {
            const blk = x.closest('.wf,.wt');
            const frag = document.createDocumentFragment();
            if (blk.classList.contains('wf')) {
                const ti = blk.querySelector('.wf-t');
                if (ti && ti.value.trim()) {
                    const p = document.createElement('p');
                    p.textContent = ti.value;
                    frag.appendChild(p)
                }
                frag.append(...blk.querySelector('.wf-b').childNodes)
            } else {
                blk.querySelectorAll(':scope>.wt-p').forEach(
                    (p, i) => {
                        const n = blk.querySelectorAll('.wt-n')[i];
                        if (n && n.value.trim()) {
                            const h = document.createElement('h3');
                            h.textContent = n.value;
                            frag.appendChild(h)
                        }
                        frag.append(...p.childNodes)
                    }
                )
            }
            blk.replaceWith(frag);
            wySync(ed);
            return
        }
        const wt = e.target.closest('.wt');
        if (!wt)
            return;
        const bar = wt.querySelector(':scope>.wt-bar'),
        tabs = [...bar.querySelectorAll('.wt-tab')],
        panes = [...wt.querySelectorAll(':scope>.wt-p')];
        const show = i => {
            tabs.forEach((t, j) => t.setAttribute('aria-selected', String(j === i)));
            panes.forEach((p, j) => p.hidden = j !== i)
        };
        if (e.target.closest('.wt-add')) {
            const t = document.createElement('span');
            t.className = 'wt-tab';
            t.innerHTML = wyTabIn('') + '<span class="wt-del" title="刪除這個分頁">✕</span>';
            bar.insertBefore(t, bar.querySelector('.wt-add'));
            const p = document.createElement('div');
            p.className = 'wt-p';
            p.innerHTML = WY_EMPTY;
            wt.appendChild(p);
            tabs.push(t);
            panes.push(p);
            show(tabs.length - 1);
            t.querySelector('.wt-n').focus();
            wySync(ed);
            return
        }
        const del = e.target.closest('.wt-del');
        if (del) {
            const i = tabs.indexOf(del.closest('.wt-tab'));
            if (tabs.length <= 1)
                return;
            const has = panes[i].textContent.trim();
            if (has && !confirm('刪除這個分頁和裡面的內容？'))
                return;
            tabs[i].remove();
            panes[i].remove();
            tabs.splice(i, 1);
            panes.splice(i, 1);
            show(Math.max(0, i - 1));
            wySync(ed);
            return
        }
        const tb = e.target.closest('.wt-tab');
        if (tb)
            show(tabs.indexOf(tb))
    }
);

function mdBars(root) {
    $$('textarea[data-md]', root).forEach(
        t => {
            if (t.previousElementSibling && t.previousElementSibling.classList.contains('mdbar'))
                return;
            const lb = t.closest('label');
            if (lb) {
                const d = document.createElement('div');
                d.className = lb.className;
                while (lb.firstChild)
                    d.appendChild(lb.firstChild);
                lb.replaceWith(d)
            }
            wyMount(t);
            const b = document.createElement('div');
            b.className = 'mdbar';
            b.setAttribute('role', 'toolbar');
            b.setAttribute('aria-label', '文字格式');
            b.innerHTML = MDOPS.map(
                ([k, h, l]) => `<button type="button" data-mdop="${k}" title="${l}" aria-label="${l}">${h}</button>`
            ).join('');
            t.before(b)
        }
    )
}
function mdApply(t, op) {
    const v = t.value,
    a = t.selectionStart,
    z = t.selectionEnd,
    sel = v.slice(a, z);
    let rep,
    ca,
    cz;
    const wrap = (m, ph) => {
        const x = sel || ph;
        rep = m + x + m;
        ca = a + m.length;
        cz = ca + x.length
    };
    if (op === 'b')
        wrap('**', '粗體文字');
    else
        if (op === 'i')
            wrap('*', '斜體文字');
        else
            if (op === 's')
                wrap('~~', '刪除的文字');
            else
                if (op === 'a') {
                    const x = sel || '連結文字';
                    rep = `[${x}](https://)`;
                    ca = a + x.length + 3;
                    cz = ca + 8
                } else
                    if (op === 'fold' || op === 'tabs') {
                        const nl = a && v[a - 1] !== '\n' ? '\n' : '';
                        const body = sel || '內容';
                        const head = op === 'fold' ? '[折疊] 標題' : '[分頁] 分頁一';
                        rep = op === 'fold' ? `${nl}${head}\n${body}\n[/折疊]\n` : `${nl}${head}\n${body}\n[分頁] 分頁二\n內容\n[/分頁]\n`;
                        ca = a + nl.length + head.indexOf(' ') + 1;
                        cz = a + nl.length + head.length
                    } else
                        if (op === 'hr') {
                            rep = (a && v[a - 1] !== '\n' ? '\n' : '') + '\n---\n\n';
                            ca = cz = a + rep.length
                        } else {
                            const pre = {
                                q: '> ',
                                h: '## ',
                                l: '- '
                            }[op];
                            const ls = v.lastIndexOf('\n', a - 1) + 1;
                            const block = v.slice(ls, z) || '';
                            const ph = {
                                q: '引言內容',
                                h: '小標題',
                                l: '清單項目'
                            }[op];
                            const lines = (block || ph).split('\n').map(x => x.startsWith(pre) ? x.slice(pre.length) : pre + x);
                            const all = block && block.split('\n').every(x => x.startsWith(pre));
                            rep = (block ? (all ? block.split('\n').map(x => x.slice(pre.length)) : lines) : [pre + ph]).join('\n');
                            t.setRangeText(rep, ls, z, 'select');
                            t.dispatchEvent(new Event('input', {
                                bubbles: true
                            }));
                            t.focus();
                            return
                        }
    t.setRangeText(rep, a, z, 'end');
    t.setSelectionRange(ca, cz);
    t.dispatchEvent(new Event('input', {
        bubbles: true
    }));
    t.focus()
}
document.addEventListener('mousedown', e => {
    if (e.target.closest('[data-mdop]'))
        e.preventDefault()
});
document.addEventListener(
    'click',
    e => {
        const b = e.target.closest('[data-mdop]');
        if (!b)
            return;
        e.preventDefault();
        const bar = b.closest('.mdbar'),
        t = bar && bar.nextElementSibling;
        const ed = t && t.nextElementSibling;
        if (ed && ed.classList.contains('wy'))
            wyApply(ed, b.dataset.mdop);
        else
            if (t && t.tagName === 'TEXTAREA')
                mdApply(t, b.dataset.mdop)
    }
);

/* ---------- batch images ---------- */
/* ---------- 新增圖片時，偵測有沒有新增過（只比對目前這個角色／劇本／作品） ---------- */
const imgOwner = (o, kind) => `${kind}「${o.name}」`;
function imgScope(except) {
    const own = [], col = S.col || [], cur = col.find(x => x.id === R.id);
    if (R.v === 'world' || R.v === 'paro') {
        const w = W(R.id);
        if (w) {
            own.push([w, imgOwner(w, '劇本')]);
            charsOf(w.id).forEach(c => own.push([c, imgOwner(c, '角色')]))
        }
    } else if (cur) {
        const wk = cur.of || cur.id;
        col.filter(x => x.id === wk || x.of === wk).forEach(x => own.push([x, imgOwner(x, x.of ? '角色' : '作品')]))
    } else {
        const c = C(R.id);
        if (c)
            own.push([c, imgOwner(c, '角色')])
    }
    const out = [], seenU = new Set();
    const walk = (v, who, d) => {
        if (typeof v === 'string') {
            if (v !== except && !seenU.has(v + '\n' + who) && (/^data:image\//.test(v) || /^drive:[A-Za-z0-9_-]+$/.test(v) || driveId(v) || /^https?:\/\/\S+\.(png|jpe?g|webp|gif)(\?\S*)?$/i.test(v))) {
                seenU.add(v + '\n' + who);
                out.push({ u: v, who })
            }
        } else if (v && typeof v === 'object' && d < 9)
            (Array.isArray(v) ? v : Object.values(v)).forEach(x => walk(x, who, d + 1))
    };
    own.forEach(([o, who]) => walk(o, who, 0));
    return out
}
const dHashCache = new Map();
/* 從圖片（data:／blob:／網址）算 8×8 指紋 */
const hashSrc = src => new Promise(res => {
    const im = new Image();
    let done = false;
    const end = v => { if (!done) { done = true; res(v) } };
    setTimeout(() => end(null), 15000);
    if (!/^(data|blob):/.test(src))
        im.crossOrigin = 'anonymous';
    im.onerror = () => end(null);
    im.onload = () => {
        try {
            const cv = document.createElement('canvas');
            cv.width = 9;
            cv.height = 8;
            const cx = cv.getContext('2d');
            cx.drawImage(im, 0, 0, 9, 8);
            const px = cx.getImageData(0, 0, 9, 8).data, g = (x, y) => px[(y * 9 + x) * 4] * .3 + px[(y * 9 + x) * 4 + 1] * .59 + px[(y * 9 + x) * 4 + 2] * .11;
            let bits = '';
            for (let y = 0; y < 8; y++)
                for (let x = 0; x < 8; x++)
                    bits += g(x, y) > g(x + 1, y) ? '1' : '0';
            end({ bits, r: im.naturalWidth / (im.naturalHeight || 1) })
        } catch (e) {
            end(null)
        }
    };
    im.src = src
});
/* 雲端硬碟的圖（drive:ID）用登入後的 fullBlob 讀原圖；算過的指紋記在這台裝置上，下次不用再讀 */
const fpKey = id => 'oc-fp:' + id;
const dHash = u => {
    if (!dHashCache.has(u))
        dHashCache.set(u, (async () => {
            if (/^data:image\//.test(u))
                return hashSrc(u);
            const id = /^drive:/.test(u) ? u.slice(6) : (typeof driveId === 'function' ? driveId(u) : '');
            if (id) {
                try {
                    const m = /^([01]{64})\|([\d.]+)$/.exec(localStorage.getItem(fpKey(id)) || '');
                    if (m)
                        return { bits: m[1], r: +m[2] }
                } catch (e) { }
                if (typeof fullBlob !== 'function')
                    return null;
                let url = '';
                try {
                    const blob = await Promise.race([fullBlob(id), new Promise((_, rej) => setTimeout(rej, 20000))]);
                    url = URL.createObjectURL(blob);
                    const h = await hashSrc(url);
                    if (h)
                        try { localStorage.setItem(fpKey(id), h.bits + '|' + h.r) } catch (e) { }
                    return h
                } catch (e) {
                    return null
                } finally {
                    if (url)
                        URL.revokeObjectURL(url)
                }
            }
            return /^https?:/.test(u) ? hashSrc(u) : null
        })());
    return dHashCache.get(u)
};
/* 回傳「已經在哪裡新增過」；沒有就回傳空字串。先比完全一樣，再比長得很像（縮圖／重新存檔過的同一張） */
async function findDup(u, pool) {
    const hit = pool.find(e => e.u === u);
    if (hit)
        return hit.who;
    const h = await dHash(u);
    if (!h)
        return '';
    for (const e of pool.slice(0, 200)) {
        const k = await dHash(e.u);
        if (!k || Math.abs(k.r - h.r) / h.r > .03)
            continue;
        let n = 0;
        for (let i = 0; i < 64; i++)
            if (k.bits[i] !== h.bits[i] && ++n > 3)
                break;
        if (n <= 3)
            return e.who
    }
    return ''
}
/* 已經新增過的圖：先問，再決定要不要加（只用在「選完圖就直接加入」的地方） */
function askDups(dups, total) {
    return new Promise(res => {
        let sel = null;
        const el = modal({
            title: '有圖片已經新增過了',
            ok: dups.length >= total ? '還是全部加入' : '略過重複的，加入其他的',
            body: `<p>這 ${total} 張裡有 ${dups.length} 張看起來已經新增過：</p><ul class="steps">${dups.slice(0, 8).map(d => `<li>${esc(d.name)}（在${esc(d.where)}）</li>`).join('')}${dups.length > 8 ? `<li>…還有 ${dups.length - 8} 張</li>` : ''}</ul>${dups.length >= total ? '' : '<button type="button" class="btn sm" data-all style="justify-self:start">連重複的也一起加入</button>'}`,
            onOk: () => { sel = sel || (dups.length >= total ? 'all' : 'skip') }
        });
        el.addEventListener('click', e => {
            if (e.target.closest('[data-all]')) {
                sel = 'all';
                el.querySelector('form').requestSubmit()
            }
        });
        const t = setInterval(() => {
            if (!el.isConnected) {
                clearInterval(t);
                res(sel)
            }
        }, 80)
    })
}
async function readMany(fs, max, cb, ask, skipCheck) {
    const imgs = fs.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
    let bad = fs.length - imgs.length,
    ok = 0;
    const pool = imgScope(), dups = [], got = [];
    for (let i = 0; i < imgs.length; i++) {
        toast(`處理圖片 ${i + 1} / ${imgs.length}…`);
        try {
            const u = await readImg(imgs[i], max);
            let where = '';
            if (!skipCheck)
                try { where = await findDup(u, pool) } catch (e) { }
            if (where)
                dups.push({ name: imgs[i].name, where });
            pool.push({ u, who: '這批的另一張' });
            got.push([u, imgs[i], where])
        } catch (e) {
            bad++
        }
    }
    let use = got;
    if (ask && dups.length) {
        const a = await askDups(dups, got.length);
        if (!a) {
            toast('已取消，沒有加入');
            return { ok: 0, bad, dups, cancelled: true }
        }
        if (a === 'skip')
            use = got.filter(g => !g[2])
    }
    use.forEach(g => {
        cb(g[0], g[1], g[2]);
        ok++
    });
    return {
        ok,
        bad,
        dups,
        skipped: got.length - use.length
    }
}
async function addRefs(cid, fs) {
    const c = C(cid);
    if (!c)
        return;
    const r = await readMany(fs, 2400, u => c.refs.push({
        id: uid(),
        img: u,
        caption: '',
        artist: '',
        link: ''
    }), true);
    if (r.cancelled)
        return;
    save();
    render();
    toast(r.bad ? `已加入 ${r.ok} 張，${r.bad} 個檔案無法讀取` : `已加入 ${r.ok} 張設定圖`)
}
async function galBatch(cid, tid, fs) {
    const t = tabOf(cid, tid);
    if (!t)
        return;
    const imgs = [],
    srcs = [],
    dupAt = [];
    const r = await readMany(fs, 2400, (u, f, d) => {
        imgs.push(u);
        srcs.push(f);
        dupAt.push(d)
    }, false, true);
    if (!imgs.length) {
        toast('沒有可以讀取的圖片');
        return
    }
    if (r.bad)
        toast(`${r.bad} 個檔案無法讀取，已略過`);
    const dates = await Promise.all(srcs.map(f => window.photoDate ? photoDate(f).catch(() => '') : ''));
    const known = [
        ...new Set(
            S.chars.flatMap(c => c.tabs.flatMap(x => x.type === 'gallery' ? x.items.map(g => g.artist) : [])).concat(S.chars.flatMap(c => c.refs.map(x => x.artist))).filter(Boolean)
        )
    ];
    const el = modal(
        {
            title: `新增 ${imgs.length} 張圖片`,
            ok: `加入 ${imgs.length} 張`, wide: true, body: `<datalist id="oc-artists">${known.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
 <div class="ball b6${inCol(t) ? ' ballc' : ''}"><span class="note" style="margin:0">一次填給全部</span><input data-all="artist" list="oc-artists" placeholder="繪師" aria-label="全部的繪師">${typeof dtField === 'function' ? dtField('', '', '日期', 'data-all="date" aria-label="全部的日期"') : '<input data-all="date" placeholder="日期" aria-label="全部的日期">'}${inCol(t) ? '<input data-all="link" placeholder="繪師連結 https://" aria-label="全部的繪師連結">' : ''}<select class="rsel" data-all-rate aria-label="全部的內容分級">${rOpts('')}</select>${window.scnBox && !inCol(t) ? scnBox('allscn', '') : ''}<button type="button" class="btn sm" data-apply>套用到全部</button></div>
 <details class="wsel" data-all-with><summary>這批圖全部都有的角色<span></span></summary>${charPick([], cid)}</details>
 <p class="note dupst" role="status" style="margin:0">⏳ 正在比對有沒有新增過…</p><p class="note" style="margin:0">每張都可以分開填繪師、劇本和 ft. 角色；不要的圖按右邊的 ✕ 移除。</p>${dates.some(Boolean) ? '<p class="note" style="margin:0">已帶入照片的拍攝日期（讀不到的留空），可以直接改。</p>' : ''}
 <div class="blist">${imgs.map(
                (u, i) => `<div class="bitem" data-i="${i}"><img src="${u}" alt="第 ${i + 1} 張"><div class="bf"><div class="g2"><input name="artist_${i}" list="oc-artists" placeholder="繪師" aria-label="第 ${i + 1} 張的繪師">${typeof dtField === 'function' ? dtField('date_' + i, dates[i] || '', '日期，例如 2026-05', `aria-label="第 ${i + 1} 張的日期"`) : `<input name="date_${i}" value="${esc(dates[i] || '')}" placeholder="日期，例如 2026-05" aria-label="第 ${i + 1} 張的日期">`}</div><input name="link_${i}" placeholder="繪師連結 https://（選填）" aria-label="第 ${i + 1} 張的繪師連結"><input name="note_${i}" placeholder="備註（選填）" aria-label="第 ${i + 1} 張的備註">${window.scnBox && !inCol(t) ? scnBox('scn_' + i, '') : ''}<select class="rsel" name="rate_${i}" aria-label="第 ${i + 1} 張的內容分級">${rOpts('')}</select><details class="wsel"><summary>ft. 角色<span></span></summary>${charPick([], cid)}</details></div><button type="button" class="ib sm" data-brm aria-label="移除第 ${i + 1} 張" title="不要這張">${ic('x')}</button></div>`
            ).join('')}</div>`, onOk: f => {
                const v = vals(f),
                items = [];
                let bad = false;
                $$('.bitem', f).forEach(
                    b => {
                        const i = b.dataset.i,
                        raw = (v['link_' + i] || '').trim(),
                        link = safeUrl(raw);
                        if (raw && !link)
                            bad = true;
                        items.push(
                            {
                                id: uid(),
                                img: imgs[i],
                                artist: (v['artist_' + i] || '').trim(),
                                date: (v['date_' + i] || '').trim(),
                                link,
                                note: (v['note_' + i] || '').trim(),
                                scn: v['scn_' + i] || '',
                                with: pickedSave(b),
                                rate: RATES[v['rate_' + i]] ? v['rate_' + i] : ''
                            }
                        )
                    }
                );
                if (bad) {
                    toast('連結需以 http:// 或 https:// 開頭');
                    return false
                }
                if (!items.length)
                    return;
                items.forEach(x => {
                    x.scn = window.scnResolve && !inCol(t) ? scnResolve(x.scn) : ''
                });
                t.items.unshift(...items);
                save();
                render();
                toast(`已加入 ${items.length} 張圖片`)
            }
        }
    );
    /* 一打開視窗就開始比對，進度和結果都顯示在最上面（按「加入」之前就看得到） */
    (async () => {
        const st = el.querySelector('.dupst'), pool = imgScope(), n = imgs.length;
        let found = 0;
        for (let i = 0; i < n; i++) {
            if (!el.isConnected)
                return;
            if (st)
                st.textContent = `⏳ 正在比對有沒有新增過… ${i + 1} / ${n}`;
            let where = '';
            try { where = await findDup(imgs[i], pool) } catch (e) { }
            pool.push({ u: imgs[i], who: '這批的另一張' });
            if (where) {
                found++;
                dupAt[i] = where;
                const b = el.querySelector(`.bitem[data-i="${i}"] .bf`);
                if (b)
                    b.insertAdjacentHTML('afterbegin', `<p class="note" style="margin:0;color:#b3261e">⚠ 已經在${esc(where)}新增過了，不要的話按右邊的 ✕ 移除</p>`)
            }
        }
        if (!st || !el.isConnected)
            return;
        let bad = 0;
        for (const e of pool.slice(0, 200))
            if (e.who !== '這批的另一張' && !(await dHash(e.u)))
                bad++;
        const tail = bad ? `（有 ${bad} 張舊圖讀不到，那幾張沒辦法比對）` : '';
        if (found) {
            st.style.color = '#b3261e';
            st.innerHTML = `⚠ 有 ${found} 張已經新增過了（紅字標出），按「加入」會連它們一起加入。<button type="button" class="btn sm" data-rmdup style="margin-left:8px">移除這些重複的</button>${esc(tail)}`
        } else
            st.textContent = '✓ 比對完成，沒有發現重複' + tail
    })();
    /* 「這批圖全部都有的角色」勾選／取消時，馬上同步到每一張圖，不用再按套用 */
    el.addEventListener('click', e => {
        const chip = e.target.closest('[data-all-with] .cpick .chip');
        if (!chip)
            return;
        /* 等通用的勾選處理先切換完狀態 */
        setTimeout(() => {
            const id = chip.dataset.cid, on = chip.getAttribute('aria-pressed') === 'true';
            $$('.bitem', el).forEach(b => {
                const p = b.querySelector('.pick'), c = p && p.querySelector(`.chip[data-cid="${id}"]`);
                if (c)
                    c.setAttribute('aria-pressed', String(on));
                else if (on && p)
                    SEARCH.pickAdd(p, id);
                const d = b.querySelector('details.wsel'), n = pickedIds(b).length;
                if (d)
                    d.querySelector('summary span').textContent = n ? ' ' + n + ' 位' : ''
            })
        })
    });
    const upd = () => {
        const n = $$('.bitem', el).length;
        el.querySelector('h2').textContent = `新增 ${n} 張圖片`;
        el.querySelector('[type=submit]').textContent = `加入 ${n} 張`
    };
    el.addEventListener(
        'click',
        e => {
            if (e.target.closest('[data-rmdup]')) {
                $$('.bitem', el).forEach(b => dupAt[b.dataset.i] && b.remove());
                const st = el.querySelector('.dupst');
                if (st) {
                    st.style.color = '';
                    st.textContent = '✓ 已移除重複的圖片'
                }
                upd();
                return
            }
            const rm = e.target.closest('[data-brm]');
            if (rm) {
                rm.closest('.bitem').remove();
                upd();
                return
            }
            if (e.target.closest('[data-apply]')) {
                let any = false;
                const ar = el.querySelector('[data-all-rate]');
                if (ar && ar.value) {
                    any = true;
                    $$('select[name^="rate_"]', el).forEach(x => x.value = ar.value)
                }
                ['artist', 'date', 'link'].forEach(
                    k => {
                        const val = (el.querySelector(`[data-all=${k}]`) || { value: '' }).value.trim();
                        if (val) {
                            any = true;
                            $$(`input[name^="${k}_"]`,
                            el).forEach(x => x.value = val)
                        }
                    }
                );
                const as = el.querySelector('[name="allscn"]');
                if (as && as.value) {
                    any = true;
                    const lab = as.closest('[data-scnq]').querySelector('.sq').value;
                    $$('.bitem [data-scnq]', el).forEach(b => scnSet(b, as.value, lab))
                }
                const aw = el.querySelector('[data-all-with]'),
                ids = aw ? pickedIds(aw) : [];
                if (ids.length) {
                    any = true;
                    $$('.bitem',
                    el).forEach(
                        b => {
                            const p = b.querySelector('.pick');
                            ids.forEach(id => {
                                if (String(id).startsWith('npc:')) {
                                    SEARCH.pickAddNpc(p, String(id).slice(4));
                                    return
                                }
                                const chip = p.querySelector(`.chip[data-cid="${id}"]`);
                                if (chip)
                                    chip.setAttribute('aria-pressed', 'true');
                                else
                                    SEARCH.pickAdd(p, id)
                            });
                            const d = b.querySelector('details.wsel'),
                            n = pickedIds(b).length;
                            if (d)
                                d.querySelector('summary span').textContent = n ? ' ' + n + ' 位' : ''
                        }
                    )
                }
                toast(any ? '已套用，還是可以每張再改' : inCol(t) ? '先在上面填繪師、日期或勾角色' : '先在上面填繪師、日期、劇本或勾角色')
            }
        }
    )
}
let dzT;
document.addEventListener(
    'dragover',
    e => {
        if (!EDIT || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files'))
            return;
        const z = e.target.closest && e.target.closest('[data-drop]');
        if (!z)
            return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        $$('.dz.dropping').forEach(x => x !== z && x.classList.remove('dropping'));
        z.classList.add('dropping');
        clearTimeout(dzT);
        dzT = setTimeout(() => z.classList.remove('dropping'), 150)
    }
);
document.addEventListener(
    'drop',
    e => {
        const z = e.target.closest && e.target.closest('[data-drop]');
        if (!EDIT || !z || !e.dataTransfer || !e.dataTransfer.files.length)
            return;
        e.preventDefault();
        z.classList.remove('dropping');
        const fs = [...e.dataTransfer.files];
        if (z.dataset.drop === 'gal')
            galBatch(z.dataset.p, z.dataset.t, fs);
        else
            if (z.dataset.drop === 'ref')
                addRefs(z.dataset.p, fs)
    }
);

/* ---------- category manager ---------- */
function tabMgr(cid) {
    const c = C(cid);
    const body = () => {
        const addable = Object.entries(TYPES).filter(([k, v]) => !v.unique || !c.tabs.some(t => t.type === k));
        return `<p class="note" style="margin:0">拖曳左側把手調整順序，名稱可以直接修改。電腦上也可以直接拖曳頁面上的分頁。</p>
  <div class="tlist" data-sort="Tab" data-p="${cid}">${c.tabs.map(
            t => `<div class="titem" data-sid="${t.id}">${grip()}<input value="${esc(t.name)}" data-tabname="${t.id}" aria-label="分類名稱"><span class="ttype">${esc(TYPES[t.type].label)}</span><button type="button" class="ib sm" data-tdel="${t.id}" aria-label="刪除分類">${ic('trash')}</button></div>`
        ).join('') || '<p class="note">目前沒有分類。</p>'}</div>
  <div class="fl"><span>新增分類</span><div class="row" style="flex-wrap:nowrap"><select data-ntype style="width:auto">${addable.map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select><input data-nname placeholder="名稱（可留空）"><button type="button" class="btn pri" data-tadd>新增</button></div><small>文章、圖庫、自由文字可以新增很多個；介紹、時間線、關係、Paro 各只能有一個。</small></div>
  <div class="fl"><span>其他角色</span><div><button type="button" class="btn sm" data-tall>把這個排列套用到所有角色</button></div><small>其他角色會改成同樣的分類與順序，原本的內容都會保留；之後新增的角色也會使用這個排列。</small></div>`
    };
    const el = modal({
        title: `管理「${c.name}」的分類`, body: body()
    });
    const mb = el.querySelector('.mb');
    const refresh = () => {
        mb.innerHTML = body()
    };
    el.refresh = refresh;
    el.addEventListener(
        'input',
        e => {
            const id = e.target.dataset.tabname;
            if (!id)
                return;
            const t = c.tabs.find(x => x.id === id);
            if (t) {
                t.name = e.target.value;
                save();
                $$(`[data-lbl="tab:${cid}:${id}"]`,
                app).forEach(x => x.textContent = t.name)
            }
        }
    );
    el.addEventListener(
        'click',
        e => {
            const d = e.target.closest('[data-tdel]');
            if (d) {
                const t = c.tabs.find(x => x.id === d.dataset.tdel);
                if (!t)
                    return;
                const keep = ['intro', 'timeline', 'rel', 'paro'].includes(t.type);
                const has = t.items.length || t.body.trim();
                const run = () => {
                    c.tabs = c.tabs.filter(x => x !== t);
                    save();
                    refresh();
                    render()
                };
                if (!keep && !has)
                    return run();
                confirmBox(
                    `刪除「${t.name}」分類？`,
                    keep ? '裡面的資料會保留，之後重新加回這個分類就會再出現。' : `裡面的 ${t.items.length ? t.items.length + ' 個項目' : '內容'}會一起刪除，無法復原。`,
                    run
                );
                return
            }
            if (e.target.closest('[data-tadd]')) {
                const type = $('[data-ntype]',
                el).value,
                name = $('[data-nname]',
                el).value.trim();
                if (!TYPES[type])
                    return;
                const t = newTab(type,
                name);
                c.tabs.push(t);
                save();
                refresh();
                go(`c-${cid}-${t.id}`);
                return
            }
            if (e.target.closest('[data-tall]'))
                confirmBox('套用到所有角色？', '所有角色的分類會改成和這裡一樣的名稱與順序。原有內容不會刪除，多出來的分類會排在最後。', () => {
                    applyTabsAll(cid)
                }, '套用')
        }
    );
}
function applyTabsAll(cid) {
    const c = C(cid);
    S.defaultTabs = c.tabs.map(t => ({
        type: t.type,
        name: t.name
    }));
    S.chars.forEach(
        o => {
            if (o === c)
                return;
            const used = new Set(),
            nt = [];
            c.tabs.forEach(
                t => {
                    const m = o.tabs.find(x => !used.has(x) && x.type === t.type && x.name === t.name) || o.tabs.find(x => !used.has(x) && x.type === t.type && !c.tabs.some(y => y.type === x.type && y.name === x.name)) || (TYPES[t.type].unique ? o.tabs.find(x => !used.has(x) && x.type === t.type) : null);
                    if (m) {
                        used.add(m);
                        m.name = t.name;
                        nt.push(m)
                    } else
                        nt.push(newTab(t.type, t.name))
                }
            );
            o.tabs.forEach(x => {
                if (!used.has(x))
                    nt.push(x)
            });
            o.tabs = nt
        }
    );
    save();
    render();
    toast('已套用到所有角色')
}

function download(name, text, mime) {
    try {
        const b = new Blob([text], {
            type: mime + ';charset=utf-8'
        }),
        u = URL.createObjectURL(b),
        a = document.createElement('a');
        a.href = u;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 5000)
    } catch (e) {}
}
function exportBox(name, text, mime, label) {
    const mb = (new Blob([text]).size / 1048576).toFixed(1);
    const el = modal(
        {
            title: '匯出' + label,
            body: `<p>檔名 <b>${esc(name)}</b>，大小約 ${mb} MB。</p><p class="note" style="margin:0">如果按下載沒有反應，請改按「複製內容」，貼進文字編輯器後存成 ${esc(name)}。</p><div class="row"><button type="button" class="btn pri" data-dl>下載檔案</button><button type="button" class="btn" data-cp>複製內容</button></div>`
        }
    );
    el.querySelector('[data-dl]').addEventListener('click', () => download(name, text, mime));
    el.querySelector('[data-cp]').addEventListener(
        'click',
        async() => {
            try {
                await navigator.clipboard.writeText(text);
                toast('已複製')
            } catch (e) {
                toast('無法複製，請改用下載')
            }
        }
    )
}
function applyTpl(cid, tid) {
    const c = C(cid),
    t = tplOf(tid);
    if (!c || !t)
        return;
    const key = f => String(f.label || '').trim();
    const old = new Map();
    c.fields.forEach(f => {
        if (!old.has(key(f)))
            old.set(key(f), f)
    });
    const used = new Set();
    const next = t.fields.map(f => {
        const o = old.get(key(f));
        if (o)
            used.add(o);
        return Object.assign({}, o || {}, {
            id: o ? o.id : uid(),
            label: f.label,
            value: o ? (o.value || '') : '',
            long: !!f.long
        })
    });
    const keep = c.fields.filter(f => !used.has(f) && String(f.value || '').trim());
    const run = () => {
        c.fields = next.concat(keep);
        save();
        render();
        toast(keep.length ? `已換成「${t.name}」，${keep.length} 個有內容但模板沒有的欄位放在最後面` : `已換成「${t.name}」`)
    };
    confirmBox(
        `換成「${t.name}」模板？`,
        `欄位會換成這個模板的欄位與順序，名稱相同的欄位會保留內容。${keep.length ? `有 ${keep.length} 個欄位已經填了內容、但新模板沒有，會保留在最後面。` : ''}沒內容又不在新模板裡的欄位會移除。`,
        run,
        '換成這個模板'
    )
}

/* ---------- inline edit ---------- */
function setEdit(key, val) {
    const p = key.split(':');
    if (p[0] === 'site')
        S.site[p[1]] = val;
    else
        if (p[0] === 'label')
            S.labels[p[1]] = val;
        else
            if (p[0] === 'tab') {
                const t = tabOf(p[1], p[2]);
                if (t)
                    t.name = val
            } else
                if (p[0] === 'world') {
                    const w = W(p[1]);
                    if (w && (p[2] === 'name' || p[2] === 'tagline'))
                        w[p[2]] = val
                } else
                    if (p[0] === 'char') {
                        const c = C(p[1]);
                        if (c && (p[2] === 'name' || p[2] === 'subtitle'))
                            c[p[2]] = val
                    } else
                        if (p[0] === 'paro') {
                            const w = W(p[1]),
                            x = w && w.paros.find(y => y.id === p[2]);
                            if (x && (p[3] === 'name' || p[3] === 'desc'))
                                x[p[3]] = val
                        }
    if (key === 'site:title')
        applyLook();
    $$('[data-lbl]', app).forEach(x => {
        if (x.dataset.lbl === key && x !== document.activeElement)
            x.textContent = val
    });
    save()
}
app.addEventListener(
    'keydown',
    e => {
        if (e.target.dataset && e.target.dataset.edit !== undefined && e.key === 'Enter') {
            e.preventDefault();
            e.target.blur()
        }
    }
);
app.addEventListener(
    'focusout',
    e => {
        const t = e.target;
        if (t.dataset && t.dataset.edit !== undefined) {
            const v = t.textContent.replace(/\s+/g, ' ').trim();
            if (v !== t.textContent)
                t.textContent = v;
            setEdit(t.dataset.edit, v)
        }
    }
);

/* ---------- drag sorting ---------- */
const LIST = {
    Card: d => CARD.items(d.p),
    World: () => S.worlds,
    Char: () => S.chars,
    Sec: d => W(d.p).sections,
    Ev: d => W(d.p).events,
    Paro: d => W(d.p).paros,
    Ref: d => C(d.p).refs,
    Gal: d => tabOf(d.p, d.t).items,
    Art: d => tabOf(d.p, d.t).items,
    Rel: d => C(d.p).relations,
    Pv: d => C(d.p).paros,
    Fld: d => C(d.p).fields,
    Tab: d => C(d.p).tabs,
    Tf: d => tplOf(d.p).fields,
    Tpl: () => S.templates
};
const NAMES = {
    Sec: '這個設定段落',
    Ev: '這個事件',
    Paro: '這個分支',
    Ref: '這張設定圖',
    Gal: '這張圖片',
    Art: '這篇文章',
    Rel: '這段關係',
    Pv: '這個 Paro 版本',
    Fld: '這個欄位',
    Tf: '這個欄位'
};
function reorder(a, ids) {
    const set = new Set(ids),
    pos = [];
    a.forEach((x, i) => {
        if (set.has(x.id))
            pos.push(i)
    });
    const by = {};
    a.forEach(x => by[x.id] = x);
    ids.forEach((id, k) => {
        if (pos[k] !== undefined && by[id])
            a[pos[k]] = by[id]
    })
}
let SD = null, noClick = false;
document.addEventListener(
    'pointerdown',
    e => {
        if (e.button > 0 || !(EDIT || e.target.closest('[data-sort=Tf]')))
            return;
        const box = e.target.closest('[data-sort]');
        if (!box)
            return;
        const g = e.target.closest('.grip');
        if (!g && (box.dataset.whole === undefined || e.pointerType === 'touch'))
            return;
        let it = e.target.closest('[data-sid]');
        while (it && it.parentElement !== box)
            it = it.parentElement && it.parentElement.closest('[data-sid]');
        if (!it)
            return;
        if (g)
            e.preventDefault();
        SD = {
            box,
            it,
            x: e.clientX,
            y: e.clientY,
            on: false,
            pid: e.pointerId
        }
    }
);
document.addEventListener(
    'pointermove',
    e => {
        if (!SD || e.pointerId !== SD.pid)
            return;
        if (!SD.on) {
            if (Math.hypot(e.clientX - SD.x, e.clientY - SD.y) < 6)
                return;
            SD.on = true;
            SD.it.classList.add('dragging');
            document.body.classList.add('sorting')
        }
        e.preventDefault();
        const items = [...SD.box.children].filter(x => x.dataset.sid);
        let best = null,
        bd = 1e9;
        items.forEach(
            x => {
                const r = x.getBoundingClientRect(),
                d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
                if (d < bd) {
                    bd = d;
                    best = x
                }
            }
        );
        if (best && best !== SD.it) {
            const r = best.getBoundingClientRect();
            if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
                const ia = items.indexOf(SD.it),
                ib = items.indexOf(best);
                if (ia < ib)
                    items.slice(ia + 1, ib + 1).forEach(x => SD.box.insertBefore(x, SD.it));
                else
                    items.slice(ib, ia).reverse().forEach(x => SD.box.insertBefore(x, SD.it.nextSibling))
            }
        }
    },
    {
        passive: false
    }
);
function endSort(cancel) {
    const s = SD;
    SD = null;
    if (!s || !s.on)
        return;
    noClick = true;
    setTimeout(() => noClick = false, 80);
    s.it.classList.remove('dragging');
    document.body.classList.remove('sorting');
    if (!cancel) {
        const d = s.box.dataset,
        a = LIST[d.sort] && LIST[d.sort](d);
        if (a) {
            reorder(a, [...s.box.children].map(x => x.dataset.sid).filter(Boolean));
            save()
        }
    }
    render()
}
document.addEventListener('pointerup', () => endSort(false));
document.addEventListener('touchmove', e => {
    if (SD && e.cancelable)
        e.preventDefault()
}, {
    passive: false
});
document.head.insertAdjacentHTML('beforeend', '<style>.grip,.grip *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.grip svg{pointer-events:none}</style>');
document.addEventListener('pointercancel', () => endSort(true));
document.addEventListener(
    'dragstart',
    e => {
        if (EDIT && e.target.closest && e.target.closest('[data-sort]'))
            e.preventDefault()
    }
);

/* ---------- actions ---------- */
function genericDel(kind, d) {
    const a = LIST[kind](d),
    x = a.find(y => y.id === d.id);
    if (!x)
        return;
    const run = () => {
        const i = a.indexOf(x);
        if (i < 0)
            return;
        if (kind === 'Paro') {
            a.forEach(y => {
                if (y.parent === x.id)
                    y.parent = x.parent || ''
            });
            S.chars.forEach(
                c => {
                    if (c.paroUnder === x.id)
                        c.paroUnder = '';
                    c.paros.forEach(v => {
                        if (v.paroUnder === x.id)
                            v.paroUnder = ''
                    })
                }
            );
            S.chars.forEach(c => c.paros = c.paros.filter(v => v.paroId !== x.id))
        }
        a.splice(i, 1);
        save();
        if (kind === 'Paro' && R.v === 'paro' && R.pid === x.id)
            return go('w-' + d.p + '-paro');
        if (kind === 'Art' && R.item === x.id)
            return go(`c-${d.p}-${d.t}`);
        render()
    };
    if ((kind === 'Fld' && !String(x.value).trim()) || kind === 'Tf')
        return run();
    confirmBox(`刪除${NAMES[kind]}？`, kind === 'Paro' ? '它的子分支會接到上一層，角色在這個分支的版本會一併刪除。' : '刪除後無法復原。', run)
}
function removeChars(ids) {
    S.chars = S.chars.filter(c => !ids.has(c.id));
    S.chars.forEach(
        c => {
            if (ids.has(c.paroOf)) {
                c.paroOf = '';
                c.paroUnder = ''
            }
            c.paros.forEach(v => {
                if (ids.has(v.paroOf)) {
                    v.paroOf = '';
                    v.paroUnder = ''
                }
            })
        }
    );
    S.chars.forEach(
        c => c.tabs.forEach(
            t => {
                if (t.type === 'gallery' || t.type === 'articles')
                    t.items.forEach(g => {
                        g.with = (g.with || []).filter(x => !ids.has(x))
                    })
            }
        )
    );
    S.chars.forEach(c => c.relations = c.relations.filter(r => !ids.has(r.to)));
    S.worlds.forEach(w => w.events.forEach(e => e.chars = e.chars.filter(x => !ids.has(x))))
}
const A = {
    toggleEdit() {
        /* 切換編輯模式時，畫面停在原本的位置：記住目前看到的第一個項目，重畫後把它放回同樣的高度 */
        const y0 = window.scrollY,
        hd = document.querySelector('header.top')?.getBoundingClientRect().bottom || 0,
        pick = [...app.querySelectorAll('[data-sid]')].find(el => el.getBoundingClientRect().bottom > hd + 4),
        sid = pick?.dataset.sid,
        top0 = pick ? pick.getBoundingClientRect().top : 0;
        EDIT = !EDIT;
        try {
            localStorage.setItem('oc-edit', EDIT ? '1' : '0')
        } catch (e) {}
        render();
        const back = () => {
            const el = sid ? [...app.querySelectorAll('[data-sid]')].find(x => x.dataset.sid === sid) : null,
            top = el ? window.scrollY + (el.getBoundingClientRect().top - top0) : y0;
            window.scrollTo({
                top: Math.max(0, top),
                left: 0,
                behavior: 'instant'
            })
        };
        back();
        requestAnimationFrame(back)
    },
    addWorld() {
        worldForm()
    },
    editWorld(d) {
        worldForm(W(d.id))
    },
    delWorld(d) {
        const w = W(d.id);
        confirmBox(
            `刪除「${w.name}」？`,
            '劇本的設定、時間線和這團的關係線會刪除，角色會保留。',
            () => {
                S.chars.forEach(
                    c => {
                        c.relations = c.relations.filter(r => r.scn !== w.id);
                        c.tabs.forEach(t => t.items.forEach(x => {
                            if (x.scn === w.id)
                                x.scn = ''
                        }))
                    }
                );
                S.worlds = S.worlds.filter(x => x !== w);
                save();
                go('scenarios')
            }
        )
    }, addChar(d) {
        charForm(null, d.w)
    }, editChar(d) {
        charForm(C(d.id))
    }, delChar(d) {
        const c = C(d.id);
        confirmBox(
            `刪除「${c.name}」？`,
            '角色的介紹、圖片、文章和關係都會刪除，無法復原。',
            () => {
                const wid = c.worldId;
                removeChars(new Set([c.id]));
                save();
                go(W(wid) ? 'w-' + wid : '')
            }
        )
    }, addSec(d) {
        secForm(d.w)
    }, edSec(d) {
        secForm(d.p,
        d.id)
    }, addEv(d) {
        evForm(d.p,
        null,
        d.c)
    }, edEv(d) {
        evForm(d.p,
        d.id)
    }, evF(d) {
        evF = d.id;
        render()
    }, addParo(d) {
        paroForm(d.p,
        null,
        d.parent)
    }, edParo(d) {
        paroForm(d.p,
        d.id)
    }, addPv(d) {
        pvForm({
            cid: d.id
        })
    }, edPv(d) {
        pvForm({
            cid: d.p,
            vid: d.id
        })
    }, addPvP(d) {
        pvForm({
            wid: d.p,
            pid: d.id
        })
    }, gateOk(d, b) {
        const box = b.closest('[data-gid]');
        if (!box)
            return;
        const id = box.dataset.gid,
        r = box.dataset.gr,
        all = !!b.closest('.gate').querySelector('input')?.checked;
        RK.add(id);
        if (all) {
            try {
                const q = new Set((sessionStorage.getItem('oc-ok') || '').split(',').filter(Boolean));
                q.add(r);
                sessionStorage.setItem('oc-ok', [...q].join(','))
            } catch (e) {}
        }
        $$('.nsf',
        app).forEach(
            el => {
                if (el.dataset.gid === id || (all && el.dataset.gr === r)) {
                    el.classList.remove('nsf');
                    const g = el.querySelector(':scope>.gate');
                    if (g)
                        g.remove();
                    const g2 = el.querySelector('.gate');
                    if (g2 && el.classList.contains('rw'))
                        g2.remove()
                }
            }
        )
    }, addGal(d) {
        galForm(d.p,
        d.t)
    }, edGal(d) {
        galForm(d.p,
        d.t,
        d.id)
    }, addArt(d) {
        artForm(d.p,
        d.t)
    }, edArt(d) {
        artForm(d.p,
        d.t,
        d.id)
    }, addRel(d) {
        relForm(d.id)
    }, edRel(d) {
        relForm(d.p,
        d.id)
    }, tabMgr(d) {
        tabMgr(d.id)
    }, addRef(d) {
        pickFiles(true,
        fs => addRefs(d.id, fs))
    }, batchGal(d) {
        pickFiles(true,
        fs => galBatch(d.p, d.t, fs))
    }, addFld(d) {
        C(d.id).fields.push({
            id: uid(),
            label: '新欄位',
            value: '',
            long: false
        });
        save();
        render();
        const ks = $$('.erow .k');
        const k = ks[ks.length - 1];
        if (k) {
            k.focus();
            k.select()
        }
    }, longFld(d) {
        const f = C(d.p).fields.find(x => x.id === d.id);
        f.long = !f.long;
        save();
        render()
    }, accent(d) {
        S.site.accent = d.v;
        applyLook();
        save();
        render()
    }, theme(d) {
        S.site.theme = d.v;
        applyLook();
        save();
        render()
    }, resetLabels() {
        confirmBox(
            '還原預設文字？',
            '介面文字會回到原本的說法，網站名稱與你寫的內容不受影響。',
            () => {
                S.labels = Object.assign({}, DEF_L);
                save();
                render()
            },
            '還原'
        )
    }, addTpl() {
        S.templates.push(
            {
                id: uid(),
                name: '新模板',
                fields:[{
                    id: uid(),
                    label: '年齡',
                    long: false
                }, {
                    id: uid(),
                    label: '性格',
                    long: true
                }]
            }
        );
        save();
        render()
    }, delTpl(d) {
        confirmBox(
            '刪除這個模板？',
            '已經用這個模板建立的角色不受影響。',
            () => {
                S.templates = S.templates.filter(t => t.id !== d.id);
                save();
                render()
            }
        )
    }, addTf(d) {
        tplOf(d.t).fields.push({
            id: uid(),
            label: '新欄位',
            long: false
        });
        save();
        render()
    }, exportJSON() {
        exportBox('oc-backup-' + today() + '.json',
        JSON.stringify(S),
        'application/json',
        '備份')
    }, importJSON() {
        pickFiles(
            false,
            async([f]) => {
                let d;
                try {
                    d = JSON.parse(await f.text());
                    if (!Array.isArray(d.chars) && !Array.isArray(d.worlds))
                        throw 0
                } catch (e) {
                    toast('檔案格式不正確');
                    return
                }
                confirmBox('用備份取代目前的資料？', '目前所有劇本、角色與設定都會被備份檔的內容取代；備份裡沒有用到的圖片會移到雲端硬碟垃圾桶。', () => {
                    importData(d)
                }, '匯入')
            },
            '.json,application/json'
        )
    }, resetAll() {
        confirmBox(
            '清空所有角色與劇本？',
            '模板、介面文字和外觀設定會保留，其他內容都會刪除；圖片會移到雲端硬碟垃圾桶。建議先匯出備份。',
            () => {
                S.worlds = [];
                S.chars = [];
                S.sample = false;
                save();
                go('')
            },
            '清空'
        )
    }, guest() {
        enterGuest()
    }, exitGuest() {
        leaveGuest()
    }, wipeGuest() {
        confirmBox('清除訪客資料？',
        '訪客模式裡的角色、劇本和圖片都會從這個瀏覽器刪除，無法復原。雲端上的資料不受影響。',
        () => {
            leaveGuest(true)
        },
        '清除')
    }, async login() {
        try {
            if (!readToken())
                await askToken();
            connect()
        } catch (e) {
            gate(e.message)
        }
    }, otherAccount() {
        store.set(AKEY,
        '');
        dropToken();
        gate()
    }, async sync() {
        if (GUEST) {
            toast('訪客模式的資料只存在這個瀏覽器');
            return
        }
        if (CONFLICT)
            return conflictBox();
        if (NEEDAUTH || !TOKEN) {
            try {
                await askToken();
                NEEDAUTH = false
            } catch (e) {
                toast(e.message);
                return
            }
            status();
            if (!DIRTY)
                render()
        }
        FAILED = '';
        if (DIRTY)
            push();
        else
            toast('已經是最新的')
    }, reload() {
        const run = async() => {
            try {
                await takeCloud();
                toast('已載入雲端內容')
            } catch (e) {
                toast(e.message)
            }
        };
        if (DIRTY)
            confirmBox('放棄還沒儲存的修改？',
            '會改用雲端硬碟上的內容。',
            run,
            '重新載入');
        else
            run()
    }, async clearCache() {
        if (DIRTY) {
            toast('請等修改儲存完再清除');
            return
        }
        await DB.wipe();
        toast('已清除，圖片會在下次顯示時重新下載')
    }, logout() {
        logout()
    }
};
document.addEventListener(
    'click',
    e => {
        if (noClick) {
            e.preventDefault();
            e.stopPropagation();
            return
        }
        if (e.target.closest('.grip')) {
            e.preventDefault();
            return
        }
        if (e.target.closest('.ced')) {
            e.preventDefault();
            return
        }
        const a = e.target.closest('a[href^="#"]');
        if (a && app.contains(a)) {
            e.preventDefault();
            go(a.getAttribute('href').slice(1));
            return
        }
        const b = e.target.closest('[data-act]');
        if (b && app.contains(b)) {
            const act = b.dataset.act,
            d = b.dataset;
            if (A[act])
                return A[act](d, b);
            const m = /^del(\w+)$/.exec(act);
            if (m && LIST[m[1]])
                genericDel(m[1], d);
            return
        }
        const im = e.target.closest('img[data-zoom]');
        if (im && app.contains(im) && !im.closest('.nsf')) {
            const av = EDIT && adjFind(im.dataset.group, im.dataset.full || im.getAttribute('src'));
            if (av) {
                e.preventDefault();
                return openAdj(av, im.dataset.full || im.getAttribute('src'))
            }
            const list = $$(`img[data-zoom][data-group="${im.dataset.group}"]`,
            app).filter(x => !x.closest('.nsf')).sort((x, y) => (+x.closest('[data-n]')?.dataset.n || 0) - (+y.closest('[data-n]')?.dataset.n || 0));
            openLB(
                list.map(x => ({
                    src: x.dataset.full || x.getAttribute('src'),
                    cap: x.dataset.cap || '',
                    href: x.dataset.href || ''
                })),
                list.indexOf(im)
            )
        }
    }, true
);
app.addEventListener(
    'input',
    e => {
        const t = e.target;
        if (t.dataset && t.dataset.edit !== undefined) {
            setEdit(t.dataset.edit, t.textContent);
            return
        }
        const k = t.dataset.in ;
        if (!k)
            return;
        if (k === 'fl' || k === 'fv') {
            const f = C(t.dataset.c)?.fields.find(x => x.id === t.dataset.i);
            if (f) {
                f[k === 'fl' ? 'label' : 'value'] = t.value;
                save()
            }
        } else
            if (k === 'grate') {
                const tt = tabOf(t.dataset.p, t.dataset.t),
                g = tt && tt.items.find(x => x.id === t.dataset.i);
                if (g) {
                    g.rate = RATES[t.value] ? t.value : '';
                    save();
                    render()
                }
            } else
                if (k === 'refcap') {
                    const r = C(t.dataset.c)?.refs.find(x => x.id === t.dataset.i);
                    if (r) {
                        r[t.dataset.k || 'caption'] = t.value;
                        save()
                    }
                } else
                    if (k === 'tabbody') {
                        const tb = tabOf(t.dataset.c, t.dataset.t);
                        if (tb) {
                            tb.body = t.value;
                            save()
                        }
                    } else
                        if (k === 'site') {
                            S.site[t.dataset.k] = t.value;
                            applyLook();
                            save();
                            if (t.dataset.k === 'title')
                                $$('[data-lbl="site:title"]', app).forEach(x => x.textContent = t.value)
                        } else
                            if (k === 'label') {
                                S.labels[t.dataset.k] = t.value;
                                save()
                            } else
                                if (k === 'tpln') {
                                    tplOf(t.dataset.t).name = t.value;
                                    save()
                                } else
                                    if (k === 'tfl') {
                                        const f = tplOf(t.dataset.t).fields.find(x => x.id === t.dataset.f);
                                        if (f) {
                                            f.label = t.value;
                                            save()
                                        }
                                    } else
                                        if (k === 'accentPick') {
                                            S.site.accent = t.value;
                                            applyLook();
                                            save()
                                        }
    }
);
app.addEventListener(
    'change',
    e => {
        const t = e.target;
        if (t.dataset.in === 'tflong') {
            const f = tplOf(t.dataset.t).fields.find(x => x.id === t.dataset.f);
            if (f) {
                f.long = t.checked;
                save()
            }
        } else
            if (t.dataset.in === 'accentPick')
                render();
            else
                if (t.dataset.ch === 'applyTpl' && t.value)
                    applyTpl(t.dataset.id, t.value)
    }
);
const mq = matchMedia('(max-width:600px)');
const onMq = () => {
    if (R.v === 'world' && R.tab === 'paro')
        render()
};
if (mq.addEventListener)
    mq.addEventListener('change', onMq);

document.addEventListener(
    'error',
    e => {
        const t = e.target;
        if (t && t.tagName === 'IMG' && t.dataset.full && t.dataset.fb !== '1') {
            t.dataset.fb = '1';
            t.src = U(t.dataset.full)
        }
    },
    true
);
/* ========== 調整圖片顯示範圍：點圖片放大，框內就是實際會顯示的部分，可拖曳、縮放、重置；按「完成」才儲存 ========== */
/* 只有這些群組的圖可以調範圍；依群組裡的 id 找到圖片的主人，不會只憑網址亂認 */
const ADJ = [['art', ['cover']], ['av', ['avatar']], ['pv', ['img']], ['pc', ['cover']], ['if', ['cover', 'img']]];
function adjFind(group, val) {
    const rule = ADJ.find(([p]) => (group || '').startsWith(p));
    if (!rule)
        return null;
    const id = group.slice(rule[0].length);
    const find = (o, test, d) => {
        if (!o || typeof o !== 'object' || d > 9)
            return null;
        if (!Array.isArray(o) && test(o))
            return o;
        for (const x of Object.values(o)) {
            const r = find(x, test, d + 1);
            if (r)
                return r
        }
        return null
    };
    const same = (o, k) => typeof o[k] === 'string' && o[k] && (k !== 'img' || 'summary' in o) && (o[k] === val || U(o[k]) === val);
    /* 劇本 Paro 頁的版本圖存在角色身上，用 paroId 找 */
    const paro = rule[0] === 'pv' && find(S, o => o.paroId === id && same(o, 'img'), 0);
    if (paro)
        return { o: paro, k: 'img' };
    const owner = find(S, o => o.id === id, 0);
    let hit = null;
    find(owner, o => {
        const k = rule[1].find(k => same(o, k));
        if (k)
            hit = { o, k };
        return !!k
    }, 0);
    return hit
}
function openAdj(hit, src) {
    const { o, k } = hit,
    ratio = k === 'avatar' ? 3 / 4 : 16 / 9,
    cur = (o[k + 'Pos'] || '').split(' '),
    cl = (v, a, b) => Math.min(b, Math.max(a, v)),
    el = document.createElement('div');
    let z = cl(parseFloat(cur[2]) || 1, 1, 4),
    px = cur[0] ? cl(parseFloat(cur[0]) / 100, 0, 1) : .5,
    py = cur[1] ? cl(parseFloat(cur[1]) / 100, 0, 1) : .5,
    W = 0, H = 0, iw = 0, ih = 0, zw = 0, zh = 0, L = 0, T = 0;
    el.className = 'adj';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '調整圖片顯示範圍');
    el.innerHTML = `<p class="adjh">框內就是實際顯示的範圍：拖曳移動、滾輪或雙指縮放。按「完成」才會儲存。</p><div class="adjs"><div class="adjf"><img class="adji" src="${esc(U(src))}" alt="" draggable="false"></div></div><div class="adjb"><button type="button" data-a="out" aria-label="縮小">－</button><input type="range" min="1" max="4" step="0.01" value="1" aria-label="縮放"><button type="button" data-a="in" aria-label="放大">＋</button><button type="button" data-a="reset">重置</button><button type="button" data-a="x">取消</button><button type="button" data-a="ok" class="ok">完成</button></div>`;
    const st = el.querySelector('.adjs'), f = el.querySelector('.adjf'), im = el.querySelector('.adji'), rg = el.querySelector('input'),
    size = () => {
        const r = st.getBoundingClientRect(),
        mw = Math.max(120, r.width - 32),
        mh = Math.max(120, r.height - 32);
        H = Math.min(mh, mw / ratio);
        W = H * ratio;
        f.style.width = W + 'px';
        f.style.height = H + 'px'
    },
    layout = () => {
        if (!iw)
            return;
        const s0 = Math.max(W / iw, H / ih);
        zw = iw * s0 * z;
        zh = ih * s0 * z;
        L = px * (W - zw);
        T = py * (H - zh);
        im.style.width = zw + 'px';
        im.style.height = zh + 'px';
        im.style.left = L + 'px';
        im.style.top = T + 'px';
        rg.value = z
    },
    init = () => {
        if (iw || !im.naturalWidth)
            return;
        iw = im.naturalWidth;
        ih = im.naturalHeight;
        size();
        layout()
    },
    zoomAt = (z2, ax, ay) => {
        if (!iw)
            return;
        z2 = cl(z2, 1, 4);
        const fx = (ax - L) / zw, fy = (ay - T) / zh, s0 = Math.max(W / iw, H / ih),
        w2 = iw * s0 * z2, h2 = ih * s0 * z2;
        z = z2;
        px = w2 - W > .5 ? cl((ax - fx * w2) / (W - w2), 0, 1) : .5;
        py = h2 - H > .5 ? cl((ay - fy * h2) / (H - h2), 0, 1) : .5;
        layout()
    },
    close = () => {
        el.remove();
        document.removeEventListener('keydown', kd);
        removeEventListener('resize', onR)
    },
    kd = e => {
        if (e.key === 'Escape')
            close()
    },
    onR = () => {
        size();
        layout()
    },
    ok = () => {
        const moved = z > 1.005 || Math.abs(px - .5) > .003 || Math.abs(py - .5) > .003,
        v = moved ? `${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%` + (z > 1.005 ? ' ' + z.toFixed(2) : '') : '';
        if (v)
            o[k + 'Pos'] = v;
        else
            delete o[k + 'Pos'];
        close();
        save();
        render()
    },
    pts = new Map();
    let g = null;
    const base = () => {
        const a = [...pts.values()];
        g = { L, T, z, a: a.map(q => ({ ...q })), d: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 }
    };
    st.addEventListener('pointerdown', e => {
        st.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        base()
    });
    st.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId) || !iw)
            return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const a = [...pts.values()];
        if (a.length > 1 && g.d) {
            const r = f.getBoundingClientRect();
            zoomAt(g.z * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / g.d, (a[0].x + a[1].x) / 2 - r.left, (a[0].y + a[1].y) / 2 - r.top)
        } else if (a.length === 1 && g.a.length === 1) {
            const L2 = g.L + a[0].x - g.a[0].x, T2 = g.T + a[0].y - g.a[0].y;
            px = zw - W > .5 ? cl(L2 / (W - zw), 0, 1) : .5;
            py = zh - H > .5 ? cl(T2 / (H - zh), 0, 1) : .5;
            layout()
        }
    });
    ['pointerup', 'pointercancel'].forEach(n => st.addEventListener(n, e => {
        pts.delete(e.pointerId);
        base()
    }));
    st.addEventListener('wheel', e => {
        e.preventDefault();
        const r = f.getBoundingClientRect();
        zoomAt(z * Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top)
    }, { passive: false });
    rg.addEventListener('input', () => zoomAt(+rg.value, W / 2, H / 2));
    el.addEventListener('click', e => {
        const b = e.target.closest('[data-a]');
        if (!b)
            return;
        const a = b.dataset.a;
        if (a === 'in')
            zoomAt(z * 1.2, W / 2, H / 2);
        else if (a === 'out')
            zoomAt(z / 1.2, W / 2, H / 2);
        else if (a === 'reset') {
            z = 1;
            px = py = .5;
            layout()
        } else if (a === 'x')
            close();
        else if (a === 'ok')
            ok()
    });
    im.addEventListener('load', init);
    document.addEventListener('keydown', kd);
    addEventListener('resize', onR);
    document.body.appendChild(el);
    init()
}
function openLB(items, i) {
    if (i < 0)
        i = 0;
    const el = document.createElement('div');
    el.className = 'lb';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    const draw = () => {
        const it = items[i];
        el.innerHTML = `<div class="lbi"><img src="${esc(U(it.src))}" alt="${esc(it.cap)}"></div><div class="cap">${esc(it.cap)}${items.length > 1 ? `<span>${i + 1} / ${items.length}</span>` : ''}</div>${it.href ? `<button class="lbx" data-k="go" aria-label="前往對應頁面" title="前往對應頁面">${ic('go')}</button>` : `<button class="lbx" data-k="x" aria-label="關閉">${ic('x')}</button>`}${items.length > 1 ? `<button class="lbp" data-k="p" aria-label="上一張">${ic('back')}</button><button class="lbn" data-k="n" aria-label="下一張">${ic('right')}</button>` : ''}`
    };
    const close = () => {
        el.remove();
        document.removeEventListener('keydown', kd)
    }, step = d => {
        i = (i + d + items.length) % items.length;
        draw()
    };
    const kd = e => {
        if (e.key === 'Escape')
            close();
        else
            if (e.key === 'ArrowLeft' && items.length > 1)
                step(-1);
            else
                if (e.key === 'ArrowRight' && items.length > 1)
                    step(1)
    };
    el.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-k]');
            if (b)
                return b.dataset.k === 'x' ? close() : b.dataset.k === 'go' ? (close(), go(items[i].href.slice(1))) : step(b.dataset.k === 'p' ? -1 : 1);
            if (!e.target.closest('img'))
                close()
        }
    );
    let sx = null;
    el.addEventListener('touchstart', e => {
        sx = e.touches[0].clientX
    }, {
        passive: true
    });
    el.addEventListener(
        'touchend',
        e => {
            if (sx === null)
                return;
            const dx = e.changedTouches[0].clientX - sx;
            sx = null;
            if (Math.abs(dx) > 50 && items.length > 1)
                step(dx < 0 ? 1 : -1)
        }
    );
    document.addEventListener('keydown', kd);
    draw();
    document.body.appendChild(el);
    el.querySelector('.lbx').focus()
}

/* ========== TRPG 專屬功能：角色卡、影片、BGM、資料庫、劇本 ========== */
/* ---------- TRPG ---------- */
Object.assign(
    TYPES,
    {
        sheet: {
            name: '角色卡',
            label: '角色卡＋能力值',
            unique: 1
        },
        video: {
            name: '跑團影片',
            label: '跑團影片'
        },
        bgm: {
            name: 'BGM',
            label: 'BGM＋歌詞'
        }
    }
);
DEF_TABS.splice(1, 0, 'sheet');
DEF_TABS.splice(4, 0, 'video', 'bgm');
DEF_TABS.splice(DEF_TABS.indexOf('paro'), 1);
delete TYPES.paro;
Object.assign(DEF_L, {
    worlds: '劇本',
    worldCount: '個劇本',
    allWorlds: '回首頁',
    wAbout: '劇本設定'
});
const STATS = ['STR', 'CON', 'SIZ', 'DEX', 'APP', 'INT', 'POW', 'EDU', 'HP', 'MP', 'SAN', 'LUCK'];
const KIND = {
    gallery: '圖片',
    articles: '故事',
    video: '影片',
    bgm: 'BGM'
};
const yt = u => (/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/.exec(u || '') || [])[1];
const frame = (id, h, auto) => `<iframe src="https://www.youtube.com/embed/${id}${auto ? '?autoplay=1' : ''}" style="width:100%;height:${h};border:0;display:block" allow="autoplay;encrypted-media;picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="YouTube"></iframe>`;
const all = type => S.chars.flatMap(c => c.tabs.filter(t => t.type === type).flatMap(t => t.items.map(x => ({
    c,
    t,
    x
}))));
const scnName = id => S.worlds.find(s => s.id === id)?.name || '';
const scnSel = v => `<select name="scn"><option value="">未指定</option>${S.worlds.map(s => `<option value="${s.id}" ${s.id === v ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
const acts = (o, more = '') => E(
    `<span><button class="ib sm" data-t="edit" data-k="${o.c.id}/${o.t.id}/${o.x.id}" aria-label="編輯">${ic('edit')}</button><button class="ib sm" data-t="del" data-k="${o.c.id}/${o.t.id}/${o.x.id}" aria-label="刪除">${ic('trash')}</button></span>`
);
/* 角色／劇本名稱：卡片與清單都用同一種純文字連結，角色連到該角色的同一個分頁（圖庫、影片、BGM、文字） */
const metaLinks = (type, o, who) => [
    who ? `<a class="mt" href="#c-${o.c.id}-${o.t.id}">${esc(o.c.name)}</a>` : '',
    o.x.scn && scnName(o.x.scn) ? `<a class="mt" href="#w-${o.x.scn}">${esc(scnName(o.x.scn))}</a>` : ''
].filter(Boolean).join('・');
function card(type, o, who) {
    const x = o.x,
    sub = metaLinks(type, o, who);
    let media = '', title = x.title || x.note || '';
    if (type === 'video')
        media = yt(x.url) ? frame(yt(x.url),
        'auto;aspect-ratio:16/9') : '';
    if (type === 'gallery')
        media = nwImg(x, `<img ${IM(x.img)} alt="${esc(title)}" data-zoom data-group="lib" data-href="#c-${o.c.id}-${o.t.id}" data-cap="${esc(title || o.c.name)}" loading="lazy" decoding="async" style="width:100%;height:auto;display:block">`);
    if (type === 'bgm' && yt(x.url))
        media = `<img src="https://i.ytimg.com/vi/${yt(x.url)}/hqdefault.jpg" alt="" loading="lazy" decoding="async" style="width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block;cursor:pointer">`;
    if (type === 'bgm' && !title)
        title = 'BGM';
    const tl = type === 'video' && x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title);
    const ca = type === 'articles' ? ` data-t="go" data-card tabindex="0" data-href="#c-${o.c.id}-${o.t.id}-${x.id}"`
        : type === 'bgm' ? ` data-t="play" data-card tabindex="0" data-k="${o.c.id}/${o.t.id}/${x.id}"` : '';
    const link = '';
    return `<div class="pv${type === 'gallery' ? ' gl' : ''}${ca ? ' clk' : ''}"${ca}>${media}<div class="b">${title ? `<h3>${tl}</h3>` : ''}${sub ? `<div class="mtl">${sub}</div>` : ''}${x.lyrics ? `<details><summary>歌詞</summary><div class="prose">${md(x.lyrics)}</div></details>` : ''}<div class="row pact">${link}${type === 'video' || type === 'bgm' ? acts(o) : ''}</div></div></div>`
}
const grid = (h, msg) => h ? `<div class="pvs">${h}</div>` : empty(msg);
function cMedia(c, t) {
    return `<div class="sec-h">${H(c, t)}${E(
        `<button class="btn sm pri" data-t="add" data-k="${c.id}/${t.id}">${ic('plus')}新增（可一次貼多個連結）</button>`
    )}</div>${grid(t.items.map(x => card(t.type, {
        c,
        t,
        x
    })).join(''), '這裡還沒有內容。')}`
}
function cSheet(c, t) {
    const s = t.stats || {};
    return `<div class="sec-h">${H(c, t)}${E(`<button class="btn pri" data-t="sheet" data-k="${c.id}/${t.id}">${ic('edit')}編輯角色卡</button>`)}</div><div class="row" style="margin-bottom:20px">${(t.items || []).map(
        l => `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${ic('link')}${esc(l.title)}</a>`
    ).join('')}</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:10px">${STATS.map(
        k => `<div class="kcard" style="text-align:center"><small>${k}</small><b>${esc(s[k] || '—')}</b></div>`
    ).join('')}</div>`
}
const body0 = tabBody;
tabBody = (c, t, i) => t.type === 'sheet' ? cSheet(c, t) : t.type === 'video' || t.type === 'bgm' ? cMedia(c, t) : body0(c, t, i);
let fk = 'gallery';
function vLib() {
    const list = SEARCH.findItems(all(fk));
    return `<section class="band"><div class="sec-h phead"><h2>${ed('label:navLibrary', L('navLibrary'))}</h2>${SEARCH.box('library')}<div class="row vbar">${EDIT ? layBar(libK()) : ''}</div></div><div class="sres">${SEARCH.active('library') ? `<p class="sinfo" role="status">找到 ${list.length} 筆${KIND[fk]}</p>` : ''}<div class="fchips">${Object.entries(KIND).map(([k, n]) => `<button data-t="kind" data-k="${k}" class="${k === fk ? 'on' : ''}">${n}</button>`).join('')}</div>${!list.length ? empty('沒有符合的資料。到角色頁新增後會出現在這裡。') : lay(libK()) === 'list' ? `<div class="lrows lib" data-colgrid="${libK()}"${colsStyle(libK())}>${list.map(o => libRow(fk, o)).join('')}</div>` : `<div class="pvs lib" data-colgrid="${libK()}">${list.map((o, n) => card(fk, o, 1).replace('<div class="pv', `<div data-n="${n}" class="pv`)).join('')}</div>`}</div></section>`
}
function libRow(type, o) {
    const x = o.x,
    title = x.title || x.note || '（無標題）',
    sub = metaLinks(type, o, 1);
    let th = '',
    link = '';
    const id = (type === 'video' || type === 'bgm') && yt(x.url);
    if (type === 'gallery')
        th = x.rate ? `<div class="ph"><span>${esc(first(o.c.name))}</span></div>` : `<img ${IM(x.img)} alt="${esc(title)}" data-zoom data-group="lib" data-href="#c-${o.c.id}-${o.t.id}" data-cap="${esc(title || o.c.name)}" loading="lazy" decoding="async">`;
    else
        if (id)
            th = `<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy">`;
        else
            th = `<div class="ph"><span>${esc(KIND[type]?.[0] || '')}</span></div>`;
    if (type === 'articles')
        link = '';
    else
        if (type === 'video')
            link = '';
        else
            if (type === 'bgm')
                link = '';
    const ca = type === 'articles' ? ` data-t="go" data-card tabindex="0" data-href="#c-${o.c.id}-${o.t.id}-${x.id}"`
        : type === 'bgm' ? ` data-t="play" data-card tabindex="0" data-k="${o.c.id}/${o.t.id}/${x.id}"` : '';
    return `<div class="lrow li${ca ? ' clk' : ''}"${ca}><span class="th w sq">${th}</span><span class="t"><b>${type === 'video' && x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(type === 'bgm' ? title || 'BGM' : title)}</b><small>${sub}</small></span><span class="la">${link}${type === 'video' || type === 'bgm' ? acts(o) : ''}</span></div>`
}

/* ========== 劇本頁：全部劇本 ⇄ 時間線預覽（依劇本日期排列；只影響這次瀏覽，不會改到資料） ========== */
/* 第一次進來預設是全部劇本（關）；之後開或關都會記在這個瀏覽器，下次進來維持上次的選擇 */
const SCN_TL_KEY = 'oc-scn-timeline';
let SCN_TL = (() => {
    try {
        const v = localStorage.getItem(SCN_TL_KEY);
        return v === '1'
    } catch (e) {
        return false
    }
})();
Object.assign(I, { tl: '<path d="M12 3v18M12 7h7M5 12h7M12 17h7"/>' });
document.head.insertAdjacentHTML('beforeend', '<style>'
    + '.stlw .wyr{font:700 22px var(--serif);margin:34px 0 4px;padding-bottom:6px;border-bottom:1px solid var(--ink);display:flex;align-items:baseline;gap:10px}'
    + '.stlw .wyr:first-child{margin-top:0}'
    + '.stl-n{font:400 13px var(--sans);color:var(--mut)}'
    + '.stl-bar{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;margin:12px 0 4px}'
    + '.stl-bar span{display:grid;justify-items:center;gap:1px;padding:5px 0 6px;border-radius:8px;background:color-mix(in srgb,var(--ac) var(--l,0%),var(--soft));color:var(--ink)}'
    + '.stl-bar span small{font:500 11px var(--sans);opacity:.7}'
    + '.stl-bar span b{font:700 15px var(--sans)}'
    + '.stl-bar span.z{color:var(--mut)}.stl-bar span.z b{font-weight:400}'
    + '.stl{list-style:none;margin:14px 0 0;padding:0 0 0 22px;border-left:2px solid var(--line)}'
    + '.stl-m{position:relative;display:flex;align-items:center;gap:8px;margin:18px 0 8px;font:700 17px var(--serif);color:var(--ink)}'
    + '.stl-m:first-child{margin-top:2px}'
    + '.stl-m::before{content:"";position:absolute;left:-30px;top:50%;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:var(--ac);box-shadow:0 0 0 4px var(--bg,#fff)}'
    + '.stl-m .stl-n{padding:2px 10px;border-radius:999px;background:var(--soft)}'
    + '.stl-i{position:relative;margin:0 0 8px}'
    + '.stl-i::before{content:"";position:absolute;left:-27px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--bg,#fff);border:2px solid var(--line)}'
    + '.stl-a{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:12px}'
    + '.stl-a:hover{background:var(--soft)}'
    + '.stl-c{flex:none;width:72px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:var(--soft)}'
    + '.stl-c img{width:100%;height:100%;object-fit:cover;display:block}'
    + '.stl-t{min-width:0;display:grid;gap:2px}'
    + '.stl-t small{color:var(--mut);font-size:12px}'
    + '.stl-t a{color:inherit;text-decoration:none}.stl-t a:hover{text-decoration:underline}'
    + '.stl-t b{font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.stl-t em{font-style:normal;color:var(--mut);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '</style>');
/* 日期是自由格式（2026-05-20、2026.5、2026年5月…），轉成可以排序的 YYYYMMDD；認不出來就當作沒填 */
function scnKey(v) {
    const t = String(v || '').trim();
    if (!t)
        return '';
    let m = /(\d{4})\s*[-\/.年]\s*(\d{1,2})(?:\s*[-\/.月]\s*(\d{1,2}))?/.exec(t);
    if (m) {
        const y = +m[1], mo = +m[2], d = +(m[3] || 0);
        if (y > 1900 && mo >= 1 && mo <= 12 && d <= 31)
            return `${y}${String(mo).padStart(2, '0')}${String(d).padStart(2, '0')}`
    }
    m = /(?:^|\D)(\d{4})(?:\D|$)/.exec(t);
    return m && +m[1] > 1900 && +m[1] < 2200 ? m[1] + '0000' : ''
}
/* 同一個劇本大家是同一天跑的：劇本自己的日期，沒有就用參加者（含 NPC）跑團紀錄裡最常出現的日期，KP 同理 */
function scnShared(w) {
    const pick = arr => {
        const m = new Map();
        arr.filter(Boolean).forEach(v => m.set(v, (m.get(v) || 0) + 1));
        return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || ''
    };
    const recs = S.chars.flatMap(c => (c.records || []).filter(r => r.w === w.id));
    return { date: w.date || pick(recs.map(r => r.date)), kp: pick(recs.map(r => r.kp)) }
}
function scnTimeline(list) {
    /* 一筆 = 某個角色在某天跑過某個劇本；兩個角色跑同一個本就會出現兩次。
       日期優先用角色自己的跑團紀錄（c.records），沒有紀錄的才退回劇本本身的日期 */
    const ok = new Set(list.map(w => w.id)), rows = [];
    S.chars.forEach(c => {
        /* NPC 本來就屬於劇本，不在時間線上另外列出 */
        if (window.PLMINE && PLMINE.tag(c) === 'NPC')
            return;
        const recs = c.records || [];
        recs.forEach(r => {
            const w = r.w ? W(r.w) : null;
            if (r.w && !ok.has(r.w))
                return;
            if (!w && SEARCH.active('scenarios'))
                return;
            rows.push({ c, w, name: w ? w.name : r.name || '未命名劇本', raw: r.date || (w ? scnShared(w).date : ''), kp: r.kp || (w ? scnShared(w).kp : '') })
        });
        scnsOf(c).forEach(w => {
            if (ok.has(w.id) && !recs.some(r => r.w === w.id))
                rows.push({ c, w, name: w.name, raw: scnShared(w).date, kp: scnShared(w).kp })
        })
    });
    rows.forEach(r => r.k = scnKey(r.raw));
    /* 同一個劇本、同一天只留一筆，參加的角色（我的、別人的、NPC）全部列在同一筆底下 */
    const merged = new Map();
    rows.forEach(r => {
        const key = (r.w ? 'w' + r.w.id : 'n' + r.name) + '|' + (r.k || r.raw);
        const m = merged.get(key);
        if (!m)
            merged.set(key, Object.assign(r, { cs: [r.c] }));
        else {
            if (!m.cs.includes(r.c))
                m.cs.push(r.c);
            if (!m.kp && r.kp)
                m.kp = r.kp
        }
    });
    rows.splice(0, rows.length, ...merged.values());
    rows.forEach((r, i) => r.i = i);
    const dated = rows.filter(r => r.k).sort((a, b) => a.k < b.k ? 1 : a.k > b.k ? -1 : a.i - b.i);
    const none = rows.filter(r => !r.k);
    const item = r => `<li class="stl-i"><div class="stl-a">${r.w && r.w.cover ? `<a class="stl-c" href="#w-${r.w.id}"><img src="${esc(U(r.w.cover))}" alt="" loading="lazy"></a>` : ''}<span class="stl-t"><small>${r.raw ? esc(r.raw) : '未填日期'}${r.kp ? ' · KP：' + esc(r.kp) : ''}</small><b>${r.w ? `<a href="#w-${r.w.id}">${esc(r.name)}</a>` : esc(r.name)}</b><em>${r.cs.map(c => `<a href="#c-${c.id}">${esc(c.name)}</a>${window.PLMINE && PLMINE.tag(c) ? `<small>（${PLMINE.tag(c)}）</small>` : ''}`).join('、')}</em></span></div></li>`;
    const cnt = n => `<span class="stl-n">${n} 個本</span>`;
    /* 跟角色「創作紀錄」一樣：年份一行、底下一條橫線，線下面才是跑本記錄（時間軸）。沒填日期的放最上面 */
    let h = '';
    if (none.length)
        h += `<h3 class="wyr">未填日期${cnt(none.length)}</h3><ol class="stl">${none.map(item).join('')}</ol>`;
    [...new Set(dated.map(r => r.k.slice(0, 4)))].forEach(y => {
        const ys = dated.filter(r => r.k.startsWith(y)),
        by = m => ys.filter(r => r.k.slice(4, 6) === String(m).padStart(2, '0')).length,
        mx = Math.max(1, ...Array.from({ length: 12 }, (_, i) => by(i + 1)));
        /* 十二個月一排：每個月跑了幾個本，一眼看得出哪幾個月最忙 */
        const bar = Array.from({ length: 12 }, (_, i) => {
            const n = by(i + 1);
            return `<span class="${n ? '' : 'z'}" style="--l:${n ? Math.round(18 + 62 * n / mx) : 0}%" title="${y} 年 ${i + 1} 月：${n} 個本"><small>${i + 1}月</small><b>${n || '·'}</b></span>`
        }).join('');
        let mo = '', body = '';
        ys.forEach(r => {
            const m = r.k.slice(4, 6);
            if (m !== mo) {
                mo = m;
                body += `<li class="stl-m">${m === '00' ? '未填月份' : +m + ' 月'}${cnt(ys.filter(x => x.k.slice(4, 6) === m).length)}</li>`
            }
            body += item(r)
        });
        h += `<h3 class="wyr">${y} 年${cnt(ys.length)}</h3><div class="stl-bar">${bar}</div><ol class="stl">${body}</ol>`
    });
    return h ? `<div class="stlw">${h}</div>` : empty('還沒有角色的跑團紀錄。')
}
A.scnTl = () => {
    SCN_TL = !SCN_TL;
    try {
        localStorage.setItem(SCN_TL_KEY, SCN_TL ? '1' : '0')
    } catch (e) {}
    render()
};
function vScn() {
    const list = SEARCH.findWorlds(),
    on = SEARCH.active('scenarios'),
    tl = SCN_TL && S.worlds.length > 0;
    const tlBtn = S.worlds.length ? `<button type="button" class="hicon${tl ? ' on' : ''}" data-act="scnTl" aria-pressed="${tl}" title="${tl ? '回到全部劇本' : '時間線預覽'}" aria-label="${tl ? '回到全部劇本' : '時間線預覽'}">${ic('tl')}</button>` : '';
    return `<section class="band"><div class="sec-h phead"><h2>${ed('label:worlds', L('worlds'))}</h2>${S.worlds.length ? SEARCH.box('scenarios') : ''}<div class="row">${E(`<button class="btn sm pri" data-act="addWorld">${ic('plus')}新增劇本</button>`)}${tlBtn}</div><div class="row vbar">${tl ? '' : layBar('worlds')}</div></div><div class="sres">${on ? `<p class="sinfo" role="status">找到 ${list.length} 個劇本</p>` : ''}${list.length ? (tl ? scnTimeline(list) : worldList(list)) : empty(on ? '沒有符合的劇本。' : '還沒有劇本。')}</div></section>`
}
function wMedia(w) {
    const h = Object.keys(KIND).flatMap(k => all(k).filter(o => o.x.scn === w.id).map(o => card(k, o, 1))).join('');
    return grid(h, '在圖片、故事、影片或 BGM 選這個劇本，就會收在這裡。')
}
function setCast(w, id, on) {
    w.cast = (w.cast || []).filter(x => x !== id);
    if (on)
        w.cast.push(id)
}
function cTime(c, t) {
    const h = S.worlds.flatMap(
        w => w.events.filter(e => e.chars.includes(c.id)).map(
            e => `<li class="ev"><div class="dt">${esc(e.date)}</div><span class="dot"></span><div><a class="path" href="#w-${w.id}-timeline">${esc(w.name)}</a><h3>${esc(e.title)}</h3><div class="prose">${md(e.desc || '')}</div></div></li>`
        )
    ).join('');
    return `<div class="sec-h">${H(c, t)}</div>${h ? `<ol class="tl">${h}</ol>` : empty('到劇本的時間線新增事件並勾選這位角色。')}`
}
function relPreview(c, list) {
    const items = [],
    nodes = [c];
    list.forEach(
        ({ a, r, o }) => {
            if (o.id === c.id || graphHide(o))
                return;
            if (!nodes.includes(o))
                nodes.push(o);
            items.push({ o: a.id, t: a === c ? o.id : c.id, r })
        }
    );
    if (nodes.length < 2)
        return '';
    const key = 'c' + c.id,
    n = nodes.length - 1,
    R = Math.max(190, n * 110 / (Math.PI * 2));
    if (!POS[key] || nodes.some(x => !POS[key][x.id]) || Object.keys(POS[key]).length !== nodes.length) {
        const st = POS[key] = {};
        st[c.id] = {
            x: 0,
            y: 0
        };
        nodes.slice(1).forEach(
            (x, i) => {
                const g = i / n * Math.PI * 2;
                st[x.id] = {
                    x: Math.cos(g) * R,
                    y: Math.sin(g) * R
                }
            }
        )
    }
    GR.push({
        key,
        nodes,
        edges: relEdges(items),
        center: c.id
    });
    return `<h3 style="margin:28px 0 10px">關係預覽</h3><div class="fig" data-graph="${key}" data-title="${esc(c.name)}的關係圖"><svg role="img" aria-label="${esc(c.name)}的關係圖"></svg></div>`
}
const parse0 = parse;
parse = h => {
    const k = (h || '').replace(/^#/, '');
    return ['library', 'characters', 'scenarios', 'graph'].includes(k) ? {
        v: k
    } : parse0(h)
};
const NAV = [['library', 'navLibrary'], ['characters', 'chars'], ['scenarios', 'worlds'], ['graph', 'wGraph']];
const top0 = topbar;
topbar = () => top0().replace(
    '<div class="tools">',
    '<div class="tools">' + NAV.filter(([k]) => !(S.site.hideNav || []).includes(k)).map(
        ([k, l]) => `<a class="btn sm nav${R.v === k ? ' on' : ''}" href="#${k}"${R.v === k ? ' aria-current="page"' : ''}>${esc(L(l))}</a>`
    ).join('')
);
A.jump = d => {
    const el = document.getElementById(d.to),
    h = el && el.querySelector('h2');
    if (!h)
        return;
    const top = document.querySelector('.top'),
    hh = top ? top.offsetHeight : 0,
    y = h.getBoundingClientRect().top + scrollY - hh - 6;
    window.scrollTo(
        {
            top: Math.max(0, y),
            behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'
        }
    )
};
document.addEventListener(
    'input',
    e => {
        const t = e.target;
        if (!t.dataset || t.dataset.cols === undefined)
            return;
        const k = t.dataset.cols,
        n = +t.value;
        S.site.cols = Object.assign({}, S.site.cols, {
            [colKey(k)]: n
        });
        const g = app.querySelector(`[data-colgrid="${k}"]`);
        if (g && g.matches('.pvs.lib'))
            layLib();
        else
            if (g)
                g.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`;
        const v = t.parentElement.querySelector('.cv');
        if (v)
            v.textContent = n
    }
);
document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.cols !== undefined)
        save()
});
/* 還沒設定過時，拉桿顯示目前實際的欄數 */
function syncCols() {
    app.querySelectorAll('input[data-cols]').forEach(
        r => {
            const g = app.querySelector(`[data-colgrid="${r.dataset.cols}"]`),
            v = r.parentElement.querySelector('.cv');
            if (!g || !v || colsOf(r.dataset.cols))
                return;
            const n = Math.min(6,
            Math.max(1, +g.dataset.cn || getComputedStyle(g).gridTemplateColumns.split(' ').length));
            r.value = n;
            v.textContent = n
        }
    )
}
/* 資料庫瀑布流：照順序「左、中、右、左、中、右…」一張一張排進欄裡（不是先排滿左邊那一欄） */
function layLib() {
    app.querySelectorAll('.pvs.lib').forEach(g => {
        const items = [...g.children].filter(x => x.matches('.pv')).concat(...[...g.querySelectorAll(':scope>.mcol')].map(c => [...c.children]));
        if (!items.length)
            return;
        items.sort((x, y) => (+x.dataset.n || 0) - (+y.dataset.n || 0));
        const w = g.clientWidth || app.clientWidth,
        n = colsOf(g.dataset.colgrid) || (mqPhone.matches ? 2 : Math.max(1, Math.min(3, Math.floor((w + 14) / 274))));
        if (g.dataset.cn == n && g.querySelectorAll(':scope>.mcol').length === n)
            return;
        g.dataset.cn = n;
        g.textContent = '';
        const cols = Array.from({
            length: n
        }, () => {
            const c = document.createElement('div');
            c.className = 'mcol';
            g.appendChild(c);
            return c
        });
        items.forEach((el, i) => cols[i % n].appendChild(el))
    })
}
let libT = 0;
addEventListener('resize', () => {
    clearTimeout(libT);
    libT = setTimeout(layLib, 120)
});
/* 圖庫瀑布流：照順序「左、中、右、左、中、右…」排，每張圖放進目前最矮的那一欄 */
const masRO = new ResizeObserver(() => {
    cancelAnimationFrame(masRO.t);
    masRO.t = requestAnimationFrame(layMas)
});
function layMas() {
    app.querySelectorAll('.mas').forEach(m => {
        [...m.children].forEach(el => {
            if (!el.matches('.gi'))
                return;
            const h = el.getBoundingClientRect().height + (parseFloat(getComputedStyle(el).marginBottom) || 0),
            v = 'span ' + Math.max(1, Math.ceil(h / 2));
            if (el.style.gridRowEnd !== v)
                el.style.gridRowEnd = v;
            masRO.observe(el)
        })
    })
}
/* 圖片顯示位置：把有設定位置的圖（頭像、封面…）套上 object-position，其他地方不受影響 */
function applyPos() {
    const m = new Map();
    (function walk(o, d) {
        if (!o || typeof o !== 'object' || d > 9)
            return;
        if (Array.isArray(o))
            return o.forEach(x => walk(x, d + 1));
        for (const k in o) {
            const v = o[k];
            if (typeof v === 'string') {
                if (v && k.length > 3 && k.endsWith('Pos') && typeof o[k.slice(0, -3)] === 'string' && o[k.slice(0, -3)] && (k === 'avatarPos' || !m.has(o[k.slice(0, -3)]))) {
                    m.set(o[k.slice(0, -3)], v);
                    m.set(U(o[k.slice(0, -3)]), v)
                }
            } else if (v && typeof v === 'object')
                walk(v, d + 1)
        }
    })(S, 0);
    app.querySelectorAll('img').forEach(im => {
        const g = im.dataset.group || '', url = im.dataset.full || im.getAttribute('src');
        let p = '';
        if (!/^(gal|lib|ref|mimg|sp)/.test(g)) {
            if (ADJ.some(([x]) => g.startsWith(x))) {
                const hit = adjFind(g, url);
                p = hit ? hit.o[hit.k + 'Pos'] || '' : ''
            } else
                p = m.get(url) || m.get(im.getAttribute('src')) || ''
        }
        if (p) {
            if (im.dataset.pp !== p) {
                const t = p.split(' '), pos = t[0] + ' ' + t[1], z = parseFloat(t[2]) || 1;
                im.style.objectPosition = pos;
                if (z > 1) {
                    im.style.transformOrigin = pos;
                    im.style.transform = 'scale(' + z + ')';
                    if (im.parentElement)
                        im.parentElement.style.overflow = 'hidden'
                } else {
                    im.style.transform = '';
                    im.style.transformOrigin = ''
                }
                im.dataset.pp = p
            }
        } else if (im.dataset.pp) {
            im.style.objectPosition = '';
            im.style.transform = '';
            im.style.transformOrigin = '';
            delete im.dataset.pp
        }
    })
}
new MutationObserver(() => {
    cancelAnimationFrame(applyPos.t);
    applyPos.t = requestAnimationFrame(applyPos)
}).observe(app, { childList: true, subtree: true });
const render1 = render;
render = function () {
    render1();
    layLib();
    layMas();
    applyPos();
    syncCols()
};
A.lay = d => {
    S.site.lay = Object.assign({}, S.site.lay, {
        [d.k]: d.v
    });
    save();
    render()
};
for (const[name, type]of [['gal', 1], ['art', 0]]) {
    const f0 = type ? galForm : artForm;
    const f = (cid, tid, id) => {
        f0(cid, tid, id);
        const el = [...document.querySelectorAll('.ov')].pop(),
        t = tabOf(cid, tid),
        old = t.items.find(x => x.id === id),
        n = t.items.length;
        if (inCol(t))
            return;
        el.querySelector('.mb').insertAdjacentHTML('afterbegin', type && window.scnBox ? fldD('劇本／活動', scnBox('scn', old?.scn)) : fld('劇本／活動', scnSel(old?.scn)));
        const form = el.querySelector('form');
        let v;
        form.addEventListener(
            'submit',
            () => {
                v = form.elements.scn.value;
                setTimeout(
                    () => {
                        const x = old || (t.items.length > n && t.items[0]);
                        if (!el.isConnected && x) {
                            x.scn = type && window.scnResolve ? scnResolve(v) : v;
                            save();
                            render()
                        }
                    }
                )
            },
            true
        )
    };
    if (type)
        galForm = f;
    else
        artForm = f
}
/* ---------- 小播放器：左上角拖曳縮放、收合後顯示聲音條 ---------- */
let player, pw = 300;
document.head.insertAdjacentHTML(
    'beforeend',
    `<style>
.mp{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:50;width:min(var(--w),calc(100vw - 24px));background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px}
.mp-h{display:flex;align-items:center;gap:8px;padding-left:4px;margin-bottom:6px}
.mp-h b{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:14px}
.mp-h .btn,.mp-h .ib{flex:none}
.mp-grip{position:absolute;left:0;top:0;width:22px;height:22px;display:grid;place-items:center;border:0;background:none;color:var(--mut);cursor:nwse-resize;touch-action:none;padding:0}

.mp audio{width:100%;display:block}
.mp.sizing iframe{pointer-events:none}
.mp-eq{display:none;flex:none;height:18px;align-items:flex-end;gap:2px}
.mp-eq i{width:3px;height:100%;border-radius:2px;background:var(--ac);transform-origin:bottom;animation:mp-eq .9s ease-in-out infinite alternate}
.mp-eq i:nth-child(2){animation-duration:.6s;animation-delay:-.4s}
.mp-eq i:nth-child(3){animation-duration:.75s;animation-delay:-.2s}
.mp-eq i:nth-child(4){animation-duration:.5s;animation-delay:-.3s}
@keyframes mp-eq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}
.mp.paused .mp-eq i{animation-play-state:paused}
.mp.mini{width:min(280px,calc(100vw - 24px))}
.mp.mini .mp-h{padding-left:4px;margin:0}
.mp.mini .mp-eq{display:flex}
.mp.mini .mp-grip{display:none}
.mp.mini [data-body]{height:0;overflow:hidden}
</style>`
);
function play(o) {
    if (!player) {
        player = document.createElement('div');
        document.body.append(player)
    }
    const x = o.x,
    id = yt(x.url);
    player.className = 'mp' + (o.mini ? ' mini' : '');
    player.style.setProperty('--w', pw + 'px');
    player.innerHTML = `<button type="button" class="mp-grip" aria-label="拖曳調整播放器大小（也可用方向鍵）" title="拖曳調整大小"></button><div class="mp-h"><span class="mp-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>${esc(x.title)}</b><button class="btn sm" data-t="mini">${o.mini ? '展開' : '收合'}</button><button class="ib sm" data-t="stop" aria-label="關閉">${ic('x')}</button></div><div data-body>${id ? frame(id, 'auto;aspect-ratio:16/9', 1).replace('?autoplay=1', '?autoplay=1&enablejsapi=1') : `<audio src="${esc(x.url)}" controls autoplay loop></audio>`}</div>`;
    const au = player.querySelector('audio'), fr = player.querySelector('iframe'), box = player, grip = player.querySelector('.mp-grip');
    if (au) {
        box.classList.add('paused');
        au.addEventListener('playing', () => box.classList.remove('paused'));
        au.addEventListener('pause', () => box.classList.add('paused'))
    }
    if (fr)
        fr.addEventListener('load', () => fr.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', '*'));
    const size = w => {
        pw = Math.round(Math.max(240, Math.min(w,
        innerWidth - 24,
        id ? (innerHeight - 140) * 16 / 9 : 720)));
        box.style.setProperty('--w', pw + 'px')
    };
    grip.addEventListener(
        'pointerdown',
        e => {
            e.preventDefault();
            const x0 = e.clientX,
            y0 = e.clientY,
            w0 = box.offsetWidth;
            grip.setPointerCapture(e.pointerId);
            box.classList.add('sizing');
            grip.onpointermove = m => {
                const dx = x0 - m.clientX,
                dy = id ? (y0 - m.clientY) * 16 / 9 : 0;
                size(w0 + (Math.abs(dx) > Math.abs(dy) ? dx : dy))
            };
            grip.onpointerup = grip.onpointercancel = () => {
                grip.onpointermove = null;
                box.classList.remove('sizing')
            }
        }
    );
    grip.addEventListener(
        'keydown',
        e => {
            const d = {
                ArrowLeft: 20,
                ArrowUp: 20,
                ArrowRight: -20,
                ArrowDown: -20
            }[e.key];
            if (d) {
                e.preventDefault();
                size(box.offsetWidth + d)
            }
        }
    )
}
/* YouTube 回報暫停／播放時，聲音條跟著停或動 */
addEventListener(
    'message',
    e => {
        const fr = player?.querySelector('iframe');
        if (!fr || e.source !== fr.contentWindow)
            return;
        let d;
        try {
            d = JSON.parse(e.data)
        } catch (_) {
            return
        }
        const st = d.event === 'onStateChange' ? d.info : d.info?.playerState;
        if (typeof st === 'number')
            player.classList.toggle('paused', st !== 1 && st !== 3)
    }
);
/* YouTube 標題：先問 YouTube oEmbed，失敗再用 noembed；抓不到回傳空字串 */
const ytCache = new Map();
const isYt = u => {
    try {
        return /(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(u).hostname)
    } catch (e) {
        return false
    }
};
/* YouTube 影片資訊：優先用 YouTube Data API 取得標題與上傳日期；失敗時退回 oEmbed／noembed（只有標題） */
const YT_API_KEY = (window.APP_KEYS && window.APP_KEYS.google) || '';  // 金鑰放在 keys.js
const ytId = u => {
    try {
        const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, '');
        if (h === 'youtu.be')
            return x.pathname.slice(1).split('/')[0] || '';
        if (/(^|\.)youtube\.com$/i.test(h)) {
            if (x.searchParams.get('v'))
                return x.searchParams.get('v');
            const m = x.pathname.match(/^\/(?:shorts|live|embed|v)\/([\w-]{6,})/);
            return m ? m[1] : ''
        }
    } catch (e) {}
    return ''
};
let ytErr = '';
const ytFetch = async(url, ms) => {
    const stop = new AbortController(),
    timer = setTimeout(() => stop.abort(), ms || 6000);
    try {
        const r = await fetch(url, {
            signal: stop.signal
        });
        return r.ok ? await r.json() : null
    } catch (e) {
        return null
    } finally {
        clearTimeout(timer)
    }
};
async function ytInfo(url) {
    if (ytCache.has(url))
        return ytCache.get(url);
    let info = {
        title: '',
        date: ''
    };
    const id = ytId(url);
    if (id && YT_API_KEY) {
        let j = null;
        try {
            const r = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet&id=' + encodeURIComponent(id) + '&key=' + YT_API_KEY);
            j = await r.json();
            if (!r.ok) {
                ytErr = 'API ' + r.status + '：' + ((j.error && (j.error.message || '').replace(/<[^>]+>/g, '')) || '').slice(0, 90);
                j = null
            } else if (!(j.items && j.items.length))
                ytErr = '查無這部影片（可能是私人或已刪除）'
        } catch (e) {
            ytErr = '網路連線失敗'
        }
        const sn = j && j.items && j.items[0] && j.items[0].snippet;
        if (sn) {
            const d = new Date(sn.publishedAt);
            if (!isNaN(d))
                info.date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            info.title = sn.title || ''
        }
    }
    if (!info.title) {
        for (const api of ['https://www.youtube.com/oembed?format=json&url=', 'https://noembed.com/embed?url=']) {
            const j = await ytFetch(api + encodeURIComponent(url));
            if (j && j.title) {
                info.title = j.title;
                break
            }
        }
    }
    if (info.title)
        ytCache.set(url, info);
    return info
}
const ytTitle = async url => (await ytInfo(url)).title;
/* 日期統一成 2026-05-20；看不懂的寫法（例如只有年月）維持原樣 */
const dateNorm = v => {
    v = String(v || '').trim();
    const m = /^(\d{4})\s*\D\s*(\d{1,2})\s*\D\s*(\d{1,2})\s*(?:日|号|號)?(?:[\sT].*)?$/.exec(v);
    return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') : v
};
function addMedia(t, done) {
    const names = new Map(); // 網址 → 標題
    const dates = new Map(); // 網址 → 日期（YouTube 連結會自動帶入各自的上傳日期，也可以自己改）
    const el = modal(
        {
            title: '新增' + TYPES[t.type].name,
            body: fld(
                '連結（一行一個）',
                `<textarea name="urls" rows="5" placeholder="${t.type === 'bgm' ? 'YouTube 或音檔網址' : 'YouTube 等影片網址'}"></textarea>`
            ) + fld(
                '標題（一行對應一個連結）',
                '<textarea name="titles" rows="5" wrap="off"></textarea>',
                '<span data-st>貼上 YouTube 連結會自動帶入標題，也可以自己改</span>'
            ) + fld(
                '日期（一行對應一個連結）',
                '<textarea name="dates" rows="5" wrap="off" placeholder="例如：2026-05-20（選填）"></textarea>',
                'YouTube 連結會各自帶入上傳日期；只有一行日期、卻有很多連結時，會套用到全部'
            ) + (inCol(t) ? '' : fld('劇本／活動',
            scnSel())),
            onOk: f => {
                const v = vals(f),
                u = urls(),
                lines = v.titles.split('\n'),
                dl = v.dates.split('\n');
                if (!need(u.length, '請貼上 http 開頭的連結'))
                    return false;
                if (t.type === 'bgm' && !need(u.every((_, i) => (lines[i] || '').trim()), 'BGM 每個連結都要填標題'))
                    return false;
                u.forEach(
                    (url, i) => t.items.push(
                        {
                            id: uid(),
                            url,
                            title: (lines[i] || '').trim() || TYPES[t.type].name + (u.length > 1 ? ' ' + (i + 1) : ''),
                            scn: v.scn || '',
                            date: dateNorm((dl.length === 1 && u.length > 1 ? dl[0] : dl[i] || '').trim())
                        }
                    )
                );
                done()
            }
        }
    );
    const form = el.querySelector('form'), box = form.elements.urls, out = form.elements.titles, dout = form.elements.dates, st = form.querySelector('[data-st]'), ok = form.querySelector('footer .pri');
    const urls = () => box.value.split(/\s+/).map(safeUrl).filter(Boolean);
    const fill = () => {
        const u = urls();
        out.value = u.map(x => names.get(x) || '').join('\n');
        dout.value = u.map(x => dates.get(x) || '').join('\n')
    };
    let seq = 0, timer;
    dout.addEventListener('input', () => {
        const lines = dout.value.split('\n');
        urls().forEach((u, i) => dates.set(u, lines[i] || ''))
    });
    out.addEventListener(
        'input',
        () => {
            const lines = out.value.split('\n');
            urls().forEach((u, i) => names.set(u, lines[i] || ''))
        }
    );
    box.addEventListener(
        'input',
        () => {
            clearTimeout(timer);
            const n = ++seq;
            fill();
            const todo = [...new Set(urls())].filter(u => isYt(u) && !names.get(u));
            ok.disabled = !!todo.length;
            out.readOnly = dout.readOnly = !!todo.length;
            if (!todo.length)
                return;
            st.textContent = '讀取標題與日期中…';
            timer = setTimeout(
                async() => {
                    const infos = await Promise.all(todo.map(ytInfo)),
                    got = infos.map(x => x.title);
                    if (n !== seq)
                        return;
                    todo.forEach((u, i) => {
                        if (got[i])
                            names.set(u, got[i]);
                        if (infos[i].date && !dates.get(u))
                            dates.set(u, infos[i].date)
                    });
                    fill();
                    ok.disabled = false;
                    out.readOnly = dout.readOnly = false;
                    const bad = got.filter(x => !x).length;
                    st.textContent = bad ? `有 ${bad} 個連結抓不到標題，可以自己填` : ([...dates.values()].some(Boolean) ? '標題與上傳日期已帶入，可以自己修改' : '標題已帶入，可以自己修改' + (ytErr ? '（日期沒抓到：' + ytErr + '）' : ''))
                },
                300
            )
        }
    )
}
document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-card]')) {
        e.preventDefault();
        e.target.click()
    }
});
document.addEventListener(
    'click',
    e => {
        const b = e.target.closest('[data-t]');
        if (!b)
            return;
        const a = b.dataset.t,
        k = b.dataset.k || '';
        if (b.hasAttribute('data-card') && e.target !== b && e.target.closest('a,button,summary,details,input,textarea,select'))
            return;
        if (a === 'go') {
            location.hash = b.dataset.href;
            return
        }
        const[cid, tid, id] = k.split('/');
        const c = cid && C(cid),
        t = c && tid && tabOf(cid, tid),
        x = t && t.items.find(i => i.id === id);
        const done = () => {
            save();
            render()
        };
        if (a === 'kind') {
            fk = k;
            render()
        } else
            if (a === 'cast') {
                const w = W(k);
                modal(
                    {
                        title: '選擇參加角色',
                        body: S.chars.length ? `<div class="pick castpick"><input type="text" class="cq" placeholder="打名字找角色" aria-label="打名字找角色" autocomplete="off" spellcheck="false"><div class="plist" hidden></div><p class="note csum" role="status" style="margin:0" hidden></p></div>${npcAddBox()}<div class="checks">${castChars().map(
                            c => `<label><input type="checkbox" value="${c.id}" ${(w.cast || []).includes(c.id) ? 'checked' : ''}>${esc(c.name)}${otag(c)}</label>`
                        ).join('')}</div>` : npcAddBox() + '<div class="checks"></div>',
                        onOk: f => {
                            f.querySelectorAll('input[type=checkbox]').forEach(
                                b => {
                                    if (b.dataset.npc) {
                                        if (b.checked) {
                                            const n = quickNpc(b.dataset.npc);
                                            if (n)
                                                setCast(w, n.id, true)
                                        }
                                        return
                                    }
                                    if (b.checked !== (w.cast || []).includes(b.value))
                                        setCast(w,
                                        b.value,
                                        b.checked)
                                }
                            );
                            done()
                        }
                    }
                )
            } else
                if (a === 'link') {
                    const list = k === 'all' ? S.chars : charsOf(k);
                    if (S.chars.length < 2 || !list.length) {
                        toast('請先加入角色（至少要有兩位）');
                        return
                    }
                    modal(
                        {
                            title: '從哪位角色牽線？',
                            ok: '下一步',
                            body: fld(
                                '角色',
                                `<select name="from">${list.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>`
                            ), onOk: f => {
                                relForm(vals(f).from ,
                                null,
                                k === 'all' ? '' : k)
                            }
                        }
                    )
                } else
                    if (a === 'rel')
                        relForm(cid, tid);
                    else
                        if (a === 'relDel')
                            confirmDel(() => {
                                c.relations = c.relations.filter(r => r.id !== tid);
                                done()
                            });
                        else
                            if (a === 'play')
                                play({
                                    x,
                                    mini: !!t && t.type === 'bgm'
                                });
                            else
                                if (a === 'stop') {
                                    player.remove();
                                    player = null
                                } else
                                    if (a === 'mini')
                                        b.textContent = player.classList.toggle('mini') ? '展開' : '收合';
                                    else
                                        if (a === 'add')
                                            addMedia(t, done);
                                        else
                                            if (a === 'edit')
                                                modal(
                                                    {
                                                        title: '編輯',
                                                        body: fld('標題', inp('title', x.title)) + fld('連結', inp('url', x.url)) + fld('日期', inp('date', x.date || '', '例如：2026-05-20')) + (inCol(t) ? '' : fld('劇本／活動', scnSel(x.scn))) + (t.type === 'bgm' ? fld('歌詞', ta('lyrics', x.lyrics || '', 8)) : ''),
                                                        onOk: f => {
                                                            const v = vals(f);
                                                            if (!need(safeUrl(v.url), '請填正確連結'))
                                                                return false;
                                                            if (t.type === 'bgm' && !need((v.title || '').trim(), 'BGM 一定要有標題'))
                                                                return false;
                                                            Object.assign(x, v, {
                                                                url: safeUrl(v.url)
                                                            });
                                                            done()
                                                        }
                                                    }
                                                );
                                            else
                                                if (a === 'del')
                                                    confirmDel(() => {
                                                        t.items = t.items.filter(i => i !== x);
                                                        done()
                                                    });
                                                else
                                                    if (a === 'sheet')
                                                        modal(
                                                            {
                                                                title: '編輯角色卡',
                                                                body: fld(
                                                                    '角色卡連結',
                                                                    ta('links', (t.items || []).map(l => l.title + ' ' + l.url).join('\n'), 3),
                                                                    '一行一個：名稱 空格 網址'
                                                                ) + '<div class="g2">' + STATS.map(s => fld(s, inp(s, t.stats?.[s] || ''))).join('') + '</div>',
                                                                onOk: f => {
                                                                    const v = vals(f);
                                                                    t.items = v.links.split('\n').map(
                                                                        l => {
                                                                            const m = /^(.*?)\s*(https?:\/\/\S+)/.exec(l.trim());
                                                                            return m && {
                                                                                id: uid(),
                                                                                title: m[1] || '角色卡',
                                                                                url: m[2]
                                                                            }
                                                                        }
                                                                    ).filter(Boolean);
                                                                    t.stats = Object.fromEntries(STATS.map(s =>[s,
                                                                    v[s].trim()]));
                                                                    done()
                                                                }
                                                            }
                                                        );
                                                    else
                                                        if (a === 'scn') {
                                                            const s = S.worlds.find(s => s.id === k);
                                                            modal(
                                                                {
                                                                    title: '劇本／活動',
                                                                    body: fld('名稱', inp('name', s?.name || '')) + fld('跑團日期', inp('date', s?.date || '')) + fld('紀錄（KP、同團角色、結局等）', ta('note', s?.note || '', 6)),
                                                                    onOk: f => {
                                                                        const v = vals(f);
                                                                        if (!need(v.name.trim(),
                                                                        '請填名稱'))
                                                                            return false;
                                                                        if (s)
                                                                            Object.assign(s, v);
                                                                        else
                                                                            S.worlds.push({
                                                                                id: uid(),
                                                                                ...v
                                                                            });
                                                                        done()
                                                                    }
                                                                }
                                                            )
                                                        } else
                                                            if (a === 'scnDel')
                                                                confirmDel(() => {
                                                                    S.worlds = S.worlds.filter(s => s.id !== k);
                                                                    done()
                                                                });
    }
);
const confirmDel = fn => modal({
    title: '確定刪除？',
    body: '<p>刪除後無法復原。</p>',
    ok: '刪除',
    danger: true,
    onOk: () => {
        fn()
    }
});
const LONGS = ['形象描述', '性格特徵', '思想與信念', '傷勢與傷痕', '重要之人與理由', '恐懼症與狂躁症', '意義非凡之地', '寶貴之物', '背景故事'];
const RENAME = {
    '外貌描述': '形象描述',
    '特質': '性格特徵',
    '傷口與瘋狂': '傷勢與傷痕',
    '重要之人': '重要之人與理由'
};
function cocFields() {
    return ['PL', '職業', '年齡', '性別', '出身', '居住地', '時代', '目前狀態'].map(label => ({
        id: uid(),
        label,
        long: false
    })).concat(LONGS.map(label => ({
        id: uid(),
        label,
        long: true
    })))
}
function fixFields(list) {
    if (!list.some(f => f.label === '經歷過的模組' || f.label === '外貌描述'))
        return list;
    list.forEach(f => f.label = RENAME[f.label] || f.label);
    const longs = LONGS.map(label => list.find(f => f.label === label) || {
        id: uid(),
        label,
        value: '',
        long: true
    });
    return list.filter(f => !LONGS.includes(f.label) && !(f.label === '經歷過的模組' && !f.value)).concat(longs)
}
const norm1 = norm;
norm = d => {
    const o = norm1(d);
    o.templates.forEach(t => t.fields = fixFields(t.fields));
    o.chars.forEach(c => c.fields = fixFields(c.fields));
    for (const k of ['worlds', 'worldCount', 'wAbout', 'allWorlds'])
        if (/世界|^劇本(／團)?$|^個劇本(／團)?$/.test(o.labels[k]))
            o.labels[k] = DEF_L[k];
    return o
};
const body1 = tabBody;
tabBody = (c, t, i) => body1(c, t, i) + (t.type === 'intro' && !(S.col || []).includes(c) ? `<div class="long"><div><h3>經歷過的模組</h3><div class="chips" style="margin-bottom:12px">${scnsOf(c).map(w => `<a class="chip" style="padding-left:12px" href="#w-${w.id}">${esc(w.name)}</a>`).join('') || '<span class="note">還沒有紀錄</span>'}</div>${E(`<button class="btn sm" data-mod="${c.id}">選擇劇本</button>`)}</div></div>` : '');
document.addEventListener(
    'click',
    e => {
        const b = e.target.closest('[data-mod]');
        if (!b)
            return;
        const c = C(b.dataset.mod);
        modal(
            {
                title: '經歷過的模組',
                body: (S.worlds.length ? `${wFilter()}<div class="checks wlist">${S.worlds.map(
                    w => `<label><input type="checkbox" value="${w.id}" ${(w.cast || []).includes(c.id) ? 'checked' : ''}>${esc(w.name)}</label>`
                ).join('')}</div>` : '') + fld('輸入劇本名稱', inp('name',
                ''), '清單裡沒有的話，會詢問是否新增'), onOk: f => {
                    const name = vals(f).name.trim();
                    f.querySelectorAll('input[type=checkbox]').forEach(x => setCast(W(x.value),
                    c.id,
                    x.checked));
                    const found = S.worlds.find(w => w.name.trim().toLowerCase() === name.toLowerCase());
                    if (name && found)
                        setCast(found,
                        c.id,
                        true);
                    save();
                    render();
                    if (name && !found)
                        modal(
                            {
                                title: '要新增這個劇本嗎？',
                                ok: '新增',
                                body: `<p>還沒有「${esc(name)}」。新增後會把${esc(c.name)}加進去。</p>`,
                                onOk: () => {
                                    S.worlds.push(
                                        {
                                            id: uid(),
                                            name,
                                            tagline: '',
                                            cover: '',
                                            desc: '',
                                            sections:[],
                                            paros:[],
                                            events:[],
                                            cast:[c.id]
                                        }
                                    );
                                    save();
                                    render()
                                }
                            }
                        )
                }
            }
        )
    }
);

/* ========== 立繪分類：每個角色的立繪／表情差分，只在角色頁看得到，不進圖庫 ========== */
(() => {
    /* ---------- 分類類型與預設位置（角色卡之後、圖庫之前） ---------- */
    Object.assign(TYPES, {
        sprites: {
            name: '立繪',
            label: '立繪（表情差分）',
            unique: 1
        }
    });
    Object.assign(
        I,
        {
            dots: '<circle class="f" cx="12" cy="5" r="1.8"/><circle class="f" cx="12" cy="12" r="1.8"/><circle class="f" cx="12" cy="19" r="1.8"/>'
        }
    );
    (() => {
        const g = DEF_TABS.indexOf('gallery');
        DEF_TABS.splice(g < 0 ? DEF_TABS.length : g, 0, 'sprites')
    })();
    Object.assign(NAMES, {
        Sprite: '這張立繪'
    });
    Object.assign(LIST, {
        Sprite: d => tabOf(d.p, d.t).items
    });

    /* ---------- 舊資料補上「立繪」分頁（只補一次，之後刪掉不會再長回來） ---------- */
    const norm2 = norm;
    norm = d => {
        const o = norm2(d);
        if (!o.spriteTab) {
            const put = list => {
                if (list.some(t => t.type === 'sprites'))
                    return;
                let i = list.findIndex(t => t.type === 'gallery');
                if (i < 0) {
                    const j = Math.max(list.findIndex(t => t.type === 'sheet'), list.findIndex(t => t.type === 'intro'));
                    i = j < 0 ? list.length : j + 1
                }
                list.splice(i, 0, list === o.defaultTabs ? {
                    type: 'sprites',
                    name: TYPES.sprites.name
                } : newTab('sprites'))
            };
            o.chars.forEach(c => put(c.tabs));
            if (Array.isArray(o.defaultTabs) && o.defaultTabs.length)
                put(o.defaultTabs);
            o.spriteTab = 1
        }
        return o
    };

    /* ---------- 畫面 ---------- */
    function cSprites(c, t) {
        const items = t.items,
        at = `data-p="${c.id}" data-t="${t.id}"`;
        /* 按鈕排在圖下面，樣式和圖庫相同：拖曳、設為主圖、刪除 */
        const mainBtn = s => `<button type="button" class="ib sm" data-act="spMain" ${at} data-id="${s.id}" aria-label="設為主圖" title="設為主圖">${ic('img')}</button>`;
        const card = s => `<figure class="sp" data-sid="${s.id}"><div class="spi"><img ${IM(s.img)} alt="${esc(c.name)}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="sp${t.id}" data-cap="${esc(c.name)}"></div>${E(
            `<div class="row" style="justify-content:flex-end">${ctl('Sprite', c.id, s.id, { t: t.id, edit: false, extra: mainBtn(s) })}</div>`
        )}</figure>`;
        const body = items.length ? `<div class="sps" data-sort="Sprite" ${at}>${items.map(card).join('')}</div>` : empty(
            '還沒有立繪。',
            EDIT ? `<button class="btn pri" data-act="addSprite" ${at}>${ic('img')}選擇圖片（可多選）</button>` : ''
        );
        return `${EDIT ? `<div class="dz" data-drop="sprite" ${at}>` : ''}<div class="sec-h">${H(c, t)}${E(`<button class="btn sm pri" data-act="addSprite" ${at}>${ic('plus')}上傳立繪</button>`)}</div>${E('<p class="note">這裡的圖只會顯示在角色頁，不會出現在圖庫。</p>')}${body}${EDIT ? '</div>' : ''}`
    }

    const tab0 = tabBody;
    tabBody = (c, t, i) => t.type === 'sprites' ? cSprites(c, t) : tab0(c, t, i);

    /* ---------- 上傳 ---------- */
    async function addSprites(cid, tid, fs) {
        const t = tabOf(cid, tid);
        if (!t)
            return;
        const add = [],
        r = await readMany(fs, 2400, (u, f) => add.push({
            id: uid(),
            img: u
        }), true);
        if (r.cancelled)
            return;
        if (!add.length) {
            toast('沒有可以讀取的圖片');
            return
        }
        t.items.push(...add);
        save();
        render();
        toast(r.bad ? `已加入 ${add.length} 張，${r.bad} 個檔案無法讀取` : `已加入 ${add.length} 張立繪`)
    }

    /* ---------- 三個點的選單 ---------- */
    const closeSpm = except => $$('.spm:not([hidden])', app).forEach(
        m => {
            if (m === except)
                return;
            m.hidden = true;
            m.classList.remove('up');
            const b = m.previousElementSibling;
            if (b)
                b.setAttribute('aria-expanded', 'false')
        }
    );

    Object.assign(
        A,
        {
            addSprite(d) {
                pickFiles(true, fs => addSprites(d.p, d.t, fs))
            },
            spMenu(d, b) {
                const m = b.nextElementSibling;
                if (!m)
                    return;
                const open = m.hidden;
                closeSpm(open ? m : null);
                m.hidden = !open;
                b.setAttribute('aria-expanded', String(open));
                if (open) {
                    m.classList.remove('up');
                    const r = m.getBoundingClientRect();
                    if (r.bottom > innerHeight - 8)
                        m.classList.add('up')
                }
            },
            spMain(d) {
                const c = C(d.p),
                t = tabOf(d.p, d.t),
                s = t && t.items.find(x => x.id === d.id);
                if (!c || !s)
                    return;
                if (c.avatar === s.img) {
                    closeSpm();
                    toast('這張已經是主圖片');
                    return
                }
                Object.assign(c, {
                    avatar: s.img,
                    avatarPos: '',
                    avatarArtist: '',
                    avatarLink: ''
                });
                save();
                render();
                toast('已設為主圖片')
            }
        }
    );

    document.addEventListener(
        'click',
        e => {
            if (!e.target.closest('.spw') || e.target.closest('[role=menuitem]'))
                closeSpm()
        }
    );
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape')
            closeSpm()
    });

    /* ---------- 拖圖片進來 ---------- */
    document.addEventListener(
        'drop',
        e => {
            const z = e.target.closest && e.target.closest('[data-drop="sprite"]');
            if (!EDIT || !z || !e.dataTransfer || !e.dataTransfer.files.length)
                return;
            e.preventDefault();
            z.classList.remove('dropping');
            addSprites(z.dataset.p, z.dataset.t, [...e.dataTransfer.files])
        }
    );
})();

/* ========== 角色排序：首頁和「角色」頁共用（S.site.charSort） ========== */
(() => {
    const low = s => String(s || '').normalize('NFKC').toLowerCase();
    const KEYS = [
        ['custom', '自訂（自己拖曳）'],
        ['dot', '紅點優先'],
        ['name', '名稱'],
        ['age', '年齡'],
        ['created', '建立日期'],
        ['country', '國家'],
        ['residence', '居住地'],
        ['birth', '出生地']
    ];
    const LAB = {
        age:['年齡', '年龄'],
        country:['國籍', '國家', '国籍', '国家'],
        residence:['居住地', '居住地點', '居住地点'],
        birth:['出生地', '出生地點', '出生地点', '出身']
    };
    Object.assign(I, {
        go: '<path d="M7 17 17 7M8 7h9v9"/>',
        sort: '<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>'
    });

    /* 舊角色沒有建立時間：照目前的排列順序補上固定的時間，新角色在建立時會記下當下時間 */
    const norm3 = norm;
    norm = d => {
        const o = norm3(d);
        o.chars.forEach((c, i) => {
            if (!(+c.created > 0))
                c.created = 1577836800000 + i * 60000
        });
        return o
    };

    /* 編輯時選的排序會存起來（訪客也看得到）；瀏覽時自己選的只在這次有效，不會改到資料 */
    let VIEW = null,
    OPEN = false;
    const cur = () => {
        const s = VIEW || S.site.charSort || {};
        return {
            by: KEYS.some(k => k[0] === s.by) ? s.by : 'custom',
            dir: s.dir === 'desc' ? 'desc' : 'asc'
        }
    };
    const field = (c, key) => {
        const f = (c.fields || []).find(f => LAB[key].some(l => low(f.label).replace(/\s+/g, '') === low(l)));
        return f ? String(f.value || '').trim() : ''
    };
    const CN = {
        一: 1,
        二: 2,
        兩: 2,
        两: 2,
        三: 3,
        四: 4,
        五: 5,
        六: 6,
        七: 7,
        八: 8,
        九: 9
    };
    function num(v) {
        v = low(v);
        const m = /\d+(?:\.\d+)?/.exec(v);
        if (m)
            return +m[0];
        const t = /([一二兩两三四五六七八九])?十([一二三四五六七八九])?/.exec(v);
        if (t)
            return(t[1] ? CN[t[1]] : 1) * 10 + (t[2] ? CN[t[2]] : 0);
        const o = /[一二兩两三四五六七八九]/.exec(v);
        return o ? CN[o[0]] : NaN
    }
    const empty = k => k === '' || k == null || (typeof k === 'number' && Number.isNaN(k));
    function apply(list) {
        const { by, dir } = cur();
        if (by === 'custom')
            return list;
        if (by === 'dot') /* 有紅點的排前面，其餘維持原本（自訂）順序；紅點只有編輯模式才有 */
            return list.map((c, i) => ({
                c,
                i,
                d: (window.DOTS && DOTS.has(c.id)) ? 0 : 1
            })).sort((x, y) => x.d - y.d || x.i - y.i).map(x => x.c);
        const sign = dir === 'desc' ? -1 : 1;
        const key = c => by === 'name' ? String(c.name || '').trim() : by === 'created' ? (+c.created || 0) : by === 'age' ? num(field(c, 'age')) : field(c, by);
        return list.map((c, i) => ({
            c,
            i,
            k: key(c)
        })).sort(
            (a, b) => {
                const ea = empty(a.k),
                eb = empty(b.k);
                if (ea || eb)
                    return ea === eb ? a.i - b.i : ea ? 1 : -1;
                    /* 沒填的永遠排最後 */
                const r = typeof a.k === 'number' ? a.k - b.k : String(a.k).localeCompare(String(b.k), 'zh-Hant', {
                    numeric: true,
                    sensitivity: 'base'
                });
                return r ? r * sign : a.i - b.i
            }
        ).map(x => x.c)
    }
    const canDrag = () => EDIT && cur().by === 'custom';

    function bar() {
        const { by, dir } = cur(),
        name = KEYS.find(k => k[0] === by)[1].replace(/（.*）/, '');
        return `<div class="csort"><button type="button" class="hicon" data-csort="toggle" aria-haspopup="true" aria-expanded="${OPEN}" title="排序" aria-label="排序"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/></svg></button>
 <div class="csm" role="menu"${OPEN ? '' : ' hidden'}><p class="csh">排序依據</p>${KEYS.filter(k => k[0] !== 'dot' || EDIT).map(
            ([k, l]) => `<button type="button" role="menuitemradio" aria-checked="${k === by}" data-csort="by" data-v="${k}">${l}</button>`
        ).join('')}
 <p class="csh">順序</p>${[['asc', '由小到大'], ['desc', '由大到小']].map(
            ([k, l]) => `<button type="button" role="menuitemradio" aria-checked="${by !== 'custom' && by !== 'dot' && k === dir}" data-csort="dir" data-v="${k}"${by === 'custom' || by === 'dot' ? ' disabled' : ''}>${l}</button>`
        ).join('')}
 ${EDIT ? `<p class="csn">${by === 'custom' ? '卡片上的把手可以拖曳調整位置。' : '選「自訂」就能自己拖曳調整位置。'}</p>` : ''}</div></div>`
    }

    function set(by, dir) {
        const s = {
            by,
            dir
        };
        if (EDIT) {
            S.site.charSort = s;
            VIEW = null;
            save()
        } else
            VIEW = s;
        render()
    }
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-csort]');
            if (!b) {
                if (OPEN && !e.target.closest('.csort')) {
                    OPEN = false;
                    $$('.csm', app).forEach(m => m.hidden = true);
                    $$('[data-csort=toggle]', app).forEach(x => x.setAttribute('aria-expanded', 'false'))
                }
                return
            }
            if (b.disabled)
                return;
            const k = b.dataset.csort,
            c = cur();
            if (k === 'toggle') {
                OPEN = !OPEN;
                $$('.csm', app).forEach(m => m.hidden = !OPEN);
                $$('[data-csort=toggle]', app).forEach(x => x.setAttribute('aria-expanded', String(OPEN)))
            } else
                if (k === 'by')
                    set(b.dataset.v, c.dir);
                else
                    if (k === 'dir')
                        set(c.by, b.dataset.v)
        }
    );
    document.addEventListener(
        'keydown',
        e => {
            if (e.key === 'Escape' && OPEN) {
                OPEN = false;
                $$('.csm', app).forEach(m => m.hidden = true)
            }
        }
    );

    window.CSORT = {
        bar,
        apply,
        canDrag
    };
})();
/* ========== 角色篩選：我的／別人的（角色卡的 PL 欄 vs. 設定的「我的 PL 名稱」S.site.bulkPl） ========== */
(() => {
    const low = s => String(s || '').normalize('NFKC').toLowerCase().trim();
    const names = () => String(S.site.bulkPl || '').split(/[,，、;；\n]/).map(low).filter(Boolean);
    const plOf = c => {
        const f = (c.fields || []).find(f => String(f.label || '').replace(/[.．\s　]/g, '').toUpperCase() === 'PL');
        return f ? low(f.value) : ''
    };
    /* 沒設定名稱＝不分；PL 欄空白＝看不出是誰的，算我的 */
    const isMine = (c, want = names()) => !want.length || !plOf(c) || want.some(n => plOf(c).includes(n));
    /* 編輯時選的會存起來（訪客也看得到）；瀏覽時自己選的只在這次有效 */
    let VIEW = null,
    OPEN = false;
    const rawOf = c => {
        const f = (c.fields || []).find(f => String(f.label || '').replace(/[.．\s　]/g, '').toUpperCase() === 'PL');
        return f ? String(f.value || '').trim() : ''
    };
    const cur = () => {
        const v = VIEW || S.site.charFilter;
        return v === 'others' || v === 'npc' || v === 'all' ? v : 'mine'
    };
    /* 別人的 PL 名單（不含我、不含 NPC）；取消勾選的存在 off，預設全部勾選 */
    const others = () => {
        const want = names(), seen = new Map();
        if (want.length)
            S.chars.forEach(c => {
                const r = rawOf(c);
                if (r && !isMine(c, want) && low(r) !== 'npc' && !seen.has(low(r)))
                    seen.set(low(r), r)
            });
        return [...seen]
    };
    const offSet = () => new Set((VIEW !== null ? VOFF : S.site.charFilterOff || []).map(low));
    let VOFF = [];
    function apply(list) {
        const want = names(),
        m = cur();
        if (!want.length || m === 'all')
            return list;
        if (m === 'mine')
            return list.filter(c => isMine(c, want));
        if (m === 'npc')
            return list.filter(c => !isMine(c, want) && plOf(c) === 'npc');
        const off = offSet();
        return list.filter(c => !isMine(c, want) && plOf(c) !== 'npc' && !off.has(plOf(c)))
    }
    function bar() {
        if (!names().length)
            return '';
        const m = cur(), off = offSet();
        const sub = m === 'others' ? `<div class="csub">${others().map(([k, r]) => `<label class="ck"><input type="checkbox" data-cfilt="pl" data-v="${esc(k)}"${off.has(k) ? '' : ' checked'}>${esc(r)}</label>`).join('') || '<p class="csn">目前沒有其他 PL 的角色</p>'}</div>` : '';
        return `<div class="fsort"><button type="button" class="hicon${m !== 'all' ? ' on' : ''}" data-cfilt="toggle" aria-haspopup="true" aria-expanded="${OPEN}" title="篩選" aria-label="篩選${m !== 'all' ? '（已選 1 項）' : ''}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8.5V20l-4-2v-4.5z"/></svg>${m !== 'all' ? '<small>1</small>' : ''}</button>
 <div class="fsm" role="menu"${OPEN ? '' : ' hidden'}><p class="csh">顯示哪些角色</p>${[['mine', '我的角色'], ['others', '別人的角色'], ['npc', 'NPC'], ['all', '全部']].map(
            ([k, l]) => `<button type="button" role="menuitemradio" aria-checked="${k === m}" data-cfilt="set" data-v="${k}">${l}</button>${k === 'others' ? sub : ''}`
        ).join('')}</div></div>`
    }
    const close = () => {
        OPEN = false;
        $$('.fsm', app).forEach(m => m.hidden = true);
        $$('[data-cfilt=toggle]', app).forEach(x => x.setAttribute('aria-expanded', 'false'))
    };
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-cfilt]');
            if (!b) {
                if (OPEN && !e.target.closest('.fsort'))
                    close();
                return
            }
            if (b.dataset.cfilt === 'pl') {
                const k = b.dataset.v, off = new Set(offSet());
                b.checked ? off.delete(k) : off.add(k);
                if (EDIT) {
                    S.site.charFilterOff = [...off];
                    save()
                } else {
                    VOFF = [...off];
                    VIEW = cur()
                }
                render();
                return
            }
            if (b.dataset.cfilt === 'toggle') {
                OPEN = !OPEN;
                $$('.fsm', app).forEach(m => m.hidden = !OPEN);
                $$('[data-cfilt=toggle]', app).forEach(x => x.setAttribute('aria-expanded', String(OPEN)))
            } else {
                const v = b.dataset.v;
                if (EDIT) {
                    S.site.charFilter = v;
                    VIEW = null;
                    save()
                } else {
                    if (VIEW === null)
                        VOFF = [...(S.site.charFilterOff || [])];
                    VIEW = v
                }
                OPEN = v === 'others';
                render()
            }
        }
    );
    document.addEventListener(
        'keydown',
        e => {
            if (e.key === 'Escape' && OPEN)
                close()
        }
    );
    window.CFILT = {
        bar,
        apply
    };
    window.PLMINE = {
        names,
        isMine: c => isMine(c),
        /* 我的＝''；PL 填 NPC＝'NPC'；其他人的角色＝'別人'（沒設定我的 PL 名稱時都是''） */
        tag: c => isMine(c) ? '' : (plOf(c) === 'npc' ? 'NPC' : '別人')
    };
    document.addEventListener(
        'change',
        e => {
            const t = e.target;
            if (t.dataset && t.dataset.gox !== undefined) {
                S.site.graphOthers = t.checked;
                save();
                render()
            }
        }
    );
})();
/* ========== 角色 IF 線（分支樹，只在角色頁） ========== */
TYPES.ifline = { name: 'IF 線', label: 'IF 線分支樹' };
const normIf = norm;
norm = d => {
    const o = normIf(d);
    const isNpc = c => {
        const f = (c.fields || []).find(f => String(f.label || '').replace(/[.．\s　]/g, '').toUpperCase() === 'PL');
        return !!f && String(f.value || '').normalize('NFKC').trim().toLowerCase() === 'npc'
    };
    /* IF 線預設不放：把還沒有任何分支的 IF 線分類拿掉（一次性，之後想要的自己新增）；已經有分支的不動。角色與收藏都處理 */
    [...o.chars, ...(Array.isArray(o.col) ? o.col : [])].forEach(c => {
        if (!Array.isArray(c.tabs))
            return;
        if (!c.ifOff) {
            c.ifOff = 1;
            c.ifInit = 1;
            c.tabs = c.tabs.filter(t => t.type !== 'ifline' || (t.items || []).length);
        }
        /* NPC 不需要自己的跑團影片分類（劇本頁會集中收有選該劇本的影片）；已經放了影片的不動 */
        if (!c.npcVid && isNpc(c)) {
            c.npcVid = 1;
            c.tabs = c.tabs.filter(t => t.type !== 'video' || (t.items || []).length)
        }
    });
    return o
};
/* 某條分支裡的角色版本（舊的單一版本資料會自動轉進來） */
function versIf(c, x) {
    if (!x.vers) {
        x.vers = x.vname || x.vimg || x.vsummary || x.vfields ? [{ id: x.id + 'v', cid: c.id, title: x.vname || '', img: x.vimg || '', imgArtist: x.vimgArtist || '', imgLink: x.vimgLink || '', summary: x.vsummary || '', fields: x.vfields || '' }] : [];
        ['vname', 'vimg', 'vimgArtist', 'vimgLink', 'vsummary', 'vfields'].forEach(k => delete x[k])
    }
    return x.vers.filter(v => C(v.cid))
}
function cIf(c, t) {
    const narrow = innerWidth < 600, straight = t.line === 'straight', nodes = [];
    const NW = 176, NH = narrow ? 56 : 62, GX = 46, RH = narrow ? 68 : 78, IN = 26, W1 = Math.max(260, Math.min(innerWidth, 600) - 32);
    let leaf = 0, max = 0, row = 0;
    const build = (x, depth) => {
        const n = { x, depth, row: row++ };
        n.kids = depth < 12 ? t.items.filter(k => (t.items.some(p => p.id === k.parent) ? k.parent : '') === (x ? x.id : '')).map(k => build(k, depth + 1)) : [];
        n.y = n.kids.length ? (n.kids[0].y + n.kids[n.kids.length - 1].y) / 2 : leaf++;
        max = Math.max(max, depth);
        nodes.push(n);
        return n
    };
    build(null, 0);
    nodes.sort((a, b) => a.row - b.row);
    const X = n => narrow ? n.depth * IN : n.depth * (NW + GX), Y = n => (narrow ? n.row : n.y) * RH;
    const Wt = narrow ? W1 : (max + 1) * (NW + GX) - GX, Ht = (narrow ? row : Math.max(1, leaf)) * RH - (RH - NH);
    const paths = nodes.flatMap(n => n.kids.map(k => {
        const sw = Math.max(1.4, 4.5 - n.depth * 1.2);
        let d;
        if (narrow)
            d = `M${X(n) + 14} ${Y(n) + NH}V${Y(k) + NH / 2 - 12}Q${X(n) + 14} ${Y(k) + NH / 2} ${X(n) + 26} ${Y(k) + NH / 2}H${X(k)}`;
        else {
            const a = X(n) + NW - 2, b = Y(n) + NH / 2, e = X(k) + 2, f = Y(k) + NH / 2, m = a + (e - a) * .55;
            d = `M${a} ${b}${straight ? `H${m}V${f}H${e}` : `C${m} ${b} ${m} ${f} ${e} ${f}`}`
        }
        return `<path class="pbr" stroke-width="${sw}" d="${d}"/>`
    })).join('');
    const boxes = nodes.map(n => {
        const st = `style="left:${X(n)}px;top:${Y(n)}px;width:${narrow ? Wt - X(n) : NW}px;height:${NH}px"`;
        if (!n.x)
            return `<div class="pn root" ${st}><b>本篇</b><small>${esc(c.name)}</small></div>`;
        const cs = versIf(c, n.x).map(v => C(v.cid));
        return `<a class="pn" href="#c-${c.id}-${t.id}-${n.x.id}" ${st} title="${esc(n.x.desc || '')}"><b>${esc(n.x.title)}</b><small>${mav(cs)}${cs.length ? cs.length + ' 位角色' : '尚無版本'}${n.kids.length ? ` · ${n.kids.length} 分支` : ''}</small></a>`
    }).join('');
    return `<div class="sec-h"><h2>${esc(t.name)}</h2>${E(`<div class="row">${narrow ? '' : `<button class="btn sm" data-act="ifLine" data-c="${c.id}" data-t="${t.id}">${straight ? '改成曲線' : '改成直線'}</button>`}<button class="btn sm pri" data-act="ifOpen" data-c="${c.id}" data-t="${t.id}">${ic('plus')}新增分支</button></div>`)}</div>${t.items.length ? `<div class="pscroll"><div class="ptree" style="width:${Wt}px;height:${Ht}px"><svg width="${Wt}" height="${Ht}">${paths}</svg>${boxes}</div></div>` : empty('還沒有 IF 線。')}`
}
const tabIf = tabBody;
tabBody = (c, t, i) => t.type === 'ifline' ? cIf(c, t) : tabIf(c, t, i);
A.ifLine = d => {
    const t = tabOf(d.c, d.t);
    t.line = t.line === 'straight' ? 'curve' : 'straight';
    save();
    render()
};
/* 分支整頁 */
function pageIf(c, t, x) {
    const base = `c-${c.id}-${t.id}`, anc = [], ids = `data-c="${c.id}" data-t="${t.id}" data-id="${x.id}"`;
    for (let q = t.items.find(i => i.id === x.parent); q && !anc.includes(q); q = t.items.find(i => i.id === q.parent))
        anc.unshift(q);
    const kids = t.items.filter(i => i.parent === x.id);
    const xpic = (k, cls, name) => x[k] ? `<div class="${cls}"><img ${IM(x[k])} alt="${esc(name)}" data-zoom data-group="if${x.id}" data-cap="${esc(capA(name, x[k + 'Artist']))}">${credit(x[k + 'Artist'], x[k + 'Link'])}</div>` : '';
    const vers = versIf(c, x);
    const cards = vers.map(v => {
        const o = C(v.cid), name = v.title || o.name;
        const rows = String(v.fields || '').split('\n').filter(l => l.trim()).map(l => {
            const i = l.search(/[:：]/);
            return i < 0 ? `<dt></dt><dd>${esc(l)}</dd>` : `<dt>${esc(l.slice(0, i))}</dt><dd>${esc(l.slice(i + 1))}</dd>`
        }).join('');
        return `<article class="pv">${v.img ? `<div class="im"><img ${IM(v.img)} alt="${esc(name)}" data-zoom data-group="if${x.id}" data-cap="${esc(capA(name, v.imgArtist))}">${credit(v.imgArtist, v.imgLink)}</div>` : ''}<div class="b"><a class="who" href="#c-${o.id}"><span>${pic(o.avatar, o.name)}</span>${esc(o.name)}</a><h3>${esc(name)}</h3>${v.summary ? `<div class="prose">${fmt(v.summary)}</div>` : ''}${rows ? `<dl class="kv">${rows}</dl>` : ''}${E(`<div class="row" style="justify-content:flex-end"><button class="ib sm" data-act="ifVer" ${ids} data-v="${v.id}" aria-label="編輯版本">${ic('edit')}</button><button class="ib sm" data-act="ifVerDel" ${ids} data-v="${v.id}" aria-label="移除版本">${ic('trash')}</button></div>`)}</div></article>`
    }).join('');
    return `<section class="band phead"><a class="back" href="#${base}" style="color:var(--mut)">${ic('back')}回到 ${esc(c.name)} 的${esc(t.name)}</a>
<div class="pathline"><a href="#${base}">本篇</a>${anc.map(a => `<span>›</span><a href="#${base}-${a.id}">${esc(a.title)}</a>`).join('')}<span>›</span><b>${esc(x.title)}</b></div>
<h1>${esc(x.title)}</h1>${x.desc ? `<p class="lead2">${esc(x.desc)}</p>` : ''}
${E(`<div class="row" style="margin-top:20px"><button class="btn sm" data-act="ifOpen" ${ids}>${ic('edit')}編輯分支</button><button class="btn sm" data-act="ifDel" ${ids}>${ic('trash')}刪除分支</button></div>`)}</section>
${x.cover ? `<div class="band" style="padding-top:8px;padding-bottom:8px">${xpic('cover', 'pcover', x.title)}</div>` : ''}
${x.body ? `<section class="band" style="padding-bottom:0"><div class="prose lead">${fmtA(x.body)}</div></section>` : ''}
<section class="band"><div class="sec-h"><h2>這條線的角色版本</h2>${E(`<button class="btn sm pri" data-act="ifVer" ${ids}>${ic('plus')}加入角色版本</button>`)}</div>
${cards ? `<div class="pvs">${cards}</div>` : empty('還沒有角色版本。')}</section>
<section class="band" style="padding-top:0"><div class="sec-h"><h2>再延伸出去的分支</h2>${E(`<button class="btn sm pri" data-act="ifOpen" data-c="${c.id}" data-t="${t.id}" data-parent="${x.id}">${ic('plus')}新增分支</button>`)}</div>
${kids.length ? `<div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${kids.map(k => `<a class="kcard" href="#${base}-${k.id}"><b>${esc(k.title)}</b>${k.desc ? `<p>${esc(k.desc)}</p>` : ''}${mav(versIf(c, k).map(v => C(v.cid)))}</a>`).join('')}</div>` : empty('還沒有延伸分支。')}</section>`
}
const charIf = vChar;
vChar = (c, tab, item) => {
    const t = c.tabs.find(t => t.id === tab && t.type === 'ifline'), x = t && t.items.find(i => i.id === item);
    return x ? pageIf(c, t, x) : charIf(c, tab, item)
};
A.ifOpen = d => {
    const t = tabOf(d.c, d.t), x = t.items.find(i => i.id === d.id), cur = x ? x.parent : d.parent || '';
    const under = i => { for (let q = i, n = 0; q && n < 50; q = t.items.find(a => a.id === q.parent), n++) if (q === x) return true; return false };
    modal({
        title: x ? '編輯分支' : '新增 IF 分支',
        wide: true,
        body: fld('分支名稱', inp('title', x?.title || '')) + fld('從哪裡長出來', `<select name="parent"><option value="">本篇</option>${t.items.filter(i => !x || !under(i)).map(i => `<option value="${i.id}" ${cur === i.id ? 'selected' : ''}>${esc(i.title)}</option>`).join('')}</select>`) + fld('一句話說明', inp('desc', x?.desc || '', '這條線和本篇有什麼不同')) + fldD('分支圖片', imgFA('cover', x?.cover, 2000, x)) + fld('詳細設定', ta('body', x?.body || '', 8), MDHINT),
        onOk: f => {
            const v = vals(f);
            if (!need(v.title, '請填寫分支名稱'))
                return false;
            const n = { title: v.title.trim(), parent: v.parent, desc: v.desc.trim(), cover: v.cover, body: v.body, ...artOf(v, 'cover') };
            if (x)
                Object.assign(x, n);
            else
                t.items.push({ id: uid(), ...n });
            save();
            render()
        }
    })
};
A.ifVer = d => {
    const x = tabOf(d.c, d.t).items.find(i => i.id === d.id), vers = versIf(C(d.c), x), v0 = vers.find(v => v.id === d.v);
    /* 收藏作品裡的角色，只能選同一部作品的角色；TRPG 角色不列出來 */
    const me = (S.col || []).find(y => y.id === d.c), pool = me ? S.col.filter(y => y.of && y.of === (me.of || me.id)) : S.chars;
    const others = pool.filter(o => o === C(v0?.cid) || !vers.some(v => v.cid === o.id)).sort((a, b) => (b.id === d.c) - (a.id === d.c));
    if (!others.length)
        return toast('所有角色都已經在這個分支了');
    modal({
        title: v0 ? '編輯角色版本' : '加入角色版本',
        body: fld('角色', `<select name="cid">${others.map(o => `<option value="${o.id}" ${v0?.cid === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`) + fld('這個版本的名字或身分', inp('title', v0?.title || '', '留空就用角色名字')) + fldD('圖片', imgFA('img', v0?.img, 1800, v0)) + fld('簡介', ta('summary', v0?.summary || '', 4)) + fld('不同的設定', ta('fields', v0?.fields || '', 4, '每行一項，例如\n職業：高中生\n年齡：17')),
        onOk: f => {
            const v = vals(f), n = { cid: v.cid, title: v.title.trim(), img: v.img, summary: v.summary, fields: v.fields, ...artOf(v, 'img') };
            if (v0)
                Object.assign(v0, n);
            else
                x.vers.push({ id: uid(), ...n });
            save();
            render()
        }
    })
};
A.ifVerDel = d => {
    const x = tabOf(d.c, d.t).items.find(i => i.id === d.id);
    confirmBox('從這個分支移除這個版本？', '角色本身會保留。', () => {
        x.vers = x.vers.filter(v => v.id !== d.v);
        save();
        render()
    })
};
A.ifDel = d => {
    const t = tabOf(d.c, d.t), x = t.items.find(i => i.id === d.id);
    confirmBox('刪除這個分支？', '底下的延伸分支會接到上一層。', () => {
        t.items.forEach(i => { if (i.parent === x.id) i.parent = x.parent });
        t.items.splice(t.items.indexOf(x), 1);
        save();
        go(`c-${d.c}-${d.t}`);
        render()
    })
};
/* 收藏的批量新增圖片：左上繪師、右上日期、左下繪師連結、右下分級 */
document.head.insertAdjacentHTML('beforeend', '<style>.ball.ballc{grid-template-columns:repeat(2,minmax(0,1fr))}.ball.ballc .note,.ball.ballc .btn{grid-column:1/-1}.ball.ballc .btn{justify-self:end}.ballc .rsel{min-height:40px;width:100%}</style>');
/* 觀看模式隱藏拖曳把手 */
document.head.insertAdjacentHTML('beforeend', '<style>#app.noedit .grip{visibility:hidden}#app.noedit [data-sort=Tf] .grip{visibility:visible}</style>');
const renderGrip = render;
render = function () {
    app.classList.toggle('noedit', !EDIT);
    renderGrip()
};

/* 圖庫的圖設為角色主圖 */
A.galAvatar = d => {
    const c = C(d.c), g = tabOf(d.p, d.t)?.items.find(x => x.id === d.id);
    if (!c || !g)
        return;
    const set = () => {
        c.avatar = g.img;
        delete c.avatarPos;
        c.avatarArtist = g.artist || '';
        c.avatarLink = safeUrl(g.link);
        save();
        render();
        toast('已設為主圖')
    };
    if (!c.avatar)
        return set();
    confirmBox('換成這張當主圖？', '原本的主圖會被換掉；如果它沒有放在圖庫裡，請先另外保存。', set, '更換')
};

/* ========== 清掉重複的空白分頁（只刪沒有內容的，每個角色做一次） ========== */
const normDup = norm;
norm = d => {
    const o = normDup(d);
    const full = t => (t.items || []).length || t.stats || String(t.body || '').trim();
    o.chars.forEach(c => {
        if (c.dupFixed)
            return;
        c.dupFixed = 1;
        c.tabs = c.tabs.filter((t, i) => full(t) || !c.tabs.some((x, j) => j !== i && x.type === t.type && (
            TYPES[t.type]?.unique ? full(x) || j < i :
            full(x) ? x.name === t.name || t.name === TYPES[t.type]?.name : x.name === t.name && j < i)))
    });
    return o
};
