/* 收藏：看過／想看的動漫、小說、漫畫。資料放在 S.col，跟角色、劇本分開 */
(() => {
    const ST = ['想看', '在看', '看完', '棄坑'];
    let ft = '', fs = '', fg = '', fopen = false;
    const tagsOf = x => (x.tags || '').split(/[,，、\s]+/).filter(Boolean);
    const uniq = a => [...new Set(a.filter(Boolean))];
    /* 類型可以多個，存成「小說、漫畫」；舊資料的單一類型不用轉換 */
    const typesOf = v => uniq(String(v || '').split(/[,，、]+/).map(s => s.trim()));
    /* 一行一個連結，可在網址前後寫名稱 */
    const linksOf = x => (x.links || '').split('\n').map(l => {
        const url = (l.match(/https?:\/\/\S+/) || [])[0];
        return url && { url, name: l.replace(url, '').trim() }
    }).filter(Boolean);
    const thumbUrl = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    const everyone = () => Array.isArray(S.col) ? S.col : (S.col = []);
    const items = () => everyone().filter(x => !x.of);
    const kids = w => everyone().filter(x => x.of === w.id);
    function cover(x) {
        if (x.avatar)
            return `<img ${IM(x.avatar)} alt="" loading="lazy" decoding="async">`;
        const id = linksOf(x).map(l => yt(l.url)).find(Boolean);
        return id ? `<img src="${thumbUrl(id)}" alt="" loading="lazy">` : `<span>${esc(x.name.slice(0, 2))}</span>`
    }
    const stars = x => x.rating ? '★'.repeat(+x.rating) : '';
    const meta = x => esc([x.type, x.status, x.progress].filter(Boolean).join('・'));
    function card(x, list) {
        const q = esc([x.name, x.maker, ...x.tags, ...kids(x).map(c => c.name)].join(' ').toLowerCase());
        return `<a class="co${list ? ' row1' : ''}" href="#c-${x.id}" data-q="${q}"><span class="cv2">${cover(x)}</span><span class="ct"><b>${esc(x.name)}</b><small>${meta(x)}</small><small class="st">${stars(x)}</small></span></a>`
    }
    const chips = (key, cur, vals) => vals.length ? `<div class="fchips cofil">${['', ...vals].map(v => `<button type="button" data-act="colF" data-k="${key}" data-v="${esc(v)}" class="${v === cur ? 'on' : ''}">${esc(v || '全部' + key)}</button>`).join('')}</div>` : '';
    function view() {
        const all = items(),
        list = all.filter(x => (!ft || typesOf(x.type).includes(ft)) && (!fs || x.status === fs) && (!fg || x.tags.includes(fg))),
        isList = lay('collection') === 'list',
        filters = chips('類型', ft, uniq(all.flatMap(x => typesOf(x.type)))) + chips('狀態', fs, ST.filter(s => all.some(x => x.status === s))) + chips('標籤', fg, uniq(all.flatMap(x => x.tags))),
        n = [ft, fs, fg].filter(Boolean).length;
        return `<section class="band"><div class="sec-h phead"><h2>收藏</h2><div class="row">${filters ? `<button type="button" class="hicon${n ? ' on' : ''}" data-act="colFilter" aria-controls="colfil" aria-expanded="${fopen}" title="篩選" aria-label="篩選${n ? `（已選 ${n} 項）` : ''}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>${n ? `<small>${n}</small>` : ''}</button>` : ''}${E(`<button class="btn sm pri" data-act="colAdd">${ic('plus')}新增作品</button>`)}</div>
<label class="colsearch">${ic('search')}<input type="search" id="colq" placeholder="搜尋作品名、作者、標籤、角色" aria-label="搜尋收藏"></label><div class="row vbar">${layBar('collection')}</div></div>
<div id="colfil"${fopen ? '' : ' hidden'}>${filters}</div>
${list.length ? `<div class="${isList ? 'lrows' : 'cogrid'}" data-colgrid="collection"${colsStyle('collection')}>${list.map(x => card(x, isList)).join('')}</div>` : empty(all.length ? '沒有符合的作品。' : '還沒有收藏的作品。')}</section>`
    }
    function form(x) {
        const n = !x, o = x || {};
        const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([v, t]) => `<option value="${v}" ${String(cur ?? '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
        const types = uniq(['動漫', '小說', '漫畫', ...items().flatMap(i => typesOf(i.type))]);
        const typeChips = `<input name="type" value="${esc(o.type || '')}" placeholder="點下面選，或輸入新類型（用、分隔）" aria-label="類型"><div class="fchips cofil cotypes">${types.map(t => `<button type="button" data-cotype="${esc(t)}" class="${typesOf(o.type).includes(t) ? 'on' : ''}" aria-pressed="${typesOf(o.type).includes(t)}">${esc(t)}</button>`).join('')}</div>`;
        const area = (n, ph) => `<textarea name="${n}" rows="3" placeholder="${ph}">${esc(o[n] || '')}</textarea>`;
        modal({
            title: n ? '新增作品' : '封面與作品資料',
            body: fld('作品名', inp('name', o.name || ''))
                + fldD('類型', typeChips)
                + fld('狀態', sel('status', ST.map(s => [s, s]), o.status || '看完'))
                + fldD('封面', imgF('avatar', o.avatar, 1200))
                + fld('動畫觀看連結', area('links', '第一季 https://youtu.be/…'), '一行一個')
                + fld('漫畫／小說連結', area('read', '原作漫畫 https://…'), '一行一個')
                + fld('作者／製作公司', inp('maker', o.maker || ''))
                + fld('進度', inp('progress', o.progress || ''))
                + fld('評分', sel('rating', [['', '未評分'], ...[5, 4, 3, 2, 1].map(i => [String(i), '★'.repeat(i)])], o.rating))
                + fld('看完日期', inp('date', o.date || ''))
                + fld('標籤', inp('tags', (o.tags || []).join(' '))),
            onOk: f => {
                const v = vals(f);
                if (!need(v.name, '請填寫作品名'))
                    return false;
                v.tags = tagsOf(v);
                v.type = typesOf(v.type).join('、');
                if (n) {
                    const w = { id: uid(), fields: [], refs: [], relations: [], paros: [], ...v, tabs: [['cast', '角色'], ['rel', '關係'], ['gallery', '圖庫'], ['bgm', 'BGM'], ['links', '連結']].map(t => newTab(...t)), relTab: 1 };
                    everyone().unshift(w);
                    save();
                    go('c-' + w.id)
                } else {
                    Object.assign(x, v);
                    save();
                    render()
                }
            }
        })
    }
    function charForm(w, c) {
        modal({
            title: c ? '編輯角色' : '新增角色',
            body: fld('名字', inp('name', c?.name || '')) + fldD('主圖', imgF('avatar', c?.avatar, 1200)),
            onOk: f => {
                const v = vals(f);
                if (!need(v.name, '請填名字'))
                    return false;
                if (c)
                    Object.assign(c, v);
                else
                    everyone().push({ id: uid(), of: w.id, tags: [], fields: [], refs: [], relations: [], paros: [], ...v, lifeRel: 1, tabs: [newTab('intro'), newTab('gallery'), newTab('timeline', '人生軌跡'), newTab('rel')] });
                save();
                render()
            }
        })
    }
    /* ---------- 借用角色頁：只在作品和它的角色之間找資料 ---------- */
    const mine = id => (S.col || []).find(x => x.id === id);
    const inWork = (x, fn) => {
        const keep = S.chars, w = x.of || x.id;
        S.chars = everyone().filter(y => y.id === w || y.of === w);
        try { return fn() } finally { S.chars = keep }
    };
    /* 拿掉「經歷過的劇本／模組」區塊；作品角色的介紹頁最下面改放人生軌跡 */
    const fixPage = (html, life, work) => {
        const box = document.createElement('template');
        box.innerHTML = html;
        if (life)
            box.content.querySelector('section.band')?.insertAdjacentHTML('beforeend', `<div style="margin-top:44px">${life}</div>`);
        /* 沒有內容的標籤列會把返回鍵往上撐，拿掉讓它靠近名字 */
        box.content.querySelectorAll('.chead .info>.tags:empty').forEach(t => t.remove());
        /* 作品角色的關係不掛劇本，「未指定劇本」字樣一起拿掉 */
        box.content.querySelectorAll('.rel .w').forEach(s => s.textContent === '未指定劇本' && s.remove());
        box.content.querySelectorAll('h2,h3').forEach(h => {
            if (!/^經歷過的(劇本|模組)/.test(h.textContent.trim()))
                return;
            const part = h.closest('section:not(.band)') || h.closest('.long>div') || h.parentElement;
            const wrap = part.parentElement;
            part.remove();
            if (wrap && wrap.classList.contains('long') && !wrap.children.length)
                wrap.remove()
        });
        /* 作品頁的頂部做成跟劇本頁一樣的封面橫幅 */
        const head = work && box.content.querySelector('.chead');
        if (head) {
            const id = !work.avatar && linksOf(work).map(l => yt(l.url)).find(Boolean),
            src = work.avatar ? U(work.avatar) : id ? thumbUrl(id) : '';
            const top = document.createElement('section');
            top.className = 'whead cowork';
            top.innerHTML = `${src ? `<div class="bg"><img src="${esc(src)}" alt=""></div>` : ''}<div class="in"></div>`;
            top.querySelector('.in').append(...head.querySelector('.info').childNodes);
            head.replaceWith(top);
            /* 順序：標題、簡介、作者、類型／狀態／評分、標籤 */
            const sub = top.querySelector('.sub');
            if (sub)
                top.querySelector('h1').after(sub)
        }
        return box.innerHTML
    };
    const char1 = vChar;
    vChar = (c, tab, item) => {
        if (!mine(c.id))
            return char1(c, tab, item);
        const w = c.of && mine(c.of);
        let life = null;
        if (w) {
            life = c.tabs.find(x => x.type === 'timeline');
            if (!life)
                c.tabs.push(life = newTab('timeline', '人生軌跡'))
        }
        let life2 = '';
        let h = inWork(c, () => {
            /* 人生軌跡不再單獨佔一個分頁（資料還是存在原本的地方） */
            const tabs = c.tabs;
            if (life)
                c.tabs = tabs.filter(x => x !== life);
            const cur = c.tabs.find(x => x.id === tab) || c.tabs[0];
            let page;
            try { page = char1(c, tab, item) } finally { c.tabs = tabs }
            const home = c.tabs.find(x => x.type === 'intro') || c.tabs[0];
            if (life && cur === home)
                life2 = tabBody(c, life);
            return page
        })
            .replace(`href="#">${ic('back')}所有角色`, `href="#${w ? 'c-' + w.id : 'collection'}">${ic('back')}${w ? esc(w.name) : '所有收藏'}`)
            .replace('data-act="editChar"', 'data-act="colEdit"').replace('主圖、標籤與劇本', w ? '主圖與名字' : '封面與作品資料')
            .replace('data-act="delChar"', 'data-act="colDel"');
        if (!w)
            h = h.replace('刪除角色', '刪除作品').replace('</h1>', `</h1>${c.maker ? `<p class="comaker">${esc(c.maker)}</p>` : ''}<p class="cometa">${meta(c)} <span style="color:var(--ac)">${stars(c)}</span></p>`);
        /* 放在最後：重新整理過的 HTML 會讓上面的文字取代對不到 */
        return fixPage(h, life2, !w && c)
    };
    const pick1 = charPick;
    charPick = (sel, ownerId) => {
        const c = mine(ownerId);
        if (!c)
            return pick1(sel, ownerId);
        const list = kids({ id: c.of || c.id }).filter(k => k.id !== ownerId);
        return list.length ? `<div class="pick" data-cp data-owner="${ownerId}"><div class="cpick">${list.map(k => pickChip(k, ownerId, (sel || []).includes(k.id))).join('')}</div></div>` : '<p class="note" style="margin:0">先到作品的「角色」分頁新增角色。</p>'
    };
    TYPES.cast = { name: '角色', label: '喜歡的角色' };
    TYPES.links = { name: '連結', label: '作品連結' };
    const linkList = text => linksOf({ links: text }).map((l, i) => {
        const id = yt(l.url);
        return `<a class="coln" href="${esc(l.url)}" target="_blank" rel="noopener">${id ? `<img src="${thumbUrl(id)}" alt="">` : '<i>▶</i>'}<span>${esc(l.name || '連結 ' + (i + 1))}</span></a>`
    }).join('');
    const body1 = tabBody;
    tabBody = (c, t, i) => {
        if (t.type === 'links')
            return `<div class="sec-h">${H(c, t)}${E('<button class="btn sm pri" data-act="colEdit">編輯連結</button>')}</div><h3>動畫</h3>${linkList(c.links) || empty('還沒有連結。')}<h3>漫畫／小說</h3>${linkList(c.read) || empty('還沒有連結。')}`;
        /* 作品的關係圖：自動收集作品裡所有角色的關係，資料還是存在各個角色身上 */
        if (t.type === 'rel' && !c.of) {
            const ks = kids(c);
            if (ks.length < 2)
                return `<div class="sec-h">${H(c, t)}</div>${empty('作品裡至少要有兩位角色才能畫關係圖，先到「角色」分頁新增。')}`;
            const ids = new Set(ks.map(k => k.id)), by = id => ks.find(k => k.id === id);
            const rows = ks.flatMap(a => (a.relations || []).filter(r => ids.has(r.to) && r.to !== a.id).map(r => ({ a, r })));
            const key = 'col' + c.id;
            GR.push({ key, nodes: ks, edges: relEdges(rows.map(({ a, r }) => ({ o: a.id, t: r.to, r }))), center: null });
            const list = rows.map(({ a, r }) => {
                const o = by(r.to);
                return `<div class="rel"><a class="ra" href="#c-${a.id}" aria-label="${esc(a.name)}">${pic(a.avatar, a.name)}</a><div><a class="nm" href="#c-${a.id}">${esc(a.name)}</a> → <a class="nm" href="#c-${o.id}">${esc(o.name)}</a>${r.label ? `<div><b>${esc(r.label)}</b>${r.mutual ? ' <span class="w">雙向</span>' : ''}${!r.mutual && r.rlabel ? ` <span class="w">對方：${esc(r.rlabel)}</span>` : ''}</div>` : ''}${r.note ? `<p>${esc(r.note)}</p>` : ''}</div>${E(`<span><button class="ib sm" data-t="rel" data-k="${a.id}/${r.id}" aria-label="編輯">${ic('edit')}</button><button class="ib sm" data-t="relDel" data-k="${a.id}/${r.id}" aria-label="刪除">${ic('trash')}</button></span>`) || '<span></span>'}</div>`
            }).join('');
            return `<div class="sec-h">${H(c, t)}${E(`<button class="btn sm pri" data-act="colLink">${ic('plus')}牽線</button>`)}</div><div class="fig" data-graph="${key}" data-title="${esc(c.name)}・關係圖"><svg role="img" aria-label="角色關係圖"></svg></div>${list ? `<div class="rels" style="margin-top:18px">${list}</div>` : empty('還沒有關係，按「牽線」幫角色連起來。')}`
        }
        if (t.type === 'cast') {
            const list = kids(c);
            return `<div class="sec-h">${H(c, t)}${E('<button class="btn sm pri" data-act="colChar">新增角色</button>')}</div>${list.length ? `<div class="cogrid">${list.map(k => `<a class="co" href="#c-${k.id}"><span class="cv2">${cover(k)}</span><b>${esc(k.name)}</b></a>`).join('')}</div>` : empty('還沒有角色。')}`
        }
        return body1(c, t, i)
    };
    A.colAdd = () => form();
    A.colEdit = () => {
        const c = C(R.id);
        c.of ? charForm(mine(c.of), c) : form(c)
    };
    A.colChar = () => charForm(C(R.id));
    /* 在作品關係圖牽線：選起點角色後，用角色自己的「新增關係」表單，存進那位角色的關係裡 */
    A.colLink = () => {
        const ks = kids(C(R.id));
        if (ks.length < 2)
            return toast('作品裡至少要有兩位角色');
        modal({
            title: '從哪位角色牽線？', ok: '下一步',
            body: fld('角色', `<select name="from">${ks.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select>`),
            onOk: f => { relForm(vals(f).from, null, '') }
        })
    };
    A.colDel = () => {
        const c = C(R.id);
        confirmBox('刪除', `確定刪除「${c.name}」？會移到垃圾桶，40 天內可以在設定頁復原。`, () => {
            trashCol(c);
            S.col = everyone().filter(x => x !== c && x.of !== c.id);
            S.col.forEach(x => x.tabs.forEach(t => t.items.forEach(g => g.with && (g.with = g.with.filter(id => id !== c.id)))));
            save();
            go(c.of ? 'c-' + c.of : 'collection')
        })
    };
    /* ---------- 舊版收藏資料轉成角色頁格式 ---------- */
    const norm1 = norm;
    norm = d => {
        const o = norm1(d);
        const list = [];
        (Array.isArray(o.col) ? o.col : []).forEach(x => {
            if (x.tabs)
                return list.push(x);
            const cast = x.cast || tagsOf({ tags: x.chars }).map(name => ({ id: uid(), name }));
            const tab = (type, name, items = []) => ({ id: uid(), type, name, items, body: '' });
            list.push({
                ...x, name: x.title, avatar: x.cover || '', subtitle: x.short || '', tags: tagsOf(x),
                fields: [['心得', x.review], ['劇透心得', x.spoiler]].filter(f => f[1]).map(([label, value]) => ({ id: uid(), label, value, long: true })),
                tabs: [tab('intro', '心得'), tab('gallery', '圖庫', (x.pics || []).map(p => ({ ...p, with: p.feat || [] }))), tab('cast', '角色'), tab('bgm', 'BGM', x.bgm || []), tab('links', '連結')]
            });
            cast.forEach(k => list.push({ id: k.id, of: x.id, name: k.name, avatar: k.img || '', tabs: [tab('intro', '介紹'), tab('gallery', '圖庫')] }))
        });
        o.col = norm1({ chars: list, worlds: [], templates: [], spriteTab: 1 }).chars;
        /* 之前自動補上的空白立繪分頁拿掉 */
        o.col.forEach(c => c.tabs = c.tabs.filter(t => t.type !== 'sprites' || (t.items || []).length));
        /* 作品不需要心得分頁；角色分頁排最前面（只調整一次，之後可自己排） */
        o.col.filter(c => !c.of).forEach(c => {
            c.tabs = c.tabs.filter(t => t.type !== 'intro');
            if (!c.castFirst) {
                c.tabs.sort((a, b) => (b.type === 'cast') - (a.type === 'cast'));
                c.castFirst = 1
            }
        });
        /* 既有的作品補上「關係」分頁，排在角色後面（只補一次，之後可自己排或刪） */
        o.col.filter(c => !c.of && !c.relTab).forEach(c => {
            if (!c.tabs.some(t => t.type === 'rel')) {
                const i = c.tabs.findIndex(t => t.type === 'cast');
                c.tabs.splice(i + 1, 0, newTab('rel', '關係'))
            }
            c.relTab = 1
        });
        /* 作品角色補上人生軌跡和關係圖，排在 IF 前面（只補一次） */
        o.col.filter(c => c.of && !c.lifeRel).forEach(c => {
            const add = [['timeline', '人生軌跡'], ['rel', '關係']].filter(([type]) => !c.tabs.some(t => t.type === type)).map(t => newTab(...t));
            const i = c.tabs.findIndex(t => t.type === 'paro');
            c.tabs.splice(i < 0 ? c.tabs.length : i, 0, ...add);
            c.lifeRel = 1
        });
        /* 作品角色的「關係」排到「IF 線」前面（只換一次，之後可自己排） */
        o.col.filter(c => c.of && !c.relFirst).forEach(c => {
            const r = c.tabs.findIndex(t => t.type === 'rel'),
            f = c.tabs.findIndex(t => t.type === 'ifline');
            if (r < 0 || f < 0)
                return;
            if (r > f)
                [c.tabs[r], c.tabs[f]] = [c.tabs[f], c.tabs[r]];
            c.relFirst = 1
        });
        return o
    };
    /* 新增／編輯關係時，只能選同一部作品的角色，也不列 TRPG 劇本 */
    const rel1 = relForm;
    relForm = (cid, rid, wid) => {
        const c = mine(cid);
        if (!c)
            return rel1(cid, rid, wid);
        const chars = S.chars, worlds = S.worlds;
        S.chars = kids({ id: c.of });
        S.worlds = [];
        const before = document.querySelectorAll('.ov').length;
        try { rel1(cid, rid, wid) } finally { S.chars = chars; S.worlds = worlds }
        const boxes = document.querySelectorAll('.ov');
        if (boxes.length > before)
            boxes[boxes.length - 1].querySelector('[name=scn]')?.closest('.fl').remove()
    };
    DEF_L.navCol = '收藏';
    NAV.push(['collection', 'navCol']);
    const parse1 = parse;
    parse = h => (h || '').replace(/^#/, '') === 'collection' ? { v: 'collection' } : parse1(h);
    const home1 = vHome;
    vHome = () => R.v === 'collection' ? view() : home1();
    /* 只開合篩選區，不重畫，搜尋框裡打的字才不會不見 */
    A.colFilter = () => {
        fopen = !fopen;
        document.getElementById('colfil').hidden = !fopen;
        document.querySelector('[data-act=colFilter]').setAttribute('aria-expanded', fopen)
    };
    A.colF = d => {
        if (d.k === '類型') ft = d.v;
        else if (d.k === '狀態') fs = d.v;
        else fg = d.v;
        render()
    };
    /* 類型按鈕和輸入框互相同步 */
    const markTypes = input => {
        const on = typesOf(input.value);
        input.parentElement.querySelectorAll('[data-cotype]').forEach(b => {
            const yes = on.includes(b.dataset.cotype);
            b.classList.toggle('on', yes);
            b.setAttribute('aria-pressed', yes)
        })
    };
    document.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('[data-cotype]');
        if (!b)
            return;
        const input = b.closest('.fl').querySelector('[name=type]'),
        list = typesOf(input.value),
        t = b.dataset.cotype;
        input.value = (list.includes(t) ? list.filter(x => x !== t) : [...list, t]).join('、');
        markTypes(input)
    });
    document.addEventListener('input', e => {
        if (e.target.name === 'type' && e.target.parentElement.querySelector('[data-cotype]'))
            markTypes(e.target);
        if (e.target.id !== 'colq')
            return;
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('.co').forEach(c => c.style.display = c.dataset.q.includes(q) ? '' : 'none')
    });
    document.head.insertAdjacentHTML('beforeend', `<style>
.cogrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:14px}
.co{text-decoration:none;display:flex;flex-direction:column;gap:6px;padding:0;border:0;background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer;min-width:0}
.co .cv2{display:grid;place-items:center;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--soft);color:var(--mut)}
.co img{width:100%;height:100%;object-fit:cover}
.co .ct{display:grid;min-width:0;width:100%}.co b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.co small{color:var(--mut)}.co .st{color:var(--ac)}
.co.row1{flex-direction:row;align-items:center;gap:12px}.co.row1 .cv2{width:56px;flex:none}
.coln{display:flex;align-items:center;gap:12px;margin:8px 0;text-decoration:none;color:var(--ink)}
.coln img,.coln i{width:128px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;flex:none;background:var(--soft);display:grid;place-items:center;font-style:normal}
.co button.cv2{display:grid;place-items:center;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--soft);border:0;padding:0;cursor:pointer}
.chead .coface{display:grid;place-items:center;color:var(--mut)}.coface img{width:100%;height:100%;object-fit:cover}
.copics{columns:2 180px;column-gap:12px}.copics figure{margin:0 0 14px;break-inside:avoid}.copics img{width:100%;border-radius:8px;display:block;cursor:zoom-in}.copics figcaption{display:grid;gap:4px;padding-top:6px;font-size:14px}
.whead .tag{background:rgba(255,255,255,.18);color:#fff}.whead .ced:empty::before{color:rgba(255,255,255,.7)}
/* 封面多半是直式圖，裁切時偏上，臉比較不會被切掉 */
.cowork.whead .bg img{object-position:center 20%}.whead .sub{margin-bottom:8px}.whead p.comaker,.whead p.cometa{font-size:13px;line-height:1.6}
.fchips.cofil{gap:5px;margin-bottom:6px}.fchips.cofil button{font-size:12px;line-height:1.4;padding:3px 10px;min-height:28px}
#colfil:not([hidden]){margin-bottom:14px}
.fchips.cofil.cotypes{display:flex;flex-wrap:wrap;margin:6px 0 0}.cotypes button.on{background:var(--ink);color:var(--bg,#fff);border-color:var(--ink)}
.coplay{display:flex;align-items:center;gap:12px;flex:1;min-width:0;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:0;cursor:pointer}
</style>`)
})();
