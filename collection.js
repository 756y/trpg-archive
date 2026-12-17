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
    const KINDS = [['links', '動畫'], ['read', '漫畫／小說']];
    /* 連結現在存在「連結」分頁的 items 裡；舊的文字欄位第一次打開時搬過來 */
    const allUrls = x => [...(x.tabs || []).filter(t => t.type === 'links').flatMap(t => t.items.map(i => i.url)), ...linksOf(x).map(l => l.url)];
    function linkItems(c, t) {
        let moved = 0;
        KINDS.forEach(([k]) => {
            linksOf({ links: c[k] }).forEach(l => {
                t.items.push({ id: uid(), kind: k, url: l.url, title: l.name, date: (c.linkDates || {})[l.url] || '' });
                moved++
            });
            delete c[k]
        });
        delete c.linkDates;
        if (moved && EDIT)
            save();
        return t.items
    }
    const everyone = () => Array.isArray(S.col) ? S.col : (S.col = []);
    const items = () => everyone().filter(x => !x.of);
    const kids = w => everyone().filter(x => x.of === w.id);
    function cover(x) {
        if (x.avatar)
            return `<img ${IM(x.avatar)} alt="" loading="lazy" decoding="async">`;
        const id = allUrls(x).map(yt).find(Boolean);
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
    /* ---------- 動畫連結：獨立視窗，網址／標題／日期一行對一行 ---------- */
    const listId = u => {
        try {
            const x = new URL(u), l = x.searchParams.get('list');
            /* RD 開頭是 YouTube 自動合輯，API 讀不到 */
            return l && !l.startsWith('RD') && /(^|\.)(youtube\.com|youtu\.be)$/i.test(x.hostname) ? l : ''
        } catch (e) { return '' }
    };
    async function listVideos(id) {
        if (!YT_API_KEY)
            throw Error('沒有 YouTube API 金鑰');
        const out = [];
        let page = '';
        do {
            const j = await ytFetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(id)}&key=${YT_API_KEY}&pageToken=${page}`, 15000);
            if (!j)
                throw Error('讀不到播放清單（私人清單或 API 失敗）');
            for (const it of j.items || []) {
                const at = it.contentDetails.videoPublishedAt; /* 私人、已刪除的影片沒有這個值 */
                if (!at)
                    continue;
                const url = 'https://youtu.be/' + it.contentDetails.videoId;
                const date = new Date(at).toLocaleDateString('sv-SE');
                ytCache.set(url, { title: it.snippet.title, date });
                out.push(url)
            }
            page = j.nextPageToken || ''
        } while (page);
        return out
    }
    /* 新增視窗：每次打開都是空的，網址／標題／日期一行對一行 */
    function linkAdd(c, t) {
        const ta = n => `<textarea name="${n}" rows="5" wrap="off"></textarea>`;
        const bgm = t.type === 'bgm';
        const el = modal({
            title: bgm ? '新增 BGM' : '新增連結',
            body: (bgm ? '' : fld('類別', `<select name="kind">${KINDS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`))
                + fld('連結（一行一個，可貼播放清單）', ta('urls'))
                + fld('標題（一行對應一個連結）', ta('titles'), '<span data-st>貼上 YouTube 連結會自動帶入標題和日期</span>')
                + fld('日期（一行對應一個連結）', ta('dates')),
            onOk: f => {
                const u = urls(), tl = titles.value.split('\n'), d = days.value.split('\n'), kind = bgm ? '' : f.querySelector('[name=kind]').value, kk = bgm ? {} : { kind };
                if (!need(u.length, '請貼上 http 開頭的連結'))
                    return false;
                u.forEach((url, i) => {
                    const g = from.get(url), old = g && t.items.find(x => x.url === url);
                    /* 之前已經匯入過的影片：直接歸進合集，不重複新增 */
                    if (old)
                        Object.assign(old, g, kk);
                    else
                        t.items.push({ id: uid(), ...kk, url, title: (tl[i] || '').trim(), date: dateNorm((d[i] || '').trim()), ...g })
                });
                save();
                render()
            }
        });
        const form = el.querySelector('form'), { urls: box, titles, dates: days } = form.elements,
        st = form.querySelector('[data-st]'), ok = form.querySelector('footer .pri');
        const urls = () => box.value.split(/\s+/).map(safeUrl).filter(Boolean);
        const names = new Map(), when = new Map(), from = new Map();
        const keep = (area, map) => area.addEventListener('input', () => {
            const lines = area.value.split('\n');
            urls().forEach((u, i) => map.set(u, lines[i] || ''))
        });
        keep(titles, names);
        keep(days, when);
        const fill = () => {
            titles.value = urls().map(u => names.get(u) || '').join('\n');
            days.value = urls().map(u => when.get(u) || '').join('\n')
        };
        const lock = b => { ok.disabled = titles.readOnly = days.readOnly = b };
        let seq = 0, timer;
        box.addEventListener('input', () => {
            clearTimeout(timer);
            const n = ++seq;
            fill();
            lock(true);
            timer = setTimeout(async() => {
                st.textContent = '讀取中…';
                let err = '';
                const all = [];
                for (const u of urls()) {
                    const id = listId(u);
                    if (!id) { all.push(u); continue }
                    try {
                        const videos = await listVideos(id);
                        const j = await ytFetch(`https://www.googleapis.com/youtube/v3/playlists?part=snippet&id=${encodeURIComponent(id)}&key=${YT_API_KEY}`, 15000);
                        const g = { list: 'https://www.youtube.com/playlist?list=' + id, listName: j?.items?.[0]?.snippet.title || '播放清單' };
                        videos.forEach(v => from.set(v, g));
                        all.push(...videos)
                    } catch (e) { err = e.message; all.push(u) }
                }
                if (n !== seq)
                    return;
                const list = [...new Set(all)];
                box.value = list.join('\n');
                await Promise.all(list.filter(u => isYt(u) && !listId(u)).map(async u => {
                    const i = await ytInfo(u);
                    if (!names.get(u)) names.set(u, i.title);
                    if (!when.get(u)) when.set(u, i.date)
                }));
                if (n !== seq)
                    return;
                fill();
                lock(false);
                st.textContent = err || `共 ${list.length} 個連結，標題和日期可以自己改`
            }, 500)
        })
    }
    A.colLinks = () => {
        const c = C(R.id), t = c.tabs.find(x => x.id === A.linkTab) || c.tabs.find(x => x.type === 'links');
        linkAdd(c, t)
    };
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
            const id = !work.avatar && allUrls(work).map(yt).find(Boolean),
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
    /* 清單樣式：左邊小預覽圖，右邊標題；data-sk 讓多選生效 */
    const isAudio = u => /\.(mp3|m4a|aac|ogg|oga|wav|flac|opus)([?#]|$)/i.test(u || '');
    /* 每次畫面重畫時，登記每一列的資料；點擊時直接用這份，不用再去查 */
    const PLAY = new Map();
    const linkRow = (c, t, x, i) => {
        const id = yt(x.url), href = esc(x.url), bgm = t.type === 'bgm', key = `${c.id}/${t.id}/${x.id}`;
        const can = !!(id || (bgm && isAudio(x.url)));
        if (can)
            PLAY.set(key, { x, bgm });
        const pa = can ? ' data-cplay' : '';
        const thumb = `<a class="th" href="${href}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"${pa}>${id ? `<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy">` : '↗'}</a>`;
        return `<div class="coln" data-sk="${key}">${thumb}<div class="b"><a class="tt" href="${href}" target="_blank" rel="noopener"${pa}>${esc(x.title || '連結 ' + (i + 1))}</a>${x.date ? `<small>${esc(x.date)}</small>` : ''}<div class="row pact">${acts({ c, t, x })}</div></div></div>`
    };
    /* 同一個播放清單的影片收成一個可折疊合集；展開狀態在重畫後保留 */
    const openLists = new Set();
    const linkGroups = (c, t, list) => {
        const seen = new Set();
        return list.map((x, i) => {
            if (!x.list)
                return linkRow(c, t, x, i);
            if (seen.has(x.list))
                return '';
            seen.add(x.list);
            const g = list.filter(y => y.list === x.list), key = `${c.id}/${t.id}/${x.kind || 'links'}/${x.list}`;
            return `<details class="colist" data-list="${esc(key)}"${openLists.has(key) ? ' open' : ''}><summary><span class="coln-name">${esc(x.listName || '播放清單')}</span><a class="ib sm" href="${esc(x.list)}" target="_blank" rel="noopener" aria-label="在 YouTube 開啟播放清單" title="在 YouTube 開啟播放清單">${ic('link')}</a><small>${g.length} ${t.type === 'bgm' ? '首' : '部'}</small>${E(`<button type="button" class="ib sm" data-listname="${esc(key)}" aria-label="改合集名稱">${ic('edit')}</button><button type="button" class="ib sm" data-listdel="${esc(key)}" aria-label="刪除合集">${ic('trash')}</button>`)}</summary>${g.map((y, n) => linkRow(c, t, y, n)).join('')}</details>`
        }).join('')
    };
    document.addEventListener('toggle', e => {
        const d = e.target;
        if (d.matches && d.matches('details.colist'))
            openLists[d.open ? 'add' : 'delete'](d.dataset.list)
    }, true);
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-listname]');
        if (!b)
            return;
        e.preventDefault();
        const [cid, tid, kind, ...rest] = b.dataset.listname.split('/'), url = rest.join('/');
        const g = C(cid).tabs.find(x => x.id === tid).items.filter(x => x.list === url && (x.kind || 'links') === kind);
        modal({
            title: '合集名稱',
            body: fld('名稱（例如：第一季）', inp('name', g[0]?.listName || '')),
            onOk: f => {
                const v = vals(f);
                if (!need(v.name, '請填名稱'))
                    return false;
                g.forEach(x => x.listName = v.name);
                save();
                render()
            }
        })
    });
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-listdel]');
        if (!b)
            return;
        e.preventDefault();
        const [cid, tid, kind, ...rest] = b.dataset.listdel.split('/'), url = rest.join('/');
        const t = C(cid).tabs.find(x => x.id === tid), g = t.items.filter(x => x.list === url && (x.kind || 'links') === kind);
        confirmBox('刪除合集', `確定刪除「${g[0]?.listName || '播放清單'}」？裡面的 ${g.length} 個${t.type === 'bgm' ? ' BGM' : '影片'}也會一起刪除。` + TRASH_NOTE(), () => {
            g.forEach(x => toTrash(t, x, t.items.indexOf(x)));
            t.items = t.items.filter(x => !g.includes(x));
            openLists.delete(b.dataset.listdel);
            save();
            render()
        })
    });
    const body1 = tabBody;
    tabBody = (c, t, i) => {
        if (t.type === 'bgm' && inCol(t)) {
            const all = t.items || (t.items = []);
            A.linkTab = t.id;
            return `<div class="sec-h">${H(c, t)}${E(`<button class="btn sm pri" data-act="colLinks" style="margin-left:auto">${ic('plus')}新增 BGM</button>`)}</div>` + (all.length ? `<div>${linkGroups(c, t, all)}</div>` : empty('還沒有 BGM。'))
        }
        if (t.type === 'links') {
            const all = linkItems(c, t);
            A.linkTab = t.id;
            return `<div class="sec-h">${H(c, t)}${E(`<button class="btn sm pri" data-act="colLinks" style="margin-left:auto">${ic('plus')}新增連結</button>`)}</div>` + KINDS.map(([k, n]) => {
                const list = all.filter(x => (x.kind || 'links') === k);
                return `<h3>${n}</h3>` + (list.length ? `<div>${linkGroups(c, t, list)}</div>` : empty('還沒有連結。'))
            }).join('')
        }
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
    /* ---------- 點標題或縮圖：交給全站的小播放器（features.js 的 play），影片預設展開、BGM 預設收合 ---------- */
    /* 用 window 的捕獲階段，比其他任何點擊處理都先拿到；不是 YouTube（BGM 則是不是音檔）的連結沒有 data-cplay，照舊開新分頁 */
    window.addEventListener('click', e => {
        const el = e.target.closest && e.target.closest('.coln [data-cplay]');
        if (!el || e.ctrlKey || e.metaKey || e.shiftKey || e.button || (typeof SEL !== 'undefined' && SEL.on))
            return;
        const p = PLAY.get(el.closest('.coln').dataset.sk);
        if (!p)
            return;
        e.preventDefault();
        e.stopPropagation();
        play({ x: { ...p.x, title: p.x.title || (p.bgm ? 'BGM' : '影片') }, mini: p.bgm })
    }, true);
    document.head.insertAdjacentHTML('beforeend', `<style>
.cogrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:14px}
.co{text-decoration:none;display:flex;flex-direction:column;gap:6px;padding:0;border:0;background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer;min-width:0}
.co .cv2{display:grid;place-items:center;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--soft);color:var(--mut)}
.co img{width:100%;height:100%;object-fit:cover}
.co .ct{display:grid;min-width:0;width:100%}.co b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.co small{color:var(--mut)}.co .st{color:var(--ac)}
.co.row1{flex-direction:row;align-items:center;gap:12px}.co.row1 .cv2{width:56px;flex:none}
.coln{display:flex;align-items:center;gap:12px;margin:10px 0;color:var(--ink)}
.coln .th{width:128px;aspect-ratio:16/9;flex:none;position:relative;overflow:hidden;border-radius:8px;background:var(--soft);color:var(--mut);display:grid;place-items:center;text-decoration:none}
.coln .th img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.coln .b{display:grid;gap:2px;flex:1;min-width:0}.coln .tt{color:var(--ink);text-decoration:none;font-weight:700;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.coln small{color:var(--mut)}
.co button.cv2{display:grid;place-items:center;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--soft);border:0;padding:0;cursor:pointer}
.chead .coface{display:grid;place-items:center;color:var(--mut)}.coface img{width:100%;height:100%;object-fit:cover}
.copics{columns:2 180px;column-gap:12px}.copics figure{margin:0 0 14px;break-inside:avoid}.copics img{width:100%;border-radius:8px;display:block;cursor:zoom-in}.copics figcaption{display:grid;gap:4px;padding-top:6px;font-size:14px}
.whead .tag{background:rgba(255,255,255,.18);color:#fff}.whead .ced:empty::before{color:rgba(255,255,255,.7)}
/* 封面多半是直式圖，裁切時偏上，臉比較不會被切掉 */
.cowork.whead .bg img{object-position:center 20%}.whead .sub{margin-bottom:8px}.whead p.comaker,.whead p.cometa{font-size:13px;line-height:1.6}
.fchips.cofil{gap:5px;margin-bottom:6px}.fchips.cofil button{font-size:12px;line-height:1.4;padding:3px 10px;min-height:28px}
#colfil:not([hidden]){margin-bottom:14px}
.fchips.cofil.cotypes{display:flex;flex-wrap:wrap;margin:6px 0 0}.cotypes button.on{background:var(--ink);color:var(--bg,#fff);border-color:var(--ink)}
.colist{margin:10px 0;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:8px;padding:0 10px}.colist summary{display:flex;align-items:center;gap:10px;padding:10px 0;min-height:44px;cursor:pointer}.colist summary::before{content:'';flex:none;width:8px;height:8px;margin:0 4px 3px 2px;border-right:2px solid var(--mut);border-bottom:2px solid var(--mut);transform:rotate(45deg)}.colist[open] summary::before{margin-bottom:-3px;transform:rotate(-135deg)}.colist summary a{color:var(--ink);font-weight:700;overflow-wrap:anywhere;min-width:0}.colist summary small{color:var(--mut);margin-right:auto;white-space:nowrap}
.colist summary .coln-name{font-weight:700;min-width:0;overflow-wrap:anywhere}
.coplay{display:flex;align-items:center;gap:12px;flex:1;min-width:0;border:0;background:none;color:inherit;font:inherit;text-align:left;padding:0;cursor:pointer}
</style>`)
})();
