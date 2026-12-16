/* 角色時間線：人生軌跡（共用事件＋各角色自己的時間、順序、感想）＋創作紀錄（自動收集有日期的圖片、故事、影片、BGM、跑團）
   另外：上傳圖片時讀取照片裡的拍攝日期，自動填進「日期」欄 */
(() => {
    /* ---------- 資料 ----------
   S.life：不屬於任何劇本的人生事件 {id,date,title,desc,chars:[],per:{角色id:{date,note}}}
   劇本裡的事件（w.events）也一樣可以有 per，會一起出現在角色的人生軌跡
   c.lifeOrder：[{id:事件id}]，每個角色自己的排列順序 */
    const norm2 = norm;
    norm = d => {
        const o = norm2(d);
        o.life = (Array.isArray(o.life) ? o.life : []).filter(e => e && typeof e === 'object').map(
            e => Object.assign(
                {
                    id: uid(),
                    date: '',
                    title: '',
                    desc: ''
                },
                e,
                {
                    chars: Array.isArray(e.chars) ? e.chars : [],
                    per: e.per && typeof e.per === 'object' ? e.per : {}
                }
            )
        );
        o.worlds.forEach(w => w.events.forEach(e => {
            if (!e.per || typeof e.per !== 'object')
                e.per = {}
        }));
        o.chars.forEach(
            c => {
                c.lifeOrder = (Array.isArray(c.lifeOrder) ? c.lifeOrder : []).filter(x => x && typeof x.id === 'string').map(x => ({
                    id: x.id
                }))
            }
        );
        return o
    };

    const allEvents = () =>[
        ...(S.life || []).map(e => ({
            e,
            w: null
        })),
        ...S.worlds.flatMap(w => w.events.map(e => ({
            e,
            w
        })))
    ];
    const findEv = id => allEvents().find(o => o.e.id === id);
    /* 這個角色的人生軌跡，照他自己的順序 */
    function lifeOf(c) {
        const mine = allEvents().filter(o => o.e.chars.includes(c.id)),
        by = new Map(mine.map(o =>[o.e.id, o]));
        c.lifeOrder = (c.lifeOrder || []).filter(x => by.has(x.id));
        const known = new Set(c.lifeOrder.map(x => x.id));
        mine.forEach(o => {
            if (!known.has(o.e.id))
                c.lifeOrder.push({
                    id: o.e.id
                })
        });
        return c.lifeOrder.map(x => by.get(x.id))
    }
    LIST.Life = d => {
        const c = C(d.p);
        lifeOf(c);
        return c.lifeOrder
    };
    const perOf = (e, cid) => (e.per && e.per[cid]) || {};

    /* ---------- 日期 ---------- */
    /* 自由格式的日期轉成可以排序的 YYYYMMDD；認不出來就是沒有日期 */
    function dkey(v) {
        const s = String(v || '').trim();
        if (!s)
            return '';
        let m = /(\d{4})\s*[-\/.年]\s*(\d{1,2})(?:\s*[-\/.月]\s*(\d{1,2}))?/.exec(s);
        if (m) {
            const y = +m[1],
            mo = +m[2],
            d = +(m[3] || 0);
            if (y > 1900 && mo >= 1 && mo <= 12 && d <= 31)
                return `${y}${String(mo).padStart(2,
                '0')}${String(d).padStart(2,
                '0')}`
        }
        m = /(?:^|\D)(\d{4})(?:\D|$)/.exec(s);
        if (m && +m[1] > 1900 && +m[1] < 2200)
            return m[1] + '0000';
        return ''
    }
    const dshow = k => k.slice(0, 4) + (k.slice(4, 6) !== '00' ? '.' + (+k.slice(4,
    6)) : '') + (k.slice(6) !== '00' ? '.' + (+k.slice(6)) : '');
    /* 劇本日期沒填時，用參加者（含 NPC）跑團紀錄的共同日期，不用 NPC 自己再填一次 */
    const shared = id => {
        const w = id && W(id);
        return w && typeof scnShared === 'function' ? scnShared(w).date : (w && w.date || '')
    };
    const scnDate = id => {
        const w = id && W(id);
        return w && w.date || ''
    };

    /* ---------- 創作紀錄：從各處收集 ---------- */
    const KN = {
        gallery: '圖片',
        articles: '故事',
        video: '影片',
        bgm: 'BGM',
        run: '跑團'
    };
    function works(c) {
        const out = [],
        seen = new Set();
        const push = (kind, o) => {
            const key = kind + ':' + o.id;
            if (seen.has(key))
                return;
            seen.add(key);
            out.push({
                kind,
                fromScn: !!o.raw && kind === 'run' && !(o.x && o.x.date),
                ...o
            })
        };
        S.chars.forEach(
            o => o.tabs.forEach(
                t => {
                    if (!['gallery', 'articles', 'video', 'bgm'].includes(t.type))
                        return;
                    t.items.forEach(
                        x => {
                            const mine = o.id === c.id,
                            inIt = (x.with || []).includes(c.id);
                            if (!mine && !inIt)
                                return;
                            const own = x.date || '',
                            raw = own || scnDate(x.scn);
                            push(
                                t.type,
                                {
                                    id: x.id,
                                    x,
                                    owner: o,
                                    tab: t,
                                    raw,
                                    fromScn: !own && !!raw,
                                    title: t.type === 'gallery' ? (x.note || (x.artist ? '繪師 ' + x.artist : '圖片')) : (x.title || KN[t.type]),
                                    guest: !mine
                                }
                            )
                        }
                    )
                }
            )
        );
        (c.records || []).forEach(
            r => push(
                'run',
                {
                    id: r.id,
                    x: r,
                    owner: c,
                    raw: r.date || shared(r.w),
                    title: (W(r.w)?.name) || r.name,
                    w: r.w,
                    rec: true
                }
            )
        );
        scnsOf(c).forEach(
            w => {
                if ((c.records || []).some(r => r.w === w.id))
                    return;
                push('run', {
                    id: 'w' + w.id,
                    x: w,
                    owner: c,
                    raw: shared(w.id),
                    title: w.name,
                    w: w.id
                })
            }
        );
        out.forEach(o => o.k = dkey(o.raw));
        return out
    }

    /* ---------- 畫面 ---------- */
    let mode = 'life', wf = 'all', newest = true;
    const css = `<style>
.tlm{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:22px}
.tlm button{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:0 16px;min-height:40px;font:500 15px var(--sans);cursor:pointer}
.tlm button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.tlm button span{font-size:12px;opacity:.65;margin-left:6px}
.ev .sdt{display:block;font:400 12px var(--sans);color:var(--mut);margin-top:2px}
.ev .feel{margin:10px 0 0;padding:6px 0 6px 14px;border-left:3px solid var(--ac);font-size:14px;color:var(--ink)}
.ev .feel p{margin:0}
.ev .feel b{display:block;font-size:12px;color:var(--mut);font-weight:500;margin-bottom:2px}
.ev .eh .ctl{flex:none}
.tl[data-sort="Life"] .ev{padding-bottom:0}
.tl[data-sort="Life"] .ev .hd{display:flex;align-items:center;gap:8px;min-height:32px}
.tl[data-sort="Life"] .ev .hd .dt{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-width:0;margin:0}
.tl[data-sort="Life"] .ev .hd .ctl{margin-left:auto;flex:none;display:inline-flex;align-items:center}
.tl[data-sort="Life"] .ev .hd .ib{width:32px;height:32px}
.tl[data-sort="Life"] .ev .sdt{display:inline;margin:0}
.tl[data-sort="Life"] .ev .bd h3{margin:0;line-height:1.4}
.tl[data-sort="Life"] .ev .prose{margin-top:4px;line-height:1.7}
.tl[data-sort="Life"] .ev .feel{margin-top:6px;padding:2px 0 2px 10px}
.tl[data-sort="Life"] .ev .feel b{display:block;margin:0 0 2px;font-weight:400}
.tl[data-sort="Life"] .ev .ft{margin-top:8px}
.tl[data-sort="Life"] .ev .ft .chips{display:flex;flex-wrap:wrap;gap:6px;margin:0}
.tl[data-sort="Life"] .ev .ft .chip{height:30px;min-height:0;padding:0 10px 0 3px;gap:6px;font-size:13px}
.tl[data-sort="Life"] .ev .ft .chip .a{width:24px;height:24px;flex:none}
.tl[data-sort="Life"] .ev .ft .chip .a img{width:100%;height:100%;object-fit:cover}
.tl[data-sort="Life"] .ev .ft .chip small{font-size:11px}
.tl[data-sort="Life"] .ev .ft .path{display:block;margin:0 0 6px;font-size:12px;line-height:1.5;white-space:normal;overflow-wrap:anywhere}
.tl[data-sort="Life"] .ev+.ev{margin-top:16px}
.wk{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.wk .th{width:72px;height:72px;border-radius:8px;overflow:hidden;background:var(--soft);display:grid;place-items:center;color:var(--mut);font:700 13px var(--sans)}
.wk .th img{width:100%;height:100%;object-fit:cover;display:block}
.wk .th.yt{height:auto;aspect-ratio:4/3}
.wk .t{min-width:0}.wk .t b{font:700 16px/1.4 var(--serif);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wk .t a{text-decoration:none}.wk .t a:hover b{color:var(--ac)}
.wk .m{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:13px;color:var(--mut);margin-top:2px}
.wk .m .k{color:var(--ac);font-weight:500}
.wyr{font:700 22px var(--serif);margin:30px 0 4px;padding-bottom:6px;border-bottom:1px solid var(--ink)}
.wyr:first-child{margin-top:0}
.nodate{margin-top:36px}.nodate summary{cursor:pointer;color:var(--mut);font-size:14px;padding:6px 0}
@media(max-width:600px){.wk{grid-template-columns:56px minmax(0,1fr) auto;gap:10px}.wk .th{width:56px;height:56px}.wk .th.yt{height:auto}}
</style>`;
    document.head.insertAdjacentHTML('beforeend', css);

    function lifeView(c) {
        const list = lifeOf(c);
        const li = ({ e,
        w }) => {
            const p = perOf(e,
            c.id),
            own = p.date && p.date !== e.date,
            others = e.chars.filter(id => id !== c.id).map(C).filter(Boolean);
            const feels = others.map(o => ({
                o,
                n: perOf(e, o.id).note
            })).filter(x => x.n);
            const chips = others.map(
                o => `<a class="chip" href="#c-${o.id}${(o.tabs.find(t => t.type === 'timeline') || {}).id ? '-' + o.tabs.find(t => t.type === 'timeline').id : ''}"><span class="a">${pic(o.avatar, o.name)}</span>${esc(o.name)}${perOf(e, o.id).date ? `<small style="opacity:.65">${esc(perOf(e, o.id).date)}</small>` : ''}</a>`
            ).join('');
            const path = w ? `<a class="path" href="#w-${w.id}-timeline">${esc(w.name)}</a>` : '';
            return `<li class="ev" data-sid="${e.id}"><span class="dot"></span><div class="hd"><div class="dt">${esc(p.date || e.date)}${own && e.date ? `<span class="sdt">共同：${esc(e.date)}</span>` : ''}</div>${E(
                `<span class="ctl">${grip()}<button class="ib sm" data-tla="edit" data-c="${c.id}" data-id="${e.id}" aria-label="編輯事件" title="編輯事件">${ic('edit')}</button><button class="ib sm" data-tla="del" data-c="${c.id}" data-id="${e.id}" aria-label="刪除" title="刪除">${ic('trash')}</button></span>`
            )}</div><div class="bd"><h3>${esc(e.title)}</h3>
  ${e.desc ? `<div class="prose">${fmt(e.desc)}</div>` : ''}
  ${p.note ? `<div class="feel"><b>${esc(c.name)}的感想</b>${md(p.note)}</div>` : ''}
  ${feels.length ? `<details style="margin-top:8px;font-size:14px"><summary style="cursor:pointer;color:var(--mut)">其他人的感想（${feels.length}）</summary>${feels.map(({ o, n }) => `<div class="feel"><b>${esc(o.name)}</b>${md(n)}</div>`).join('')}</details>` : ''}
  ${chips || path ? `<div class="ft">${path}${chips ? `<div class="chips">${chips}</div>` : ''}</div>` : ''}</div></li>`
        };
        return `${E(`<p class="note">長按事件再拖曳，就能調整順序，只影響這位角色。</p>`)}
 ${list.length ? `<ol class="tl" data-sort="Life" data-p="${c.id}">${list.map(li).join('')}</ol>` : empty(
            '還沒有人生事件。',
            EDIT ? `<button class="btn pri" data-tla="add" data-c="${c.id}">${ic('plus')}新增事件</button>` : ''
        )}`
    }

    /* 影片／BGM 的 YouTube 預覽圖網址；不是 YouTube 連結就回傳空字串 */
    const ytPic = o => {
        const id = (o.kind === 'video' || o.kind === 'bgm') && !o.x.rate && yt(o.x.url);
        return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : ''
    };
    function thumb(o) {
        if (ytPic(o))
            return `<img src="${ytPic(o)}" alt="" loading="lazy" decoding="async">`;
        if (o.kind === 'gallery' && o.x.img && !o.x.rate)
            return `<img ${IM(o.x.img)} alt="" loading="lazy" decoding="async" data-zoom data-group="wk${o.owner.id}" data-cap="${esc(o.title)}">`;
        if (o.kind === 'articles' && o.x.cover && !o.x.rate)
            return `<img ${IM(o.x.cover)} alt="" loading="lazy" decoding="async">`;
        if (o.kind === 'run') {
            const w = W(o.w);
            if (w && w.cover)
                return `<img ${IM(w.cover)} alt="" loading="lazy" decoding="async">`
        }
        return o.x.rate ? `<span class="rb ${o.x.rate}">${RATES[o.x.rate].n}</span>` : KN[o.kind]
    }
    function hrefOf(o) {
        if (o.kind === 'articles')
            return `#c-${o.owner.id}-${o.tab.id}-${o.x.id}`;
        if (o.kind === 'gallery')
            return `#c-${o.owner.id}-${o.tab.id}`;
        if (o.kind === 'run')
            return o.w && W(o.w) ? `#w-${o.w}` : '';
        if (o.kind === 'video')
            return safeUrl(o.x.url) || '';
        return ''
    }
    function editBtn(o, c) {
        if (!EDIT)
            return '';
        const b = (attrs) => `<button class="ib sm" ${attrs} aria-label="編輯" title="編輯">${ic('edit')}</button>`;
        if (o.kind === 'gallery')
            return b(`data-act="edGal" data-p="${o.owner.id}" data-t="${o.tab.id}" data-id="${o.x.id}"`);
        if (o.kind === 'articles')
            return b(`data-act="edArt" data-p="${o.owner.id}" data-t="${o.tab.id}" data-id="${o.x.id}"`);
        if (o.kind === 'video' || o.kind === 'bgm')
            return b(`data-t="edit" data-k="${o.owner.id}/${o.tab.id}/${o.x.id}"`);
        if (o.rec)
            return b(`data-rec="${c.id}/${o.x.id}"`);
        return b(`data-t="scn" data-k="${o.x.id}"`)
    }
    function row(o, c) {
        const h = hrefOf(o),
        ext = o.kind === 'video';
        const title = h ? `<a href="${esc(h)}"${ext ? ' target="_blank" rel="noopener"' : ''}><b>${esc(o.title)}</b></a>` : `<b>${esc(o.title)}</b>`;
        const meta = [
            `<span class="k">${KN[o.kind]}</span>`, o.k ? `<span>${esc(dshow(o.k))}${o.fromScn ? '（依跑團日期）' : ''}</span>` : '', o.guest ? `<span>出現在 ${esc(o.owner.name)} 的${esc(o.tab.name)}</span>` : '', o.kind !== 'run' && scnName(o.x.scn) ? `<span>${esc(scnName(o.x.scn))}</span>` : '', o.kind === 'gallery' && o.x.artist ? `<span>繪師：${esc(o.x.artist)}</span>` : '', o.kind === 'run' && o.x.kp ? `<span>KP：${esc(o.x.kp)}</span>` : ''
        ].filter(Boolean).join('');
        const play = o.kind === 'bgm' ? `<button class="btn sm pri" data-t="play" data-k="${o.owner.id}/${o.tab.id}/${o.x.id}">播放</button>` : '';
        return `<div class="wk"><div class="th${ytPic(o) ? ' yt' : ''}">${thumb(o)}</div><div class="t">${title}<div class="m">${meta}</div></div><div class="row" style="flex-wrap:nowrap">${play}${editBtn(o, c)}</div></div>`
    }
    function worksView(c) {
        const all = works(c),
        kinds = Object.keys(KN).filter(k => all.some(o => o.kind === k));
        if (wf !== 'all' && !kinds.includes(wf))
            wf = 'all';
        const list = all.filter(o => wf === 'all' || o.kind === wf),
        dated = list.filter(o => o.k).sort((a, b) => newest ? b.k.localeCompare(a.k) : a.k.localeCompare(b.k)),
        undated = list.filter(o => !o.k);
        let y = '',
        h = '';
        dated.forEach(
            o => {
                const yy = o.k.slice(0, 4);
                if (yy !== y) {
                    y = yy;
                    h += `<div class="wyr">${yy}</div>`
                }
                h += row(o,
                c)
            }
        );
        const chips = kinds.length > 1 ? `<div class="fchips">${[['all', '全部'],
        ...kinds.map(k =>[k, KN[k]])].map(([k, l]) => `<button class="${k === wf ? 'on' : ''}" data-tla="wf" data-id="${k}">${l}</button>`).join('')}<button data-tla="order" style="margin-left:auto">${newest ? '新 → 舊' : '舊 → 新'}</button></div>` : '';
        return `<p class="note">自動收集圖片、故事、影片、BGM 和跑團紀錄</p>${chips}
 ${dated.length ? h : empty(all.length ? '這一類還沒有填日期的項目。' : '還沒有作品或跑團紀錄。')}
 ${undated.length ? `<details class="nodate"${dated.length ? '' : ' open'}><summary>${undated.length} 筆沒有日期，不會排進時間線${EDIT ? '（按鉛筆補日期）' : ''}</summary>${undated.map(o => row(o, c)).join('')}</details>` : ''}`
    }

    function cTime2(c, t) {
        const nL = lifeOf(c).length,
        nW = works(c).filter(o => o.k).length;
        /* 收藏作品的角色只看人生軌跡，沒有創作紀錄 */
        const solo = (S.col || []).some(x => x.id === c.id),
        view = solo ? 'life' : mode;
        const add = view === 'life' ? E(`<button class="btn pri" data-tla="add" data-c="${c.id}">${ic('plus')}新增事件</button>`) : '';
        return `<div class="sec-h"><h2>${ed('tab:' + c.id + ':' + t.id, t.name)}</h2>${add}</div>
 ${solo ? '' : `<div class="tlm" role="tablist"><button role="tab" aria-selected="${mode === 'life'}" class="${mode === 'life' ? 'on' : ''}" data-tla="mode" data-id="life">人生軌跡<span>${nL}</span></button><button role="tab" aria-selected="${mode === 'works'}" class="${mode === 'works' ? 'on' : ''}" data-tla="mode" data-id="works">創作紀錄<span>${nW}</span></button></div>`}
 ${view === 'life' ? lifeView(c) : worksView(c)}`
    }
    const tb2 = tabBody;
    tabBody = (c, t, i) => t.type === 'timeline' ? cTime2(c, t) : tb2(c, t, i);
    window.tlCount = c => lifeOf(c).length + works(c).filter(o => o.k).length;

    /* ---------- 新增／編輯人生事件 ---------- */
    function lifeForm(cid, eid) {
        const c = C(cid),
        found = eid ? findEv(eid) : null,
        e = found ? found.e : null,
        w0 = found ? found.w : null,
        p = e ? perOf(e, cid) : {};
        const sel = new Set(e ? e.chars : [cid]),
        list = lifeOf(c);
        const others = S.chars.filter(o => o.id !== cid);
        const solo = (S.col || []).some(x => x.id === cid);
        const who = others.length ? fldD('一起在場的角色', charPick([...sel], cid), '勾選的角色時間線也會出現這個事件，內容共用') : '';
        const pos = e ? '' : fld(
            '放在',
            `<select name="pos"><option value="end">最後面</option><option value="start">最前面</option>${list.map(o => `<option value="${o.e.id}">「${esc(o.e.title)}」之後</option>`).join('')}</select>`, '只影響這位角色，之後也可以長按事件拖曳調整'
        );
        modal(
            {
                title: e ? '編輯事件' : '新增人生事件',
                body: fld('事件',
                inp('title', e?.title || '', '例如：第一次見面')) + fld('時間（共同）',
                inp('date', e?.date || '', '例如：2019 年春、霧港曆 318 年冬')) + fld('說明',
                ta('desc', e?.desc || '', 4)) + (solo ? '' : fld('屬於哪個劇本（可不選）',
                scnSel(w0 ? w0.id : ''),
                '選了劇本，事件也會出現在那個劇本的時間線')) + who + pos + `<div class="pofw" style="margin-top:0"><b style="font-size:15px">${esc(c.name)}的版本（選填，留空就用共同的內容）</b>${fld('時間',
                inp('pdate',
                p.date || '',
                '例如：17 歲'))}${fld('感想',
                ta('pnote',
                p.note || '',
                3,
                '例如：以為只是偶遇'))}</div>`, onOk: f => {
                    const v = vals(f);
                    if (!need(v.title,
                    '請填寫事件名稱'))
                        return false;
                    const chars = [cid,
                    ...pickedIds(f)];
                    const x = e || {
                        id: uid(),
                        per: {}
                    };
                    Object.assign(x,
                    {
                        title: v.title.trim(),
                        date: v.date.trim(),
                        desc: v.desc,
                        chars
                    });
                    x.per = x.per || {};
                    const pd = v.pdate.trim(),
                    pn = v.pnote.trim();
                    if (pd || pn)
                        x.per[cid] = {
                            date: pd,
                            note: pn
                        };
                    else
                        delete x.per[cid];
                    Object.keys(x.per).forEach(k => {
                        if (!chars.includes(k))
                            delete x.per[k]
                    });
                    const w1 = solo ? w0 : v.scn && W(v.scn) || null;
                    if (!e || w1 !== w0) {
                        if (e) {
                            if (w0)
                                w0.events = w0.events.filter(y => y !== x);
                            else
                                S.life = S.life.filter(y => y !== x)
                        }
                        if (w1)
                            w1.events.push(x);
                        else
                            S.life.push(x)
                    }
                    if (!e) {
                        lifeOf(c);
                        c.lifeOrder = c.lifeOrder.filter(y => y.id !== x.id);
                        const it = {
                            id: x.id
                        };
                        if (v.pos === 'start')
                            c.lifeOrder.unshift(it);
                        else {
                            const i = c.lifeOrder.findIndex(y => y.id === v.pos);
                            i < 0 ? c.lifeOrder.push(it) : c.lifeOrder.splice(i + 1,
                            0,
                            it)
                        }
                    }
                    save();
                    render()
                }
            }
        )
    }
    function lifeDel(cid, eid) {
        const c = C(cid),
        o = findEv(eid);
        if (!o)
            return;
        const e = o.e;
        const kill = () => {
            if (o.w)
                o.w.events = o.w.events.filter(y => y !== e);
            else
                S.life = S.life.filter(y => y !== e);
            save();
            render()
        };
        if (e.chars.length < 2)
            return confirmDel(kill);
        const el = modal(
            {
                title: '這個事件還有其他角色',
                ok: `只移除${c.name}`,
                body: `<p>「${esc(e.title)}」也在 ${e.chars.filter(id => id !== cid).map(C).filter(Boolean).map(x => esc(x.name)).join('、')} 的時間線上。</p><button type="button" class="btn danger" data-kill>整個事件刪除</button>`, onOk: () => {
                    e.chars = e.chars.filter(id => id !== cid);
                    if (e.per)
                        delete e.per[cid];
                    save();
                    render()
                }
            }
        );
        el.querySelector('[data-kill]').addEventListener('click', () => {
            el.close();
            kill()
        })
    }
    document.addEventListener(
        'click',
        ev => {
            const b = ev.target.closest('[data-tla]');
            if (!b)
                return;
            const d = b.dataset;
            if (d.tla === 'mode') {
                mode = d.id;
                render()
            } else
                if (d.tla === 'wf') {
                    wf = d.id;
                    render()
                } else
                    if (d.tla === 'order') {
                        newest = !newest;
                        render()
                    } else
                        if (d.tla === 'add')
                            lifeForm(d.c);
                        else
                            if (d.tla === 'edit')
                                lifeForm(d.c, d.id);
                            else
                                if (d.tla === 'del')
                                    lifeDel(d.c, d.id)
        }
    );

    /* 劇本頁的事件表單：讓舊的 per 資料保留、移除角色時一起清掉 */
    const removeChars0 = removeChars;
    removeChars = ids => {
        removeChars0(ids);
        (S.life || []).forEach(
            e => {
                e.chars = e.chars.filter(id => !ids.has(id));
                ids.forEach(id => {
                    if (e.per)
                        delete e.per[id]
                })
            }
        );
        S.life = (S.life || []).filter(e => e.chars.length)
    };

    /* ---------- 圖片拍攝日期 ---------- */
    const ok = (y, m, d) => y > 1980 && y <= new Date().getFullYear() + 1 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
    const fmtD = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    function tiff(dv, t) {
        try {
            const le = dv.getUint16(t) === 0x4949,
            u16 = o => dv.getUint16(t + o, le),
            u32 = o => dv.getUint32(t + o, le);
            if (u16(2) !== 42)
                return '';
            const found = {};
            const ifd = (off, depth) => {
                if (!off || depth > 2 || t + off + 2 > dv.byteLength)
                    return;
                const n = u16(off);
                for (let i = 0; i < n; i++) {
                    const e = off + 2 + i * 12;
                    if (t + e + 12 > dv.byteLength)
                        break;
                    const tag = u16(e),
                    cnt = u32(e + 4);
                    if (tag === 0x8769)
                        ifd(u32(e + 8), depth + 1);
                    else
                        if ((tag === 0x9003 || tag === 0x9004 || tag === 0x0132) && cnt >= 10) {
                            const at = t + (cnt > 4 ? u32(e + 8) : e + 8);
                            let s = '';
                            for (let k = 0; k < Math.min(cnt, 20) && at + k < dv.byteLength; k++)
                                s += String.fromCharCode(dv.getUint8(at + k));
                            found[tag] = s
                        }
                }
            };
            ifd(u32(4), 0);
            for (const tag of [0x9003, 0x9004, 0x0132]) {
                const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(found[tag] || '');
                if (m && ok(+m[1], +m[2], +m[3]))
                    return fmtD(+m[1], +m[2], +m[3])
            }
        } catch (e) {}
        return ''
    }
    function xmp(text) {
        const m = /(?:DateTimeOriginal|CreateDate|DateCreated|Creation Time)["'>=:\s]{1,6}(\d{4})[-:](\d{2})[-:](\d{2})/.exec(text);
        return m && ok(+m[1], +m[2], +m[3]) ? fmtD(+m[1], +m[2], +m[3]) : ''
    }
    async function shotDate(file) {
        try {
            const buf = await file.slice(0, 1024 * 1024).arrayBuffer(),
            dv = new DataView(buf),
            n = buf.byteLength,
            txt = () => new TextDecoder('latin1').decode(buf);
            const str = (o, l) => {
                let s = '';
                for (let i = 0; i < l && o + i < n; i++)
                    s += String.fromCharCode(dv.getUint8(o + i));
                return s
            };
            if (n > 4 && dv.getUint16(0) === 0xFFD8) {
                let o = 2;
                while (o + 4 < n && dv.getUint8(o) === 0xFF) {
                    const mk = dv.getUint8(o + 1),
                    len = dv.getUint16(o + 2);
                    if (mk === 0xDA)
                        break;
                    if (mk === 0xE1 && str(o + 4, 6) === 'Exif\0\0') {
                        const r = tiff(dv, o + 10);
                        if (r)
                            return r
                    }
                    o += 2 + len
                }
            } else
                if (n > 8 && str(1, 3) === 'PNG') {
                    let o = 8;
                    while (o + 8 < n) {
                        const len = dv.getUint32(o),
                        ty = str(o + 4, 4);
                        if (ty === 'eXIf') {
                            const r = tiff(dv, o + 8);
                            if (r)
                                return r
                        }
                        if (ty === 'IDAT' || ty === 'IEND')
                            break;
                        o += 12 + len
                    }
                } else
                    if (n > 12 && str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') {
                        let o = 12;
                        while (o + 8 < n) {
                            const ty = str(o, 4),
                            len = dv.getUint32(o + 4, true);
                            if (ty === 'EXIF') {
                                const st = str(o + 8, 6) === 'Exif\0\0' ? o + 14 : o + 8,
                                r = tiff(dv, st);
                                if (r)
                                    return r
                            }
                            o += 8 + len + (len & 1)
                        }
                    }
            return xmp(txt())
        } catch (e) {
            return ''
        }
    }
    window.shotDate = shotDate;

    /* 單張：選圖片後，日期欄空著就自動帶入 */
    document.addEventListener(
        'change',
        async ev => {
            const t = ev.target;
            if (t.type !== 'file' || !t.dataset.img || !t.files || !t.files[0])
                return;
            const f = t.form;
            if (!f || !f.elements.date || !f.elements.artist)
                return;
            const d = await shotDate(t.files[0]),
            inp = f.elements.date;
            if (inp.value.trim() && inp.dataset.auto !== '1')
                return;
            inp.value = d || today();
            inp.dataset.auto = '1';
            mark(inp, d);
            toast(d ? '已帶入照片的拍攝日期：' + d : '這張圖沒有拍攝日期，先填今天，可以再改')
        },
        true
    );
    /* 在日期欄下面標示日期是從哪來的；手動改過就拿掉 */
    function mark(inp, d) {
        inp.title = d ? '照片的拍攝日期' : '沒有拍攝日期，先填今天';
        inp.style.borderColor = d ? '' : 'color-mix(in srgb,var(--ac) 45%,var(--line))';
        const lb = inp.closest('.fl');
        let s = lb && lb.querySelector('[data-dsrc]');
        if (lb && !s) {
            s = document.createElement('small');
            s.dataset.dsrc = '';
            lb.appendChild(s)
        }
        if (s)
            s.textContent = inp.title;
        inp.addEventListener(
            'input',
            () => {
                inp.dataset.auto = '';
                inp.title = '';
                inp.style.borderColor = '';
                if (s)
                    s.textContent = ''
            },
            {
                once: true
            }
        )
    }
    /* 一次多張：記住每張圖對應的檔案，開出視窗後逐張填日期 */
    const FILE_OF = new Map();
    const rm0 = readMany;
    readMany = (fs, max, cb) => rm0(fs, max, (u, file) => {
        FILE_OF.set(u, file);
        cb(u, file)
    });
    const gb0 = galBatch;
    galBatch = async(...a) => {
        await gb0(...a);
        const el = [...document.querySelectorAll('.ov')].pop();
        if (!el)
            return;
        let n = 0,
        tot = 0;
        const items = [...el.querySelectorAll('.bitem')];
        await Promise.all(
            items.map(
                async b => {
                    const img = b.querySelector('img'),
                    file = FILE_OF.get(img && img.getAttribute('src')),
                    inp = b.querySelector('input[name^="date_"]');
                    if (!file || !inp)
                        return;
                    tot++;
                    const d = await shotDate(file);
                    if (inp.value.trim())
                        return;
                    inp.value = d || today();
                    mark(inp, d);
                    if (d)
                        n++
                }
            )
        );
        FILE_OF.clear();
        if (tot)
            toast(n === tot ? `已帶入 ${n} 張的拍攝日期` : n ? `${n} 張帶入拍攝日期，${tot - n} 張沒有，先填今天` : '這批圖都沒有拍攝日期，先填今天，可以再改')
    };
})();