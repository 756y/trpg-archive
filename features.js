/* 角色卡、影片、播放器、立繪、排序篩選、多選、垃圾桶（接在 editor.js 後面載入） */
'use strict';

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
})))).concat(S.worlds.flatMap(w => wTabs(w).filter(t => t.type === type).flatMap(t => t.items.map(x => ({ c: w, t, x, w: 1 })))));
const scnName = id => S.worlds.find(s => s.id === id)?.name || '';
const scnSel = v => `<select name="scn"><option value="">未指定</option>${S.worlds.map(s => `<option value="${s.id}" ${s.id === v ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
const acts = (o, more = '') => E(
    `<span><button class="ib sm" data-t="edit" data-k="${o.c.id}/${o.t.id}/${o.x.id}" aria-label="編輯">${ic('edit')}</button><button class="ib sm" data-t="del" data-k="${o.c.id}/${o.t.id}/${o.x.id}" aria-label="刪除">${ic('trash')}</button></span>`
);
/* 角色／劇本名稱：卡片與清單都用同一種純文字連結，角色連到該角色的同一個分頁（圖庫、影片、BGM、文字） */
const metaLinks = (type, o, who) => {
    /* 和圖庫同一個邏輯：ft. 列出「擁有者 + 勾選的角色」，在角色頁排除正在看的這位；劇本頁就是全部列出 */
    const ctx = o.w || R.v === 'world' || (R.v === 'char' && who),
    self = R.v === 'char' ? R.id : '',
    seen = new Set(self ? [self] : []),
    ft = [];
    if (ctx)
        [o.w ? null : o.c, ...(o.x.with || []).map(id => C(id))].forEach(x => {
            if (x && !seen.has(x.id)) {
                seen.add(x.id);
                ft.push(x)
            }
        });
    return [
        !ctx && who && !o.w ? `<a class="mt" href="#c-${o.c.id}-${o.t.id}">${esc(o.c.name)}</a>` : '',
        ft.length ? 'ft. ' + ft.map(x => `<a class="mt" href="#c-${x.id}${x === o.c ? '-' + o.t.id : ''}">${esc(x.name)}</a>`).join('、') : '',
        o.x.scn && scnName(o.x.scn) && !(R.v === 'world' && R.id === o.x.scn) ? `<a class="mt" href="#w-${o.x.scn}">${esc(scnName(o.x.scn))}</a>` : ''
    ].filter(Boolean).join('・')
};
const ytPlay = id => `<div class="ytp" data-yt="${id}" role="button" tabindex="0" aria-label="播放影片"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async"><i aria-hidden="true"></i></div>`;
document.head.insertAdjacentHTML('beforeend', '<style>.ytp{position:relative;aspect-ratio:16/9;background:#000;cursor:pointer;overflow:hidden}.ytp img{width:100%;height:100%;object-fit:cover;display:block}.ytp i{position:absolute;left:50%;top:50%;width:56px;height:40px;margin:-20px 0 0 -28px;border-radius:12px;background:rgba(0,0,0,.65)}.ytp i::after{content:"";position:absolute;left:23px;top:11px;border-left:16px solid #fff;border-top:9px solid transparent;border-bottom:9px solid transparent}.ytp:hover i,.ytp:focus-visible i{background:#e00}.ytp iframe{position:absolute;inset:0;width:100%;height:100%}.ib.on{color:var(--ac)}</style>');
const ytGo = z => { if (z && !z.querySelector('iframe')) z.innerHTML = frame(z.dataset.yt, '100%', 1) };
document.addEventListener('click', e => ytGo(e.target.closest('.ytp')));
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.ytp')) { e.preventDefault(); ytGo(e.target) } });
const coverBtn = (type, o) => {
    if (!EDIT || type !== 'video' || R.v !== 'world' || !yt(o.x.url))
        return '';
    const on = W(R.id)?.coverVid === o.x.id, t = on ? '目前的劇本封面（再按一次改回自動）' : '設為劇本封面';
    return `<button type="button" class="ib sm${on ? ' on' : ''}" data-act="wCoverVid" data-w="${R.id}" data-id="${o.x.id}" aria-pressed="${on}" aria-label="${t}" title="${t}">${ic('img')}</button>`
};
function card(type, o, who) {
    const x = o.x,
    sub = metaLinks(type, o, who),
    href = o.w ? '#w-' + o.c.id + '-media' : `#c-${o.c.id}-${o.t.id}`;
    let media = '', title = x.title || x.note || '';
    if (type === 'video')
        media = yt(x.url) ? ytPlay(yt(x.url)) : '';
    if (type === 'gallery')
        media = nwImg(x, `<img ${IM(x.img)} alt="${esc(title)}" data-zoom data-group="lib" data-href="${href}" data-cap="${esc(title || o.c.name)}" loading="lazy" decoding="async" style="width:100%;height:auto;display:block">`);
    if (type === 'bgm' && yt(x.url))
        media = `<img src="https://i.ytimg.com/vi/${yt(x.url)}/hqdefault.jpg" alt="" loading="lazy" decoding="async" style="width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block;cursor:pointer">`;
    if (type === 'bgm' && !title)
        title = 'BGM';
    const tl = type === 'video' && x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(title);
    const ca = type === 'articles' ? ` data-t="go" data-card tabindex="0" data-href="#c-${o.c.id}-${o.t.id}-${x.id}"`
        : type === 'bgm' ? ` data-t="play" data-card tabindex="0" data-k="${o.c.id}/${o.t.id}/${x.id}"` : '';
    const link = type === 'gallery' && (o.w || R.v === 'world') ? credit(x.artist, x.link) + E(ctl('Gal', o.c.id, x.id, { t: o.t.id, grip: false })) : coverBtn(type, o);
    return `<div class="pv${type === 'gallery' ? ' gl' : ''}${ca ? ' clk' : ''}"${ca}${R.v === 'library' || type === 'articles' ? '' : ` data-sk="${o.c.id}/${o.t.id}/${x.id}"`}>${media}<div class="b">${title ? `<h3>${tl}</h3>` : ''}${sub ? `<div class="mtl">${sub}</div>` : ''}${x.lyrics ? `<details><summary>歌詞</summary><div class="prose">${md(x.lyrics)}</div></details>` : ''}<div class="row pact">${link}${type === 'video' || type === 'bgm' ? acts(o) : ''}</div></div></div>`
}
const grid = (h, msg) => h ? `<div class="pvs">${h}</div>` : empty(msg);
function sharedMedia(c, t) {
    const first = c.tabs.find(x => x.type === t.type);
    if (!first || first.id !== t.id)
        return [];
    const out = [];
    S.worlds.forEach(o => wTabs(o).forEach(x => {
        if (x.type === t.type)
            x.items.forEach(g => {
                if ((g.with || []).includes(c.id))
                    out.push({ c: o, t: x, x: g, w: 1 })
            })
    }));
    S.chars.forEach(o => {
        if (o.id !== c.id)
            o.tabs.forEach(x => {
                if (x.type === t.type)
                    x.items.forEach(g => {
                        if ((g.with || []).includes(c.id))
                            out.push({ c: o, t: x, x: g })
                    })
            })
    });
    return out
}
function cMedia(c, t) {
    return `<div class="sec-h">${H(c, t)}${E(
        `<button class="btn sm pri" data-t="add" data-k="${c.id}/${t.id}">${ic('plus')}新增（可一次貼多個連結）</button>`
    )}</div>${grid(t.items.map(x => card(t.type, {
        c,
        t,
        x
    })).concat(sharedMedia(c, t).map(o => card(t.type, o, 1))).join(''), '這裡還沒有內容。')}`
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
        th = x.rate ? `<div class="ph"><span>${esc(first(o.c.name))}</span></div>` : `<img ${IM(x.img)} alt="${esc(title)}" data-zoom data-group="lib" data-href="${o.w ? '#w-' + o.c.id + '-media' : `#c-${o.c.id}-${o.t.id}`}" data-cap="${esc(title || o.c.name)}" loading="lazy" decoding="async">`;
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
    if (type === 'gallery' && (o.w || R.v === 'world'))
        link = E(ctl('Gal', o.c.id, x.id, { t: o.t.id, grip: false }));
    else
        link = coverBtn(type, o);
    const ca = type === 'articles' ? ` data-t="go" data-card tabindex="0" data-href="#c-${o.c.id}-${o.t.id}-${x.id}"`
        : type === 'bgm' ? ` data-t="play" data-card tabindex="0" data-k="${o.c.id}/${o.t.id}/${x.id}"` : '';
    return `<div class="lrow li${ca ? ' clk' : ''}"${ca}${R.v === 'library' || type === 'articles' ? '' : ` data-sk="${o.c.id}/${o.t.id}/${x.id}"`}><span class="th w sq">${th}</span><span class="t"><b>${type === 'video' && x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(title)}</a>` : esc(type === 'bgm' ? title || 'BGM' : title)}</b><small>${sub}</small></span><span class="la">${link}${type === 'video' || type === 'bgm' ? acts(o) : ''}</span></div>`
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
    const item = r => `<li class="stl-i"><div class="stl-a">${r.w && wCover(r.w) ? `<a class="stl-c" href="#w-${r.w.id}"><img src="${esc(U(wCover(r.w)))}" alt="" loading="lazy"></a>` : ''}<span class="stl-t"><small>${r.raw ? esc(r.raw) : '未填日期'}${r.kp ? ' · KP：' + esc(r.kp) : ''}</small><b>${r.w ? `<a href="#w-${r.w.id}">${esc(r.name)}</a>` : esc(r.name)}</b><em>${r.cs.map(c => `<a href="#c-${c.id}">${esc(c.name)}</a>${window.PLMINE && PLMINE.tag(c) ? `<small>（${esc(PLMINE.tag(c))}）</small>` : ''}`).join('、')}</em></span></div></li>`;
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
/* ---------- 劇本的「收藏」：圖片／故事／影片／BGM 分類，劇本自己存的 + 角色那邊選了這個劇本的 ---------- */
const WKIND_MSG = {
    gallery: '還沒有圖片。可以直接新增劇本自己的圖片，角色圖庫裡選了這個劇本的圖也會收在這裡。',
    articles: '還沒有故事。在角色的故事分頁選這個劇本，就會收在這裡。',
    video: '還沒有影片。可以直接新增劇本自己的影片，角色的跑團影片選了這個劇本也會收在這裡。',
    bgm: '還沒有 BGM。可以直接新增劇本自己的 BGM，角色的 BGM 選了這個劇本也會收在這裡。'
};
let wmk = 'gallery';
const wItems = (w, k) => all(k).filter(o => o.x.scn === w.id || (o.w && o.c === w));
const wMediaCount = w => Object.keys(KIND).reduce((n, k) => n + wItems(w, k).length, 0);
/* 封面：手動選的影片 > 上傳的封面圖 > 劇本連結的 YouTube > 第一支影片（劇本自己的先，再來是角色那邊選了這個劇本的） */
const ytThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const wVideos = w => { const v = wItems(w, 'video').filter(o => yt(o.x.url)); return v.filter(o => o.w).concat(v.filter(o => !o.w)) };
function wCoverInfo(w) {
    const vids = wVideos(w), pick = w.coverVid && vids.find(o => o.x.id === w.coverVid);
    if (pick)
        return { src: ytThumb(yt(pick.x.url)), vid: true };
    if (w.cover)
        return { src: w.cover };
    const id = yt(w.url) || (vids[0] && yt(vids[0].x.url));
    return id ? { src: ytThumb(id), vid: true } : { src: '' }
}
const wCover = w => wCoverInfo(w).src;
const withCover = w => { const c = wCoverInfo(w); return c.src === w.cover || !c.src ? w : Object.assign({}, w, { cover: c.src, coverPos: '' }) };
function wMedia(w) {
    const key = 'wm-' + wmk,
    list = wItems(w, wmk),
    tab = WT.some(([type]) => type === wmk) ? wTab(w, wmk) : null,
    add = !tab ? '' : E(wmk === 'gallery'
        ? `<button class="btn sm" data-act="addGal" data-p="${w.id}" data-t="${tab.id}">${ic('plus')}新增一張</button><button class="btn sm pri" data-act="batchGal" data-p="${w.id}" data-t="${tab.id}">${ic('img')}批量上傳</button>`
        : `<button class="btn sm pri" data-t="add" data-k="${w.id}/${tab.id}">${ic('plus')}新增（可一次貼多個連結）</button>`);
    const chips = Object.entries(KIND).map(([k, n]) => {
        const c = wItems(w, k).length;
        return `<button data-t="wkind" data-k="${k}" class="${k === wmk ? 'on' : ''}">${n}${c ? ' ' + c : ''}</button>`
    }).join('');
    const body = !list.length ? empty(WKIND_MSG[wmk])
        : lay(key) === 'list' ? `<div class="lrows lib" data-colgrid="${key}"${colsStyle(key)}>${list.map(o => libRow(wmk, o)).join('')}</div>`
        : `<div class="pvs lib" data-colgrid="${key}">${list.map((o, n) => card(wmk, o, !o.w).replace('<div class="pv', `<div data-n="${n}" class="pv`)).join('')}</div>`;
    const dz = EDIT && wmk === 'gallery' && tab ? `<div class="dz" data-drop="gal" data-p="${w.id}" data-t="${tab.id}">` : '';
    return `${dz}<div class="sec-h phead"><h2>${ed('label:wMedia', L('wMedia'))}</h2><div class="row">${add}</div><div class="row vbar">${layBar(key)}</div></div><div class="fchips">${chips}</div>${dz ? '<p class="note">可以一次選很多張，也可以直接把圖片拖進這一區。</p>' : ''}${body}${dz ? '</div>' : ''}`
}
/* 劇本自己的圖片：預設就是這個劇本；ft. 的角色會同步出現在他們的圖庫，也會出現在作品集 */
function wGalForm(wid, tid, gid) {
    const t = tabOf(wid, tid),
    g = gid ? t.items.find(x => x.id === gid) : null;
    modal(
        {
            title: g ? '編輯圖片' : '新增圖片',
            body: fldD('圖片', imgF('img', g?.img, 2400)) + '<div class="g2">' + fld('繪師', inp('artist', g?.artist || '')) + fldD('日期', typeof dtField === 'function' ? dtField('date', g?.date || '', '例如：2026-05') : inp('date', g?.date || '', '例如：2026-05')) + '</div>' + fld('繪師連結', inp('link', g?.link || '', 'https://…'), '會顯示在圖片下方') + fld('標題／備註', inp('note', g?.note || '', '例如：開場的港口、團員合照')) + fldD('ft. 角色（跑過這個本的角色、NPC）', charPick(g?.with, wid), '勾選後，這張圖也會出現在他們的圖庫裡') + rField(g?.rate),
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
                    scn: wid,
                    rate: RATES[v.rate] ? v.rate : ''
                };
                if (v.link.trim() && !d.link) {
                    toast('連結需以 http:// 或 https:// 開頭');
                    return false
                }
                if (g)
                    Object.assign(g, d);
                else
                    t.items.unshift({ id: uid(), ...d });
                save();
                render()
            }
        }
    )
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
/* 展開／收合都用單純的箭頭（只有 V 形，沒有中間那一根）：收合時顯示向上（點了展開），展開時顯示向下（點了收合） */
Object.assign(I, { down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>' });
const mpBtn = mini => `<button type="button" class="ib sm" data-t="mini" aria-label="${mini ? '展開' : '收合'}" title="${mini ? '展開' : '收合'}">${ic(mini ? 'up' : 'down')}</button>`;
/* ---------- 小播放器：左上角拖曳縮放、收合後顯示聲音條 ---------- */
let player, pw = 300;
document.head.insertAdjacentHTML(
    'beforeend',
    `<style>
.mp{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px) + var(--lift,0px));transition:bottom .25s ease;z-index:50;width:min(var(--w),calc(100vw - 24px));background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px}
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
    player.innerHTML = `<button type="button" class="mp-grip" aria-label="拖曳調整播放器大小（也可用方向鍵）" title="拖曳調整大小"></button><div class="mp-h"><span class="mp-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>${esc(x.title)}</b>${mpBtn(!!o.mini)}<button class="ib sm" data-t="stop" aria-label="關閉">${ic('x')}</button></div><div data-body>${id ? frame(id, 'auto;aspect-ratio:16/9', 1).replace('?autoplay=1', '?autoplay=1&enablejsapi=1') : `<audio src="${esc(x.url)}" controls autoplay loop></audio>`}</div>`;
    const au = player.querySelector('audio'), fr = player.querySelector('iframe'), box = player, grip = player.querySelector('.mp-grip');
    mpLiftSoon();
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
/* 進入編輯模式（或跳出多選工具列等固定在畫面底部的面板）時，播放器自動往上移到面板上方；面板收起來就回到原位 */
let mpRaf = 0;
function mpLift() {
    mpRaf = 0;
    if (!player)
        return;
    const w = player.offsetWidth, L = innerWidth - 12 - w, R = innerWidth - 12;
    let top = innerHeight;
    const seen = new Set([...document.querySelectorAll('body > *'), ...document.querySelectorAll('#app > *, #app > * > *')]);
    seen.forEach(el => {
        if (el === player || player.contains(el) || el.contains(player) || el.tagName === 'SCRIPT' || el.tagName === 'STYLE')
            return;
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none' && !el.children.length)
            return;
        const r = el.getBoundingClientRect();
        /* 只管貼在畫面底部、不是整頁蓋板、而且跟播放器左右有重疊的 */
        if (r.height < 8 || r.width < 8 || r.bottom < innerHeight - 4 || r.top < innerHeight * .4 || r.right <= L || r.left >= R)
            return;
        top = Math.min(top, r.top)
    });
    player.style.setProperty('--lift', Math.max(0, Math.round(innerHeight - top - 4)) + 'px')
}
function mpLiftSoon() {
    if (!mpRaf)
        mpRaf = requestAnimationFrame(mpLift)
}
new MutationObserver(ms => {
    if (player && ms.some(m => !player.contains(m.target)))
        mpLiftSoon()
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
addEventListener('resize', mpLiftSoon);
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
            ) + (inCol(t) ? '' : (isWTab(t) ? '' : fld('劇本／活動',
            scnSel())) + fldD(isWTab(t) ? 'ft. 角色（跑過這個本的角色、NPC；不勾就只屬於劇本）' : 'ft. 角色（可不選）', charPick([], tabOwner(t).id), '勾選後，這些內容也會出現在他們的分頁裡，兩邊都可以編輯')),
            onOk: f => {
                const v = vals(f),
                u = urls(),
                lines = v.titles.split('\n'),
                dl = v.dates.split('\n');
                if (!need(u.length, '請貼上 http 開頭的連結'))
                    return false;
                if (t.type === 'bgm' && !need(u.every((_, i) => (lines[i] || '').trim()), 'BGM 每個連結都要填標題'))
                    return false;
                const ft = inCol(t) ? null : pickedSave(f);
                u.forEach(
                    (url, i) => t.items.push(
                        {
                            id: uid(),
                            ...(ft ? { with: ft } : {}),
                            url,
                            title: (lines[i] || '').trim() || TYPES[t.type].name + (u.length > 1 ? ' ' + (i + 1) : ''),
                            scn: v.scn || (isWTab(t) ? S.worlds.find(w => w.tabs.includes(t)).id : ''),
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
        const c = cid && (C(cid) || W(cid)),
        t = c && tid && tabOf(cid, tid),
        x = t && t.items.find(i => i.id === id);
        const done = () => {
            save();
            render()
        };
        if (a === 'wkind') {
            wmk = k;
            render();
            return
        }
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
                                        b.outerHTML = mpBtn(player.classList.toggle('mini'));
                                    else
                                        if (a === 'add')
                                            addMedia(t, done);
                                        else
                                            if (a === 'edit')
                                                modal(
                                                    {
                                                        title: '編輯',
                                                        body: fld('標題', inp('title', x.title)) + fld('連結', inp('url', x.url)) + fld('日期', inp('date', x.date || '', '例如：2026-05-20')) + (inCol(t) ? '' : (isWTab(t) ? '' : fld('劇本／活動', scnSel(x.scn))) + fldD(isWTab(t) ? 'ft. 角色（不勾就只屬於劇本）' : 'ft. 角色（可不選）', charPick(x.with, c.id), '勾選後，也會出現在他們的分頁裡，兩邊都可以編輯')) + (t.type === 'bgm' ? fld('歌詞', ta('lyrics', x.lyrics || '', 8)) : ''),
                                                        onOk: f => {
                                                            const v = vals(f);
                                                            if (!need(safeUrl(v.url), '請填正確連結'))
                                                                return false;
                                                            if (t.type === 'bgm' && !need((v.title || '').trim(), 'BGM 一定要有標題'))
                                                                return false;
                                                            Object.assign(x, v, {
                                                                url: safeUrl(v.url)
                                                            });
                                                            if (!inCol(t))
                                                                x.with = pickedSave(f);
                                                            done()
                                                        }
                                                    }
                                                );
                                            else
                                                if (a === 'del')
                                                    confirmDel(() => {
                                                        toTrash(t, x, t.items.indexOf(x));
                                                        t.items = t.items.filter(i => i !== x);
                                                        done()
                                                    }, TRASH_NOTE());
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
                                                                    trashWorld(W(k));
                                                                    S.worlds = S.worlds.filter(s => s.id !== k);
                                                                    done()
                                                                }, TRASH_NOTE());
    }
);
const confirmDel = (fn, note = '刪除後無法復原。') => modal({
    title: '確定刪除？',
    body: `<p>${note}</p>`,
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
        /* 按鈕排在圖下面，樣式和圖庫相同：設為主圖、刪除（拖曳改成長按） */
        const mainBtn = s => `<button type="button" class="ib sm" data-act="spMain" ${at} data-id="${s.id}" aria-label="設為主圖" title="設為主圖">${ic('img')}</button>`;
        const card = s => `<figure class="sp" data-sid="${s.id}" data-sk="${c.id}/${t.id}/${s.id}"><div class="spi"><img ${IM(s.img)} alt="${esc(c.name)}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="sp${t.id}" data-cap="${esc(c.name)}"></div>${E(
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
 ${EDIT ? `<p class="csn">${by === 'custom' ? '長按卡片就能拖曳調整位置。' : '選「自訂」就能自己拖曳調整位置。'}</p>` : ''}</div></div>`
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
    const rawNames = () => String(S.site.bulkPl || '').split(/[,，、;；\n]/).map(x => x.trim()).filter(Boolean);
    /* 篩選項目：全部／每一個 PL 名稱（我的在前，再來別人的）／最後一個 NPC。key 是小寫名稱，NPC 是 'npc' */
    function entries() {
        const mine = rawNames().map(n => [low(n), n]), seen = new Set(mine.map(x => x[0])), oth = [];
        let hasNpc = false;
        S.chars.forEach(c => {
            const r = rawOf(c), k = low(r);
            if (!r)
                return;
            if (k === 'npc')
                hasNpc = true;
            else if (!isMine(c) && !seen.has(k)) {
                seen.add(k);
                oth.push([k, r])
            }
        });
        return [...mine, ...oth, ['npc', 'NPC']]
    }
    /* 這張角色卡算在哪些項目底下（PL 空白＝我的，算在所有我的名稱底下） */
    function buckets(c) {
        const k = plOf(c), want = names();
        if (k === 'npc')
            return ['npc'];
        if (!k)
            return want;
        const hit = want.filter(n => k.includes(n));
        return hit.length ? hit : [k]
    }
    /* 選了哪些：null＝全部。編輯時選的會存起來（訪客也看得到）；瀏覽時選的只在這次有效 */
    const sel = () => {
        const v = VSEL !== undefined ? VSEL : S.site.charSel;
        return Array.isArray(v) ? v.map(low) : null
    };
    let VSEL;
    function apply(list) {
        const s = sel();
        if (!names().length || !s)
            return list;
        const set = new Set(s);
        return list.filter(c => buckets(c).some(k => set.has(k)))
    }
    function bar() {
        if (!names().length)
            return '';
        const s = sel(), all = entries(), n = s ? s.length : 0;
        const item = (k, l, on) => `<button type="button" role="menuitemcheckbox" aria-checked="${on}" data-cfilt="pl" data-v="${esc(k)}">${esc(l)}</button>`;
        return `<div class="fsort"><button type="button" class="hicon${s ? ' on' : ''}" data-cfilt="toggle" aria-haspopup="true" aria-expanded="${OPEN}" title="篩選" aria-label="篩選${s ? '（已選 ' + n + ' 項）' : ''}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8.5V20l-4-2v-4.5z"/></svg>${s ? '<small>' + n + '</small>' : ''}</button>
 <div class="fsm" role="menu"${OPEN ? '' : ' hidden'}><p class="csh">顯示哪些角色（PL）</p>${item('*', '全部', !s)}${all.map(([k, l]) => item(k, l, !s || s.includes(k))).join('')}</div></div>`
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
            if (b.dataset.cfilt === 'toggle') {
                OPEN = !OPEN;
                $$('.fsm', app).forEach(m => m.hidden = !OPEN);
                $$('[data-cfilt=toggle]', app).forEach(x => x.setAttribute('aria-expanded', String(OPEN)));
                return
            }
            const keys = entries().map(x => x[0]), s = sel(), k = b.dataset.v;
            let next;
            if (k === '*')
                next = s ? null : [];
            else {
                const cur = new Set(s || keys);
                cur.has(k) ? cur.delete(k) : cur.add(k);
                next = keys.every(x => cur.has(x)) ? null : keys.filter(x => cur.has(x))
            }
            if (EDIT) {
                S.site.charSel = next;
                VSEL = undefined;
                save()
            } else
                VSEL = next;
            OPEN = true;
            render()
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
        /* 我的＝''；PL 填 NPC＝'NPC'；其他人的角色＝他的 PL 名稱（沒設定我的 PL 名稱時都是''） */
        tag: c => isMine(c) ? '' : (plOf(c) === 'npc' ? 'NPC' : rawOf(c))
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
A.wCoverVid = d => {
    const w = W(d.w);
    if (!w)
        return;
    w.coverVid = w.coverVid === d.id ? '' : d.id;
    save();
    render();
    toast(w.coverVid ? (w.cover ? '已設為封面（會取代原本上傳的封面圖）' : '已設為劇本封面') : '封面改回自動')
};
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


/* ========== 多選：圖片／影片／BGM／故事（作品集、劇本收藏、角色分頁都能用），一次改劇本、ft.、繪師、日期，或一次刪除 ========== */
Object.assign(I, {
    selall: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
    selnone: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8"/>',
    star: '<path d="m12 4 2.4 5 5.4.6-4 3.700 1.100 5.300-4.900-2.700-4.900 2.700 1.100-5.300-4-3.700 5.400-.6z"/>'
});
const SEL = { on: false, keys: new Set(), hash: '' };
document.head.insertAdjacentHTML('beforeend', `<style>
.selbar{position:fixed;z-index:40;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.selbar[hidden]{display:none}
.selbar.on{left:0;right:0;bottom:0;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:var(--bg);border-top:1px solid var(--line);box-shadow:0 -4px 16px rgba(0,0,0,.12)}
.selbar .selc{font-weight:400;font-size:12px;white-space:nowrap;margin-right:auto}
.selbar.on{flex-wrap:nowrap;gap:6px}
.selbar .btn svg{width:18px;height:18px}
.selbar .btn{box-sizing:border-box!important;height:34px!important;min-height:34px!important;min-width:42px;padding:0 10px!important;font-size:13px!important;line-height:1!important;flex:0 0 auto}
.selbar .btn,.selbar .btn:hover,.selbar .btn.pri{background:transparent;border:0;color:var(--ink);filter:none}
.selbar .btn.seldel,.selbar .btn.seldel:hover{color:#e53935}
.selbar.on .selc{margin:0 auto 0 2px}
.selmode main{padding-bottom:96px}
.selmode [data-sk]{position:relative}
.pvs .pv.gl .pact>.crc{display:none}
.selmark{cursor:pointer}
.selmode .lrow[data-sk]{padding-right:48px}
.selmode .lrow[data-sk]>.selmark{left:auto;right:12px;top:calc(50% - 9px)}
.selmark::after{content:"";position:absolute;inset:-10px}
.selmode [data-sk] :is([data-t=edit],[data-t=del],[data-act^=ed],[data-act^=del],[data-act=galAvatar],[data-act=spMain],[data-act=wCoverVid]){display:none!important}
.selmark{position:absolute;top:8px;left:8px;width:18px;height:18px;border-radius:4px;border:0;background:rgba(0,0,0,.55);z-index:6;touch-action:none;user-select:none;-webkit-user-select:none;box-sizing:border-box;display:grid;place-items:center;color:#fff;font:700 12px/1 sans-serif}
.sel>.selmark{background:var(--ac)}
.sel>.selmark::before{content:"✓"}
.selmode [data-sk].sel{outline:1.5px solid var(--ac);outline-offset:1px}
</style>`);
let selBarEl;
const selEls = () => [...app.querySelectorAll('[data-sk]')];
function selItems() {
    return [...SEL.keys].map(k => {
        const [cid, tid, id] = k.split('/'),
        c = C(cid) || W(cid),
        t = c && tabOf(cid, tid),
        x = t && t.items.find(i => i.id === id);
        return x ? { k, c, t, x } : null
    }).filter(Boolean)
}
function selPaint() {
    const els = selEls(), live = new Set(els.map(e => e.dataset.sk)), has = EDIT && els.length > 0;
    SEL.on = has;
    if (SEL.on) SEL.hash = location.hash;
    [...SEL.keys].forEach(k => { if (!live.has(k)) SEL.keys.delete(k) });
    if (!SEL.on)
        SEL.keys.clear();
    document.body.classList.toggle('selmode', SEL.on);
    els.forEach(el => {
        const on = SEL.on && SEL.keys.has(el.dataset.sk), m = el.querySelector(':scope>.selmark');
        el.classList.toggle('sel', on);
        if (SEL.on && !m)
            el.insertAdjacentHTML('afterbegin', '<i class="selmark" aria-hidden="true"></i>');
        else if (!SEL.on && m)
            m.remove()
    });
    if (!selBarEl) {
        selBarEl = document.createElement('div');
        selBarEl.className = 'selbar';
        selBarEl.addEventListener('click', selClick);
        document.body.appendChild(selBarEl)
    }
    selBarEl.hidden = !SEL.keys.size;
    const one = SEL.keys.size === 1 ? selOne() : null,
    total = new Set(els.map(e => e.dataset.sk)).size,
    onlySprite = selItems().every(i => i.t.type === 'sprites');
    selBarEl.classList.toggle('on', SEL.on);
    /* 只放圖示，手機上才塞得進一排；文字留在 title / aria-label */
    const btn = (a, icon, label, cls = '') => `<button type="button" class="btn sm ${cls}" data-selact="${a}" title="${label}" aria-label="${label}">${ic(icon)}</button>`;
    const full = SEL.keys.size === total;
    selBarEl.innerHTML = btn('del', 'trash', '刪除', 'seldel')
        + `<span class="selc">已選 ${SEL.keys.size} 項</span>`
        + btn('all', full ? 'selnone' : 'selall', full ? '取消全選' : '全選')
        + (one && one.main ? btn('main', 'img', '設為主圖') : '')
        + (one && one.cover ? btn('cover', 'star', '設為／取消封面') : '')
        + ((one ? one.edit : !onlySprite) ? btn('edit', 'edit', '編輯', 'pri') : '')
        + btn('x', 'x', '取消')
}
/* 只選一項時，沿用那張卡片原本（已藏起來）的按鈕 */
function selOne() {
    const el = selEls().find(e => SEL.keys.has(e.dataset.sk)), q = s => el && el.querySelector(s);
    return {
        edit: q('[data-t=edit],[data-act^=ed]'),
        del: q('[data-t=del],[data-act^=del]'),
        main: q('[data-act=galAvatar],[data-act=spMain]'),
        cover: q('[data-act=wCoverVid]')
    }
}
/* 在角色頁／劇本頁上，屬於別頁的項目 */
const selForeign = items => R.v === 'char' || R.v === 'world' ? items.filter(i => i.c.id !== R.id).length : 0;
function selClick(e) {
    const b = e.target.closest('[data-selact]');
    if (!b)
        return;
    const a = b.dataset.selact;
    const one = SEL.keys.size === 1 ? selOne() : null;
    if (a === 'x')
        SEL.keys.clear();
    else if (a === 'all') {
        const keys = new Set(selEls().map(e => e.dataset.sk));
        if (SEL.keys.size === keys.size)
            SEL.keys.clear();
        else
            keys.forEach(k => SEL.keys.add(k))
    } else if (a === 'main' || a === 'cover')
        return one && one[a] && one[a].click();
    else if (a === 'edit' && SEL.keys.size)
        return one && one.edit ? one.edit.click() : selEdit();
    else if (a === 'del' && SEL.keys.size)
        return one && one.del && !selForeign(selItems()) ? one.del.click() : selDel();
    selPaint()
}
/* 按住圓圈往下（或往旁邊）滑，經過的項目一起選取或一起取消 */
let selDrag = null;
const selSet = (el, on) => on ? SEL.keys.add(el.dataset.sk) : SEL.keys.delete(el.dataset.sk);
window.addEventListener('pointerdown', e => {
    const mk = e.target.closest && e.target.closest('.selmark');
    if (!SEL.on || !mk || e.button > 0)
        return;
    e.preventDefault();
    e.stopPropagation();
    const el = mk.closest('[data-sk]'), on = !SEL.keys.has(el.dataset.sk);
    selDrag = { on, id: e.pointerId, x: e.clientX, y: e.clientY };
    selSet(el, on);
    selPaint();
    const tick = () => {
        if (!selDrag)
            return;
        /* 滑到畫面上下緣時自動捲動（下緣要扣掉工具列） */
        const d = selDrag.y < 90 ? -10 : selDrag.y > innerHeight - 130 ? 10 : 0;
        if (d && selDrag.moved) {
            scrollBy(0, d);
            selOver()
        }
        requestAnimationFrame(tick)
    };
    requestAnimationFrame(tick)
}, true);
function selOver() {
    const el = document.elementFromPoint(selDrag.x, selDrag.y)?.closest('[data-sk]');
    if (el && app.contains(el) && SEL.keys.has(el.dataset.sk) !== selDrag.on) {
        selSet(el, selDrag.on);
        selPaint()
    }
}
window.addEventListener('pointermove', e => {
    if (!selDrag || e.pointerId !== selDrag.id)
        return;
    if (Math.abs(e.clientX - selDrag.x) + Math.abs(e.clientY - selDrag.y) > 2)
        selDrag.moved = true;
    selDrag.x = e.clientX;
    selDrag.y = e.clientY;
    selOver()
}, true);
['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, () => selDrag = null, true));
window.addEventListener('click', e => {
    if (!SEL.on || !e.target.closest || !e.target.closest('.selmark'))
        return;
    e.preventDefault();
    e.stopPropagation()
}, true);
function selDel() {
    const items = selItems();
    const far = selForeign(items);
    confirmBox(`刪除這 ${items.length} 項？`, (far ? `其中 ${far} 項來自其他頁面，原本那邊也會一起消失。` : '') + TRASH_NOTE(), () => {
        items.map(it => [it, it.t.items.indexOf(it.x)]).forEach(([it, i]) => toTrash(it.t, it.x, i));
        items.forEach(it => {
            const i = it.t.items.indexOf(it.x);
            if (i >= 0)
                it.t.items.splice(i, 1)
        });
        SEL.keys.clear();
        save();
        render();
        toast(`已刪除 ${items.length} 項`)
    })
}
function selEdit() {
    const items = selItems(),
    hasGal = items.some(i => i.t.type === 'gallery'),
    hasOwn = items.some(i => W(i.c.id) && !C(i.c.id)),
    nCol = items.filter(i => inCol(i.t)).length,
    works = new Set(items.filter(i => inCol(i.t)).map(i => i.c.of || i.c.id)),
    canFt = !nCol || (nCol === items.length && works.size === 1),
    owner = nCol ? items[0].c.id : R.v === 'world' || R.v === 'char' ? R.id : '';
    modal({
        title: `批量編輯 ${items.length} 項`,
        ok: '套用',
        body: '<p class="note" style="margin:0">沒填、選「不更動」的欄位都不會改。</p>'
            + (nCol ? '' : fld('劇本／活動', `<select name="scn"><option value="__keep">不更動</option><option value="">未指定</option>${S.worlds.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select>`, hasOwn ? '劇本自己的內容改到別的劇本，會移到那個劇本；不能改成「未指定」' : ''))
            + (canFt ? fld('ft. 角色', '<select name="ftm"><option value="keep">不更動</option><option value="add">加入勾選的角色</option><option value="del">移除勾選的角色</option><option value="set">取代成勾選的角色</option></select>') + fldD('勾選角色', charPick([], owner)) : '')
            + (hasGal ? fld('繪師（只套用在圖片）', inp('artist', '', '留空＝不更動')) : '')
            + fld('日期', inp('date', '', '例如：2026-05；留空＝不更動')),
        onOk: f => {
            const v = { scn: '__keep', ftm: 'keep', ...vals(f) }, ids = pickedSave(f);
            if (v.ftm !== 'keep' && v.ftm !== 'set' && !ids.length) {
                toast('請先勾選要加入或移除的角色');
                return false
            }
            let moved = 0, skipped = 0;
            items.forEach(it => {
                const x = it.x, isW = !C(it.c.id) && !!W(it.c.id);
                if (v.ftm !== 'keep') {
                    const cur = x.with || [];
                    const next = v.ftm === 'add' ? [...new Set([...cur, ...ids])] : v.ftm === 'del' ? cur.filter(id => !ids.includes(id)) : ids;
                    x.with = next.filter(id => id !== it.c.id)
                }
                if (v.date.trim())
                    x.date = v.date.trim();
                if (hasGal && v.artist.trim() && it.t.type === 'gallery')
                    x.artist = v.artist.trim();
                if (v.scn !== '__keep') {
                    if (!isW)
                        x.scn = v.scn;
                    else if (!v.scn)
                        skipped++;
                    else if (v.scn !== it.c.id) {
                        const dest = wTab(W(v.scn), it.t.type), i = it.t.items.indexOf(x);
                        if (i >= 0)
                            it.t.items.splice(i, 1);
                        dest.items.unshift(x);
                        x.scn = v.scn;
                        SEL.keys.delete(it.k);
                        SEL.keys.add(`${v.scn}/${dest.id}/${x.id}`);
                        moved++
                    }
                }
            });
            save();
            render();
            toast(skipped ? `已套用；有 ${skipped} 項是劇本自己的內容，沒辦法改成未指定` : moved ? `已套用，${moved} 項移到新的劇本` : `已套用到 ${items.length} 項`)
        }
    })
}
const renderSel = render;
render = function () {
    if (SEL.on && location.hash !== SEL.hash) {
        SEL.on = false;
        SEL.keys.clear()
    }
    renderSel.apply(this, arguments);
    selPaint()
};

/* 搜尋、排版切換等只重畫清單時，也要補上左上角的圓圈 */
new MutationObserver(() => {
    if (EDIT && app.querySelector('[data-sk]:not(:has(>.selmark))'))
        selPaint()
}).observe(app, { childList: true, subtree: true });
/* 收藏頁的各種編輯視窗都不出現 TRPG 劇本欄位 */
new MutationObserver(() => {
    if (R.v === 'char' && (S.col || []).some(c => c.id === R.id))
        document.querySelectorAll('.ov [name=scn]').forEach(e => (e.closest('.fl') || e).style.display = 'none')
}).observe(document.body, { childList: true, subtree: true });

/* ========== 垃圾桶：角色、劇本、分類和作品刪除後保留 40 天（S.trash），在設定頁復原或永久刪除 ========== */
function TRASH_NOTE() {
    return '會移到垃圾桶，40 天內可以在設定頁復原。';
}
const trashOwners = () => [...S.chars, ...(S.col || []), ...S.worlds];
function trashPush(rec) {
    const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    /* id 給備份的合併匯入用（它靠 id 認資料） */
    (S.trash = S.trash || []).unshift(Object.assign({ key, id: key, at: Date.now() }, rec));
}
function toTrash(t, item, idx) {
    const o = t && trashOwners().find(o => (o.tabs || []).includes(t));
    if (o && item)
        trashPush({ cid: o.id, tid: t.id, type: t.type, from: o.name || '', tab: t.name || '', idx, item });
}
function trashRef(c, item, idx) {
    trashPush({ kind: 'ref', cid: c.id, from: c.name || '', idx, item });
}
function trashTab(o, t) {
    trashPush({ kind: 'tab', cid: o.id, from: o.name || '', idx: o.tabs.indexOf(t), data: t });
}
/* 角色和劇本：刪除時會順手清掉別處的關聯，這裡先記下來，復原時接回去 */
const trashTabsEach = (o, fn) => (o.tabs || []).forEach(t => (t.items || []).forEach(x => fn(t, x)));
function trashChar(c) {
    const id = c.id, links = { paro: [], vers: [], with: [], rels: [], events: [] };
    S.chars.filter(o => o !== c).forEach(o => {
        if (o.paroOf === id)
            links.paro.push({ oid: o.id, under: o.paroUnder });
        (o.paros || []).forEach(v => {
            if (v.paroOf === id)
                links.vers.push({ oid: o.id, vid: v.id, under: v.paroUnder });
        });
        (o.relations || []).filter(r => r.to === id).forEach(rel => links.rels.push({ oid: o.id, rel }));
    });
    [...S.chars.filter(o => o !== c), ...S.worlds].forEach(o => trashTabsEach(o, (t, x) => {
        if ((x.with || []).includes(id))
            links.with.push({ oid: o.id, tid: t.id, iid: x.id });
    }));
    S.worlds.forEach(w => (w.events || []).forEach(e => {
        if ((e.chars || []).includes(id))
            links.events.push({ wid: w.id, eid: e.id });
    }));
    trashPush({ kind: 'char', idx: S.chars.indexOf(c), data: c, links });
}
function trashWorld(w) {
    if (!w)
        return;
    const links = { rels: [], scn: [] };
    S.chars.forEach(o => {
        (o.relations || []).filter(r => r.scn === w.id).forEach(rel => links.rels.push({ oid: o.id, rel }));
        trashTabsEach(o, (t, x) => {
            if (x.scn === w.id)
                links.scn.push({ oid: o.id, tid: t.id, iid: x.id });
        });
    });
    trashPush({ kind: 'world', idx: S.worlds.indexOf(w), data: w, links });
}
/* 收藏的作品（連同底下的角色），或作品裡的單一角色 */
function trashCol(c) {
    const list = S.col || [], kids = list.filter(x => x.of === c.id), with_ = [];
    list.filter(x => x !== c && x.of !== c.id).forEach(o => trashTabsEach(o, (t, x) => {
        if ((x.with || []).includes(c.id))
            with_.push({ oid: o.id, tid: t.id, iid: x.id });
    }));
    trashPush({ kind: 'col', idx: list.indexOf(c), data: c, kids, with: with_ });
}
/* 超過 40 天的自動清掉（只有編輯模式會動到資料） */
function purgeTrash() {
    if (!EDIT || !S.trash)
        return;
    const keep = S.trash.filter(r => Date.now() - r.at < 40 * 864e5);
    if (keep.length !== S.trash.length) {
        S.trash = keep;
        save();
    }
}
var TSEL;
function vTrash() {
    if (!EDIT)
        return '';
    TSEL = TSEL || new Set();
    const list = S.trash || [];
    [...TSEL].forEach(k => { if (!list.some(r => r.key === k)) TSEL.delete(k) });
    const kind = { gallery: '圖片', sprites: '立繪', video: '影片', bgm: 'BGM', articles: '故事' };
    const row = r => {
        const x = r.item || r.data;
        const img = r.kind === 'col' ? x.avatar || x.cover : r.kind === 'char' ? x.avatar : r.kind === 'tab' ? '' : x.img || x.cover;
        const name = r.kind === 'ref' ? x.caption || '設定圖' : r.kind ? x.name || '未命名' : x.title || x.note || kind[r.type] || '項目';
        const what = r.kind === 'col' ? (x.of ? '收藏作品的角色' : '收藏作品') : r.kind === 'char' ? '角色' : r.kind === 'world' ? '劇本' : r.kind === 'tab' ? `${r.from}的分類（${(x.items || []).length} 個項目）` : r.kind === 'ref' ? `${r.from}／設定圖` : `${r.from}／${r.tab}`;
        const left = Math.max(1, Math.ceil(40 - (Date.now() - r.at) / 864e5));
        return `<label class="trr"><input type="checkbox" data-trk="${r.key}"${TSEL.has(r.key) ? ' checked' : ''}>${img ? `<img ${IM(img)} alt="" loading="lazy">` : `<span class="trn">${ic('trash')}</span>`}<span><b>${esc(name)}</b><small>${esc(what)}<br>${new Date(r.at).toLocaleDateString('zh-TW')} 刪除，剩 ${left} 天</small></span></label>`;
    };
    const off = TSEL.size ? '' : ' disabled';
    return `<section>${fold('trash', `<h2>垃圾桶（${list.length}）</h2>`, list.length
        ? `<p class="note" style="margin:0">刪除的項目保留 40 天，到期自動永久刪除。</p><div class="row"><button type="button" class="btn sm" data-trash="all">全選／取消全選</button><button type="button" class="btn sm pri" data-trash="restore"${off}>復原</button><button type="button" class="btn sm trdel" data-trash="del"${off}>永久刪除</button></div><div class="trl">${list.map(row).join('')}</div>`
        : '<p class="note" style="margin:0">垃圾桶是空的。</p>')}</section>`;
}
const trashButtons = () => app.querySelectorAll('[data-trash=restore],[data-trash=del]').forEach(b => b.disabled = !TSEL.size);
document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.trk;
    if (!k)
        return;
    e.target.checked ? TSEL.add(k) : TSEL.delete(k);
    trashButtons();
});
/* 角色可能還在垃圾桶裡：接回關聯時直接寫到垃圾桶裡那一份 */
const trashRec = (kind, id) => (S.trash || []).find(r => r.kind === kind && r.data.id === id);
const trashWho = id => C(id) || trashRec('char', id)?.data;
const trashItem = l => (trashWho(l.oid) || W(l.oid) || trashRec('world', l.oid)?.data)?.tabs?.find(t => t.id === l.tid)?.items.find(x => x.id === l.iid);
const trashAdd = (list, v) => { if (!list.some(y => y.id === v.id)) list.push(v); };
function trashRelink(r) {
    const d = r.data, l = r.links;
    l.rels.forEach(({ oid, rel }) => {
        const o = trashWho(oid);
        if (o)
            trashAdd(o.relations = o.relations || [], rel);
    });
    if (r.kind === 'world') {
        l.scn.forEach(k => {
            const x = trashItem(k);
            if (x && !x.scn)
                x.scn = d.id;
        });
        /* 劇本在垃圾桶期間被刪掉的角色：時間線上的名字交給那個角色保管 */
        (d.events || []).forEach(e => e.chars = (e.chars || []).filter(id => {
            if (C(id))
                return true;
            trashRec('char', id)?.links.events.push({ wid: d.id, eid: e.id });
            return false;
        }));
        return;
    }
    l.paro.forEach(p => {
        const o = trashWho(p.oid);
        if (o && !o.paroOf)
            Object.assign(o, { paroOf: d.id, paroUnder: p.under });
    });
    l.vers.forEach(p => {
        const v = trashWho(p.oid)?.paros.find(v => v.id === p.vid);
        if (v && !v.paroOf)
            Object.assign(v, { paroOf: d.id, paroUnder: p.under });
    });
    l.with.forEach(k => {
        const x = trashItem(k);
        if (x && !(x.with || []).includes(d.id))
            x.with = [...(x.with || []), d.id];
    });
    l.events.forEach(k => {
        const e = (W(k.wid) || trashRec('world', k.wid)?.data)?.events.find(e => e.id === k.eid);
        if (e && !e.chars.includes(d.id))
            e.chars.push(d.id);
    });
    /* 這個角色自己指向「還不在的角色／劇本」的關係，先交給對方保管 */
    d.relations = (d.relations || []).filter(rel => {
        const miss = (rel.to && !C(rel.to) && trashRec('char', rel.to)) || (rel.scn && !W(rel.scn) && trashRec('world', rel.scn));
        if (miss)
            miss.links.rels.push({ oid: d.id, rel });
        return !miss;
    });
    trashTabsEach(d, (t, x) => {
        const w = x.scn && !W(x.scn) && trashRec('world', x.scn);
        if (w) {
            w.links.scn.push({ oid: d.id, tid: t.id, iid: x.id });
            x.scn = '';
        }
    });
}
function trashPut(r) {
    const at = (list, v) => {
        if (!list.some(y => y.id === v.id))
            list.splice(Math.min(Math.max(r.idx, 0), list.length), 0, v);
        return true;
    };
    if (r.kind === 'world')
        return at(S.worlds, r.data);
    if (r.kind === 'char')
        return at(S.chars, r.data);
    if (r.kind === 'col') {
        const list = S.col = S.col || [];
        /* 作品裡的角色：作品本身要在，才接得回去 */
        if (r.data.of && !list.some(x => x.id === r.data.of))
            return false;
        at(list, r.data);
        r.kids.forEach(k => { if (!list.some(x => x.id === k.id)) list.push(k); });
        r.with.forEach(k => {
            const x = trashItem(k);
            if (x && !(x.with || []).includes(r.data.id))
                x.with = [...(x.with || []), r.data.id];
        });
        return true;
    }
    const o = C(r.cid) || W(r.cid);
    if (!o)
        return false;
    if (r.kind === 'tab')
        return at(o.tabs = o.tabs || [], r.data);
    if (r.kind === 'ref')
        return at(o.refs = o.refs || [], r.item);
    const tabs = o.tabs || [], t = tabs.find(t => t.id === r.tid) || tabs.find(t => t.type === r.type);
    return !!t && at(t.items, r.item);
}
function trashRestore() {
    const rank = r => r.kind === 'col' ? (r.data.of ? 1.5 : 1) : ({ world: 0, char: 1, tab: 2 })[r.kind] ?? 3;
    const picked = (S.trash || []).filter(r => TSEL.has(r.key)).sort((a, b) => rank(a) - rank(b) || a.idx - b.idx);
    const done = picked.filter(trashPut);
    S.trash = S.trash.filter(r => !done.includes(r));
    done.filter(r => r.links).forEach(trashRelink);
    done.forEach(r => TSEL.delete(r.key));
    save();
    render();
    const miss = picked.length - done.length;
    toast(miss ? `已復原 ${done.length} 項；${miss} 項原本的角色、劇本或分頁已經不在` : `已復原 ${done.length} 項`);
}
document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-trash]');
    if (!b || !EDIT)
        return;
    const a = b.dataset.trash, list = S.trash || [];
    if (a === 'all') {
        const on = TSEL.size !== list.length;
        TSEL.clear();
        if (on)
            list.forEach(r => TSEL.add(r.key));
        app.querySelectorAll('[data-trk]').forEach(c => c.checked = on);
        trashButtons();
    } else if (a === 'restore' && TSEL.size)
        trashRestore();
    else if (a === 'del' && TSEL.size)
        confirmBox(`永久刪除這 ${TSEL.size} 項？`, '刪除後無法從垃圾桶復原。', () => {
            S.trash = S.trash.filter(r => !TSEL.has(r.key));
            TSEL.clear();
            save();
            render();
            toast('已永久刪除');
        });
});
document.head.insertAdjacentHTML('beforeend', `<style>
.trl{display:grid;gap:8px}
.trr{display:grid;grid-template-columns:auto 56px minmax(0,1fr);gap:10px;align-items:center;cursor:pointer}
.trr img,.trn{width:56px;height:56px;object-fit:cover;border-radius:6px}
.trn{display:grid;place-items:center;color:var(--mut)}
.trr b,.trr small{display:block;overflow-wrap:anywhere}
.trr small{color:var(--mut)}
.btn.trdel{background:#c62828;border-color:#c62828;color:#fff}
.btn.trdel:disabled,.btn[data-trash]:disabled{opacity:.45}
</style>`);
const renderTrash = render;
render = function () {
    purgeTrash();
    renderTrash.apply(this, arguments);
};

/* ========== 長按拖曳：拖曳把手全部藏起來，改成按住卡片約 0.4 秒才開始拖，不會再誤觸 ========== */
/* 排序本身還是 editor.js 那一套（pointerdown 認 .grip → pointermove 換位置 → pointerup 存檔），所以把手只是看不見、按不到；
   長按時由這裡替那張卡片的把手送出「按下」，之後手指／滑鼠怎麼移動都交給原本的排序處理。
   data-whole（滑鼠按住整張卡片就能拖）也一併拿掉，免得滑鼠隨手一拖就換位置 */
(() => {
    const HOLD = 400, SLOP = 8;
    const INT = 'a,button,input,textarea,select,summary,label,iframe,audio,video,[contenteditable],.selmark';
    document.head.insertAdjacentHTML('beforeend', `<style>
/* 拖曳把手全部看不見（改成長按）。頁面上的卡片完全拿掉、不留空位；
   跳出的面板（分類管理等）和模板欄位清單用格子／固定欄寬排版，整個拿掉會讓內容錯位，所以縮成 0 寬 */
html body :is(#app,.ov) :is(.grip,.cgrip):not([data-sort="Tf"] *){display:none!important}
html body :is(.ov,#app [data-sort="Tf"]) :is(.grip,.cgrip){display:grid!important;width:0!important;height:0!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;opacity:0!important;overflow:hidden!important;pointer-events:none!important}
html body :is(#app,.ov) :is(.grip,.cgrip)::after{display:none!important}
/* ===== 介紹頁編輯：長得跟預覽一樣，輸入框平常幾乎看不出來，點到那一格才變深色 ===== */
.ie-dl input.ie-i,.ie-long input.ie-i{min-height:0;padding:4px 8px;border:0;border-radius:8px;background:transparent;box-shadow:none;outline:none;font:inherit;color:inherit;transition:background .12s}
.ie-dl input.ie-i::placeholder,.ie-long input.ie-i::placeholder{color:var(--mut);opacity:.55}
.ie-dl input.ie-i:hover,.ie-long input.ie-i:hover{background:color-mix(in srgb,var(--ink) 4%,transparent)}
.ie-dl input.ie-i:focus,.ie-long input.ie-i:focus{background:color-mix(in srgb,var(--ink) 9%,var(--bg));border:0;box-shadow:none}
.ie-dl dt input.ie-i{display:block;width:calc(100% + 8px);margin:-5px 0 -5px -8px;font-size:14px;color:var(--mut)}
.ie-dl dd{display:flex;align-items:center;gap:4px}
.ie-dl dd input.ie-i{flex:1 1 0;width:auto;margin:-5px 0 -5px -8px}
.ie-dl .ctl,.ie-h .ctl{flex:none;display:inline-flex;opacity:.45;transition:opacity .12s}
.ie-dl>div:hover .ctl,.ie-dl>div:focus-within .ctl,.ie-long section:hover .ctl,.ie-long section:focus-within .ctl{opacity:1}
.ie-dl .ctl .ib,.ie-h .ctl .ib{width:28px;height:28px}
.ie-h{display:flex;align-items:center;gap:6px;margin-bottom:10px}
.ie-h h3{flex:1;margin:0}
.ie-long input.ie-i{display:block;width:calc(100% + 8px);margin:-4px 0 -4px -8px;font:700 20px/1.3 var(--serif)}
.ie-long.ie-top{margin-top:20px}
.ie-long .wy{background:color-mix(in srgb,var(--ink) 5%,var(--bg));border-color:transparent;transition:background .12s}
.ie-long .wy:focus-within{background:color-mix(in srgb,var(--ink) 9%,var(--bg));border-color:transparent;box-shadow:none}
.sec-h.ie-head{flex-wrap:nowrap}
.sec-h.ie-head>:first-child{flex:none}
.sec-h.ie-head>.row{flex:0 1 auto;flex-wrap:nowrap;justify-content:flex-end;min-width:0}
.sec-h select.ie-tpl{width:auto;max-width:8.5em;min-height:34px;padding:0 8px;border-radius:999px;font-size:13px}
/* 排序面板 */
.fsrt{display:grid;gap:6px}
.fsr{display:flex;align-items:center;gap:8px;padding:11px 14px;border:1px solid var(--line);border-radius:10px;background:var(--card);cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.fsr b{flex:1;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fsr small{flex:none;color:var(--mut);font-size:12px}
/* 長文輸入框：高度有上限、超過就在框裡捲動，不顯示捲動條（頁面才不會越拉越長、上面的格式按鈕才按得到） */
.wy{max-height:min(50vh,360px);overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none}
.wy::-webkit-scrollbar{display:none}
body.lp-pend,body.lp-drag{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
body.lp-drag{cursor:grabbing}
</style>`);
    let st = null, noClick = 0;
    /* 從按下的位置往上找：第一層「只含一個把手」的元素就是要拖的那一張 */
    const find = t => {
        for (let a = t; a && !a.matches('#app,.ov,body'); a = a.parentElement) {
            if (a.matches('[data-sort]'))
                return null;
            const g = a.querySelectorAll('.grip,.cgrip');
            if (g.length)
                return g.length === 1 ? { item: a, grip: g[0] } : null
        }
        return null
    };
    function cancel() {
        if (!st)
            return;
        clearTimeout(st.timer);
        document.body.classList.remove('lp-pend', 'lp-drag');
        st = null
    }
    function go() {
        if (!st || st.on || !st.item.isConnected)
            return cancel();
        st.on = true;
        document.body.classList.replace('lp-pend', 'lp-drag');
        if (navigator.vibrate)
            navigator.vibrate(15);
        if (!st.grip)
            SD = { box: st.box, it: st.item, x: st.cx, y: st.cy, on: false, pid: st.id };
        else
        st.grip.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, composed: true, view: window,
            pointerId: st.id, pointerType: st.type, isPrimary: true,
            button: 0, buttons: 1, pressure: .5, clientX: st.cx, clientY: st.cy
        }))
    }
    window.addEventListener('pointerdown', e => {
        if (st) {
            if (!st.on)
                cancel();
            return
        }
        if (e.button > 0 || !e.isPrimary || !e.target.closest || !e.target.closest('#app,.ov'))
            return;
        let h = find(e.target);
        /* 頁面上的分頁列：沒有把手，整排可以拖（原本電腦上滑鼠直接拖，現在也改成長按） */
        if (!h) {
            const box = e.target.closest('[data-lpwhole]');
            let it = box && e.target.closest('[data-sid]');
            while (it && it.parentElement !== box)
                it = it.parentElement && it.parentElement.closest('[data-sid]');
            h = it && { item: it, box }
        }
        /* 觀看模式只有模板欄位清單（Tf）可以調整，其他要在編輯模式 */
        if (!h || !(EDIT || (h.grip && h.grip.closest('[data-sort="Tf"]'))))
            return;
        const bad = e.target.closest(INT);
        if (bad && bad !== h.item && h.item.contains(bad))
            return;
        st = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false, ...h };
        document.body.classList.add('lp-pend');
        st.timer = setTimeout(go, HOLD)
    }, true);
    window.addEventListener('pointermove', e => {
        if (!st || e.pointerId !== st.id)
            return;
        st.cx = e.clientX;
        st.cy = e.clientY;
        /* 還沒長按成功就移動太多＝是在捲動或是別的操作，放棄 */
        if (!st.on && Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y) > SLOP)
            cancel()
    }, true);
    const end = e => {
        if (!st || e.pointerId !== st.id)
            return;
        if (st.on)
            noClick = Date.now() + 400;
        cancel()
    };
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    /* 拖曳開始後不要讓頁面跟著捲動 */
    document.addEventListener('touchmove', e => {
        if (st && st.on && e.cancelable)
            e.preventDefault()
    }, { passive: false });
    /* 長按時不要跳出選單、選字、拖出圖片 */
    window.addEventListener('contextmenu', e => { if (st) e.preventDefault() }, true);
    window.addEventListener('selectstart', e => { if (st) e.preventDefault() }, true);
    window.addEventListener('dragstart', e => {
        if (st && !(e.target.closest && e.target.closest('[draggable=true]')))
            e.preventDefault()
    }, true);
    /* 拖完放開時，不要順便當成點擊（避免開圖、跳頁、播放） */
    const render2 = render;
    render = function () {
        render2.apply(this, arguments);
        app.querySelectorAll('[data-whole]').forEach(x => { x.removeAttribute('data-whole'); x.dataset.lpwhole = '' })
    };
    window.addEventListener('click', e => {
        if (Date.now() < noClick) {
            noClick = 0;
            e.preventDefault();
            e.stopPropagation()
        }
    }, true)
})();
