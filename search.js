/* 搜尋框：資料庫、角色、劇本、關係圖。要改搜尋規則找這裡
   空格分開的每個詞是「交叉搜尋」；打字時下面會跳出名稱，按＋加成標籤後可以接著打 */
(() => {
    /* 每一頁各自記住：picks＝已加上的名稱 {k:'c'|'w',id}，text＝還在打的字 */
    const Q = {};
    const st = v => Q[v] || (Q[v] = {
        picks:[],
        text: ''
    });
    const low = s => String(s || '').normalize('NFKC').toLowerCase();
    const objOf = p => p.k === 'c' ? C(p.id) : W(p.id);
    const names = ids => ids.map(id => C(id)?.name || '').filter(Boolean);

    /* 把輸入的內容變成一組條件。打的字剛好等於某個名稱時只算那一個，否則找所有「包含這幾個字」的 */
    function terms(v) {
        const s = st(v);
        s.picks = s.picks.filter(objOf);
        const out = s.picks.map(
            p => ({
                pick: 1,
                t: low(objOf(p).name),
                chars: p.k === 'c' ? [p.id] : [],
                worlds: p.k === 'w' ? [p.id] : []
            })
        );
        low(s.text).split(/\s+/).filter(Boolean).forEach(
            t => {
                const hit = list => {
                    const same = list.filter(x => low(x.name) === t);
                    return(same.length ? same : list.filter(x => low(x.name).includes(t))).map(x => x.id)
                };
                out.push({
                    t,
                    chars: hit(S.chars),
                    worlds: hit(S.worlds)
                })
            }
        );
        return out
    }

    /* ---------- 各頁怎麼比對 ---------- */
    /* 角色頁也能搜年齡、職業、居住地、出生地、性別：只比對這幾個欄位「填的內容」，不看相關連結 */
    const SEARCH_FIELDS = new Set(['年齡', '年龄', '職業', '职业', '居住地', '居住地點', '出身', '出生地', '出生地點', '出生', '性別', '性别'].map(low));
    const fieldHit = (o, t) => (o.fields || []).some(f => SEARCH_FIELDS.has(low(f.label).replace(/\s+/g, '')) && low(f.value).includes(t));

    /* 角色頁：劇本條件要全部符合；打了多個角色名就把那幾位都列出來（一張角色卡不可能同時是兩個人） */
    function findChars() {
        const ts = terms('characters');
        if (!ts.length)
            return S.chars;
        const worlds = [],
        people = [];
        ts.forEach(
            x => {
                const w = new Set(x.worlds),
                c = new Set(x.chars);
                S.chars.forEach(
                    o => {
                        if (low(o.subtitle).includes(x.t) || (!x.pick && fieldHit(o, x.t)))
                            c.add(o.id)
                    }
                );
                if (!w.size && !c.size)
                    return people.push({
                        c,
                        w
                    });
                    /* 找不到的詞：讓結果變空 */
                (c.size ? people : worlds).push({
                    c,
                    w
                })
            }
        );
        const inW = (o, w) =>[...w].some(id => W(id).cast?.includes(o.id));
        return S.chars.filter(
            o => worlds.every(x => inW(o, x.w)) && (!people.length || people.some(x => x.c.has(o.id) || inW(o, x.w)))
        )
    }
    /* 劇本頁：每個條件都要符合（劇本名稱，或有這位角色參加） */
    function findWorlds() {
        const ts = terms('scenarios');
        return S.worlds.filter(w => ts.every(x => x.worlds.includes(w.id) || x.chars.some(id => w.cast?.includes(id))))
    }
    /* 資料庫：每個條件都要符合（作者、同框角色、劇本、標題） */
    function findItems(list) {
        const ts = terms('library');
        if (!ts.length)
            return list;
        return list.filter(
            o => {
                const x = o.x,
                who = [o.c.id, ...(x.with || [])],
                title = low([x.title, x.note, x.artist, ...names(who)].join(' '));
                return ts.every(
                    q => q.chars.some(id => who.includes(id)) || q.worlds.includes(x.scn) || title.includes(q.t)
                )
            }
        )
    }
    /* 關係圖：只打劇本＝那些劇本裡的角色；一位角色＝他和有關係的人；多位角色＝這幾位和他們共同認識的人 */
    function findGraph(cs) {
        const ts = terms('graph');
        if (!ts.length)
            return cs;
        const wt = ts.filter(x => x.worlds.length && !x.chars.length),
        ct = ts.filter(x => !wt.includes(x));
        const pool = cs.filter(c => wt.every(x => x.worlds.some(id => W(id).cast?.includes(c.id))));
        if (!ct.length)
            return pool;
        const ids = new Set(pool.map(c => c.id)),
        near = new Map(pool.map(c =>[c.id, new Set()]));
        pool.forEach(
            c => c.relations.forEach(
                r => {
                    if (ids.has(r.to) && r.to !== c.id) {
                        near.get(c.id).add(r.to);
                        near.get(r.to).add(c.id)
                    }
                }
            )
        );
        const picked = ct.map(
            x => pool.filter(c => x.chars.includes(c.id) || x.worlds.some(id => W(id).cast?.includes(c.id))).map(c => c.id)
        );
        if (picked.some(p => !p.length))
            return [];
        const keep = new Set(picked.flat());
        pool.forEach(
            c => {
                if (picked.every(p => p.some(id => id === c.id || near.get(c.id).has(id))))
                    keep.add(c.id)
            }
        );
        return pool.filter(c => keep.has(c.id))
    }

    /* ---------- 畫面 ---------- */
    document.head.insertAdjacentHTML(
        'beforeend',
        `<style>
.sbox{position:relative;flex:1 1 260px;max-width:460px;text-align:left}
.sfield{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:44px;padding:4px 6px 4px 12px;background:var(--card);border:1px solid var(--line);border-radius:22px;cursor:text}
.sfield:focus-within{border-color:var(--ac);box-shadow:0 0 0 3px var(--acs)}
.sfield>svg.i{flex:none;color:var(--mut)}
.sfield input[data-q]{flex:1 1 80px;width:80px;min-height:34px;padding:0 4px;border:0;border-radius:0;background:none;box-shadow:none;outline:none}
.stag{display:inline-flex;align-items:center;gap:2px;max-width:100%;padding:0 2px 0 11px;border-radius:999px;background:var(--acs);font-size:14px;min-height:32px}
.stag span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stag button,.sclr{flex:none;display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:50%;background:none;color:var(--mut);cursor:pointer}
.stag button svg.i,.sclr svg.i{width:14px;height:14px}
.sclr{position:absolute;right:6px;bottom:6px}
.sfield:has(.sclr){padding-right:40px}
.sdrop{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:30;max-height:min(320px,45vh);overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:4px}
.sdrop[hidden]{display:none}
.sopt{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:4px 10px;border:0;border-radius:10px;background:none;color:var(--ink);font:15px var(--sans);text-align:left;cursor:pointer}
.sopt:hover,.sopt.on{background:var(--soft)}
.sopt small{flex:none;font-size:12px;color:var(--mut);width:2.6em}
.sopt span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sopt b{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;border:1px solid var(--line);color:var(--ac)}
.sopt b svg.i{width:16px;height:16px}
.pick,.plist{display:grid;gap:8px}
.plist{max-height:240px;overflow:auto;gap:0;border:1px solid var(--line);border-radius:12px;padding:4px;background:var(--card)}
.plist[hidden],.checks label[hidden],.wsum[hidden]{display:none}
.plist .sinfo{margin:8px 10px}
.sopt em{flex:none;font-style:normal;font-size:13px;color:var(--ac)}
.wq{margin-bottom:0}
.sinfo{margin:0 0 14px;font-size:13px;color:var(--mut)}
.gres{flex:1;min-height:0;display:flex;flex-direction:column}
.gres>.empty{margin:0 14px}
@media(max-width:640px){.sec-h>.sbox,.gtop>.sbox{flex-basis:100%;max-width:none;order:1}}
</style>`
    );
    const HINT = {
        library: '搜尋角色、劇本、標題',
        characters: '搜尋角色、劇本、年齡、職業…',
        scenarios: '搜尋劇本或角色',
        graph: '搜尋角色或劇本'
    };
    const box = v => {
        const s = st(v);
        s.picks = s.picks.filter(objOf);
        return `<div class="sbox" data-sbox="${v}" role="search"><div class="sfield">${ic('search')}${s.picks.map(
            (p,
            i) => `<span class="stag"><span>${esc(objOf(p).name)}</span><button type="button" data-sx="${i}" aria-label="移除 ${esc(objOf(p).name)}">${ic('x')}</button></span>`
        ).join('')}<input type="text" data-q="${v}" value="${esc(s.text)}" placeholder="${s.picks.length ? '再加一個…' : HINT[v]}" aria-label="${HINT[v]}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">${s.picks.length || s.text ? `<button type="button" class="sclr" data-sclear aria-label="清除搜尋" title="清除搜尋">${ic('x')}</button>` : ''}</div><div class="sdrop" role="listbox" hidden></div></div>`
    };

    /* 下拉建議：依照最後一個空格後面打的字 */
    let on = -1;
    const lastWord = s => /(\S*)$/.exec(s)[1];
    function suggest(v) {
        const s = st(v),
        t = low(lastWord(s.text));
        if (!t)
            return [];
        const used = new Set(s.picks.map(p => p.k + p.id));
        return [
            ...S.chars.map(o => ({
                k: 'c',
                id: o.id,
                name: o.name
            })),
            ...S.worlds.map(o => ({
                k: 'w',
                id: o.id,
                name: o.name
            }))
        ].filter(o => !used.has(o.k + o.id) && low(o.name).includes(t)).sort(
            (a, b) => low(a.name).indexOf(t) - low(b.name).indexOf(t) || a.name.length - b.name.length
        )
    }
    function drop(el) {
        const v = el.dataset.sbox,
        d = el.querySelector('.sdrop'),
        all = suggest(v),
        list = all.slice(0, 30);
        on = Math.min(on, list.length - 1);
        d.innerHTML = list.map(
            (o, i) => `<button type="button" class="sopt${i === on ? ' on' : ''}" role="option" aria-selected="${i === on}" data-sadd="${o.k}:${o.id}"><small>${o.k === 'c' ? '角色' : '劇本'}</small><span>${esc(o.name)}</span><b>${ic('plus')}</b></button>`
        ).join('') + (all.length > list.length ? `<p class="sinfo" style="margin:8px 10px">還有 ${all.length - list.length} 個，多打一個字可以縮小範圍</p>` : '');
        d.hidden = !list.length
    }
    const closeDrops = () => $$('.sdrop', app).forEach(d => d.hidden = true);

    /* 只換掉結果區和標籤，輸入框本身不動（中文注音／拼音打字、手機鍵盤才不會被打斷） */
    function refresh(v, keepDrop) {
        const el = app.querySelector(`[data-sbox="${v}"]`), res = app.querySelector('.sres');
        if (!el || !res)
            return;
        const input = el.querySelector('input'), field = el.querySelector('.sfield');
        const tmp = document.createElement('template');
        if (v === 'graph') {
            ROs.splice(0).forEach(o => o.disconnect());
            GR = []
        }
        tmp.innerHTML = vHome();
        const fresh = tmp.content.querySelector('[data-sbox]');
        field.querySelectorAll('.stag,.sclr').forEach(x => x.remove());
        fresh.querySelectorAll('.stag').forEach(x => field.insertBefore(x, input));
        const clr = fresh.querySelector('.sclr');
        if (clr)
            field.appendChild(clr);
        input.placeholder = fresh.querySelector('input').placeholder;
        res.replaceWith(tmp.content.querySelector('.sres'));
        if (v === 'graph')
            mountGraphs();
        syncCols();
        if (keepDrop)
            drop(el);
        else
            el.querySelector('.sdrop').hidden = true
    }
    function add(el, key) {
        const v = el.dataset.sbox,
        s = st(v),
        [k, id] = key.split(':');
        s.text = s.text.slice(0, s.text.length - lastWord(s.text).length);
        s.picks.push({
            k,
            id
        });
        on = -1;
        const input = el.querySelector('input');
        input.value = s.text;
        refresh(v, false);
        input.focus({
            preventScroll: true
        });
        input.setSelectionRange(input.value.length, input.value.length)
    }

    document.addEventListener(
        'input',
        e => {
            const t = e.target;
            if (!t.dataset || t.dataset.q === undefined)
                return;
            const v = t.dataset.q;
            st(v).text = t.value;
            on = -1;
            const el = t.closest('.sbox');
            if (e.isComposing) {
                drop(el);
                return
            }
            /* 選字中先只給建議 */
            refresh(v, true)
        }
    );
    document.addEventListener(
        'compositionend',
        e => {
            const t = e.target;
            if (!t.dataset || t.dataset.q === undefined)
                return;
            st(t.dataset.q).text = t.value;
            setTimeout(() => refresh(t.dataset.q, true))
        }
    );
    document.addEventListener(
        'focusin',
        e => {
            const t = e.target;
            if (t.dataset && t.dataset.q !== undefined)
                drop(t.closest('.sbox'))
        }
    );
    document.addEventListener(
        'keydown',
        e => {
            const t = e.target;
            if (!t.dataset || t.dataset.q === undefined || e.isComposing || e.keyCode === 229)
                return;
            const el = t.closest('.sbox'),
            v = t.dataset.q,
            s = st(v),
            opts = $$('.sopt', el),
            open = !el.querySelector('.sdrop').hidden;
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && open && opts.length) {
                e.preventDefault();
                on = (on + (e.key === 'ArrowDown' ? 1 : opts.length + (on < 0 ? 0 : -1))) % opts.length;
                drop(el);
                el.querySelector('.sopt.on')?.scrollIntoView({
                    block: 'nearest'
                })
            } else
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (open && on >= 0 && opts[on])
                        add(el, opts[on].dataset.sadd);
                    else {
                        closeDrops();
                        t.blur()
                    }
                } else
                    if (e.key === 'Escape')
                        closeDrops();
                    else
                        if (e.key === 'Backspace' && !t.value && s.picks.length) {
                            e.preventDefault();
                            s.picks.pop();
                            refresh(v, false)
                        }
        }
    );
    /* 按建議時不要讓輸入框失去焦點（手機鍵盤才不會收起來） */
    document.addEventListener('mousedown', e => {
        if (e.target.closest('.sopt,.stag button,.sclr'))
            e.preventDefault()
    });
    document.addEventListener(
        'click',
        e => {
            const el = e.target.closest('.sbox');
            if (!el) {
                closeDrops();
                return
            }
            const v = el.dataset.sbox,
            s = st(v),
            input = el.querySelector('input'),
            a = e.target.closest('[data-sadd]'),
            x = e.target.closest('[data-sx]');
            if (a)
                add(el, a.dataset.sadd);
            else
                if (x) {
                    s.picks.splice(+x.dataset.sx, 1);
                    refresh(v, false)
                } else
                    if (e.target.closest('[data-sclear]')) {
                        s.picks = [];
                        s.text = '';
                        input.value = '';
                        refresh(v, false);
                        input.focus()
                    } else
                        if (e.target.closest('.sfield')) {
                            input.focus();
                            drop(el)
                        }
        },
        true
    );
    document.addEventListener(
        'focusout',
        e => {
            const t = e.target;
            if (t.dataset && t.dataset.q !== undefined)
                setTimeout(
                    () => {
                        const el = t.closest('.sbox');
                        if (el && !el.contains(document.activeElement))
                            el.querySelector('.sdrop').hidden = true
                    },
                    150
                )
        }
    );

    /* ---------- 視窗裡的角色挑選與劇本篩選 ---------- */
    function pickAdd(p, id) {
        if (!p)
            return;
        const o = C(id),
        owner = p.dataset.owner;
        if (!o || id === owner)
            return;
        let c = p.querySelector(`.chip[data-cid="${id}"]`);
        if (!c) {
            p.querySelector('.cpick').insertAdjacentHTML('afterbegin', pickChip(o, owner, true));
            p.querySelector('.pnone')?.remove()
        } else
            c.setAttribute('aria-pressed',
            'true');
        const d = p.closest('details.wsel');
        if (d) {
            const n = pickedIds(d).length;
            d.querySelector('summary span').textContent = n ? ' ' + n + ' 位' : ''
        }
    }
    /* 新增 NPC：先放一顆「待建立」的標籤，按儲存才真的建立角色（取消就不會留下） */
    function pickAddNpc(p, name) {
        name = String(name || '').trim();
        if (!p || !name)
            return;
        const c = [...p.querySelectorAll('.chip[data-npc]')].find(x => low(x.dataset.npc).trim() === low(name).trim());
        if (!c) {
            p.querySelector('.cpick').insertAdjacentHTML('afterbegin', `<button type="button" class="chip" data-npc="${esc(name)}" aria-pressed="true">${esc(name)}<small class="otag">NPC・新</small></button>`);
            p.querySelector('.pnone')?.remove()
        } else
            c.setAttribute('aria-pressed', 'true');
        const d = p.closest('details.wsel');
        if (d) {
            const n = pickedIds(d).length;
            d.querySelector('summary span').textContent = n ? ' ' + n + ' 位' : ''
        }
    }
    function pickList(p) {
        const t = low(p.querySelector('.pq').value).trim(),
        box = p.querySelector('.plist');
        if (!t) {
            box.hidden = true;
            box.innerHTML = '';
            return
        }
        const used = new Set([p.dataset.owner, ...pickedIds(p)]);
        const all = S.chars.filter(o => !used.has(o.id) && low(o.name).includes(t)).sort((a, b) => low(a.name).indexOf(t) - low(b.name).indexOf(t));
        /* 找不到想要的人：最後一列可以直接新增 NPC（已有同名角色就不顯示） */
        const raw = p.querySelector('.pq').value.trim(),
        has = S.chars.some(o => low(o.name).trim() === t) || [...p.querySelectorAll('.chip[data-npc]')].some(c => low(c.dataset.npc).trim() === t),
        npc = has ? '' : `<button type="button" class="sopt" data-pnpc="${esc(raw)}"><span>新增 NPC：${esc(raw)}</span><em>＋ 新增</em></button>`;
        box.innerHTML = (all.slice(0, 20).map(
            o => `<button type="button" class="sopt" data-padd="${o.id}"><span>${esc(o.name)}</span><em>＋ 新增</em></button>`
        ).join('') + (all.length > 20 ? `<p class="sinfo">還有 ${all.length - 20} 個，多打一個字可以縮小範圍</p>` : '') || '<p class="sinfo">沒有符合的角色</p>') + npc;
        box.hidden = false;
        box.scrollIntoView({
            block: 'nearest'
        })
    }
    /* 打的字用空格分開，符合任何一個就顯示 */
    function filterWorlds(q) {
        const field = q.parentElement,
        ts = low(q.value).split(/\s+/).filter(Boolean),
        labels = [...field.querySelectorAll('.wlist label')];
        labels.forEach(l => l.hidden = !!ts.length && !ts.some(t => low(l.textContent).includes(t)));
        const on = labels.filter(l => l.querySelector('input').checked).map(l => l.textContent.trim()),
        sum = field.querySelector('.wsum');
        sum.hidden = !ts.length;
        sum.textContent = (labels.every(l => l.hidden) ? '沒有符合的劇本。' : '') + (on.length ? '已勾選：' + on.join('、') : '')
    }
    document.addEventListener(
        'input',
        e => {
            const t = e.target;
            if (t.classList?.contains('pq'))
                pickList(t.closest('.pick'));
            else
                if (t.classList?.contains('wq'))
                    filterWorlds(t)
        }
    );
    document.addEventListener(
        'change',
        e => {
            const l = e.target.closest?.('.wlist');
            if (l) {
                const q = l.parentElement.querySelector('.wq');
                if (q)
                    filterWorlds(q)
            }
        }
    );
    /* 在這些框裡按 Enter 不可以直接送出整個表單 */
    document.addEventListener(
        'keydown',
        e => {
            const t = e.target;
            if (e.key !== 'Enter' || !t.classList || !(t.classList.contains('pq') || t.classList.contains('wq')))
                return;
            e.preventDefault();
            if (e.isComposing || e.keyCode === 229 || !t.classList.contains('pq'))
                return;
            t.closest('.pick').querySelector('[data-padd]')?.click()
        }
    );
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-padd]');
            if (!b)
                return;
            e.preventDefault();
            const p = b.closest('.pick'),
            q = p.querySelector('.pq');
            pickAdd(p, b.dataset.padd);
            q.value = '';
            pickList(p);
            q.focus({
                preventScroll: true
            })
        }
    );

    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-pnpc]');
            if (!b)
                return;
            e.preventDefault();
            const p = b.closest('.pick'),
            q = p.querySelector('.pq');
            pickAddNpc(p, b.dataset.pnpc);
            q.value = '';
            pickList(p);
            q.focus({
                preventScroll: true
            })
        }
    );

    /* 劇本「選擇現有角色」：打名字 → 按新增 → 清空，接著打下一個 */
    /* 標籤（別人／NPC）不算名字的一部分 */
    const lname = b => {
        const l = b.parentElement.cloneNode(true);
        l.querySelectorAll('.otag').forEach(x => x.remove());
        return l.textContent.trim()
    };
    function castList(p) {
        const q = p.querySelector('.cq'),
        t = low(q.value).trim(),
        box = p.querySelector('.plist'),
        f = p.closest('form') || p.parentElement;
        if (!t) {
            box.hidden = true;
            box.innerHTML = '';
            return
        }
        const every = [...f.querySelectorAll('.checks input')].map(b => ({
            b,
            name: lname(b)
        })),
        all = every.filter(x => low(x.name).includes(t)).sort(
            (a, b) => a.b.checked - b.b.checked || low(a.name).indexOf(t) - low(b.name).indexOf(t)
        );
        const raw = q.value.trim(),
        npc = every.some(x => low(x.name).trim() === t) ? '' : `<button type="button" class="sopt" data-cnpc="${esc(raw)}"><span>新增 NPC：${esc(raw)}</span><em>＋ 新增</em></button>`;
        box.innerHTML = (all.slice(0, 20).map(
            x => `<button type="button" class="sopt" data-cadd="${x.b.value}"${x.b.checked ? ' disabled' : ''}><span>${esc(x.name)}</span><em>${x.b.checked ? '已加入' : '＋ 新增'}</em></button>`
        ).join('') + (all.length > 20 ? `<p class="sinfo">還有 ${all.length - 20} 個，多打一個字可以縮小範圍</p>` : '') || '<p class="sinfo">沒有符合的角色</p>') + npc;
        box.hidden = false
    }
    document.addEventListener(
        'input',
        e => {
            if (e.target.classList?.contains('cq'))
                castList(e.target.closest('.castpick'))
        }
    );
    document.addEventListener(
        'keydown',
        e => {
            const t = e.target;
            if (e.key !== 'Enter' || !t.classList?.contains('cq'))
                return;
            e.preventDefault();
            if (!e.isComposing && e.keyCode !== 229)
                t.closest('.castpick').querySelector('[data-cadd]:not([disabled])')?.click()
        }
    );
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-cadd]');
            if (!b)
                return;
            e.preventDefault();
            const p = b.closest('.castpick'),
            q = p.querySelector('.cq'),
            f = p.closest('form') || p.parentElement;
            const box = [...f.querySelectorAll('.checks input')].find(x => x.value === b.dataset.cadd);
            if (!box)
                return;
            box.checked = true;
            const sum = p.querySelector('.csum');
            sum.hidden = false;
            sum.textContent = '已勾選「' + lname(box) + '」，可以繼續輸入下一位';
            q.value = '';
            castList(p);
            q.focus({
                preventScroll: true
            })
        }
    );

    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-cnpc]');
            if (!b)
                return;
            e.preventDefault();
            const p = b.closest('.castpick'),
            q = p.querySelector('.cq'),
            f = p.closest('form') || p.parentElement,
            nq = f.querySelector('.nq');
            if (!nq)
                return;
            nq.value = b.dataset.cnpc;
            addNpcRow(nq);
            const sum = p.querySelector('.csum');
            sum.hidden = false;
            sum.textContent = '已加入 NPC「' + b.dataset.cnpc + '」，可以繼續輸入下一位';
            q.value = '';
            castList(p);
            q.focus({
                preventScroll: true
            })
        }
    );

    window.SEARCH = {
        pickAdd,
        pickAddNpc,
        box,
        findChars,
        findWorlds,
        findItems,
        findGraph,
        active: v => terms(v).length > 0
    };
})();