/* 角色卡：試算表匯入、數值更新確認、成長折線圖 */
(() => {
    /* 屬性顯示順序：手機三欄排版時，最後一排為 HP、MP、SAN；電腦版順序相同 */
    const ORDER = ['STR', 'CON', 'SIZ', 'DEX', 'APP', 'INT', 'POW', 'EDU', 'LUCK', 'HP', 'MP', 'SAN'];
    if (typeof STATS !== 'undefined' && Array.isArray(STATS)) {
        STATS.forEach((k, i) => {
            STATS[i] = String(k).toUpperCase()
        }); // Luck → LUCK
        STATS.sort(
            (a, b) => {
                const i = ORDER.indexOf(a),
                j = ORDER.indexOf(b);
                return(i < 0 ? 99 : i) - (j < 0 ? 99 : j)
            }
        );
    }
    const MAP = {
        STR: '力量',
        CON: '體質',
        SIZ: '體型',
        DEX: '敏捷',
        APP: '外貌',
        INT: '智力',
        POW: '意志',
        EDU: '教育',
        HP: 'HP',
        MP: 'MP',
        SAN: 'SAN',
        LUCK: '幸運'
    };
    const statsOf = d => Object.fromEntries(STATS.map(k =>[k, String(d.attributes?.[MAP[k]] ?? '').trim()]));
    const FIELDS = [
        ['player', 'PL'],
        ['occupation', '職業'],
        ['age', '年齡'],
        ['gender', '性別'],
        ['nationality', '國籍'],
        ['birthplace', '出身'],
        ['residence', '居住地'],
        ['description', '形象描述', 1],
        ['backstory', '背景故事', 1],
        ['personality', '性格特徵', 1],
        ['beliefs', '思想與信念', 1],
        ['importantPeople', '重要之人與理由', 1],
        ['importantPlaces', '意義非凡之地', 1],
        ['possessions', '寶貴之物', 1],
        ['injuries', '傷勢與傷痕', 1],
        ['phobias', '恐懼症與狂躁症', 1],
        ['items', '隨身物品', 1]
    ];
    const norml = l => l.replace(/[.．\s　]/g, '').toUpperCase();
    const text = v => Array.isArray(v) ? v.map(text).filter(Boolean).join('\n') : v && typeof v === 'object' ? Object.values(v).map(text).filter(Boolean).join('｜') : String(v ?? '').trim();
    const skillsOf = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) =>[k, text(v)]));
    const snap = (t, scn) => (t.history ||= []).push({
        at: Date.now(),
        scn,
        stats: {
            ...t.stats
        },
        skills: skillsOf(t.skills)
    });
    function apply(c, d, url) {
        for (const[k, label, long]of FIELDS) {
            const v = text(d[k]);
            if (!v)
                continue;
            const f = c.fields.find(f => norml(f.label) === norml(label));
            if (!f)
                c.fields.push({
                    id: uid(),
                    label,
                    value: v,
                    long: !!long
                });
            else
                if (!f.value)
                    f.value = v
        }
        (d.scenarioHistory || []).forEach(r => addRec(c, r.date, r.name, r.kp, r.reward, r.description));
        let t = c.tabs.find(t => t.type === 'sheet');
        if (!t)
            c.tabs.push(t = newTab('sheet', TYPES.sheet.name));
        t.items = [{
            id: uid(),
            title: d.name || c.name,
            url
        }];
        const did = u => (/\/d\/([\w-]+)/.exec(u || '') || [])[1] || u;
        for (const l of d.documentLinks || [])
            if (!t.items.some(x => did(x.url) === did(l.url)))
                t.items.push({
                    id: uid(),
                    title: l.name || 'Word 文件',
                    url: l.url
                });
        t.stats = statsOf(d);
        t.skills = d.skills || {};
        t.history = [];
        snap(t, '建立角色');
    }
    /* 經歷模組：日期｜劇本｜KP｜獎勵｜描述 */
    const iso = v => {
        v = String(v ?? '').trim();
        const pad = n => String(n).padStart(2, '0'), ok = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : v;
        let m = /^Date\((\d+),\s*(\d+),\s*(\d+)/.exec(v);
        if (m)
            return ok(m[1], +m[2] + 1, +m[3]);
        m = /^(\d{4})\s*\D\s*(\d{1,2})\s*\D\s*(\d{1,2})\s*(?:日|号|號)?(?:[\sT].*)?$/.exec(v);
        if (m)
            return ok(m[1], +m[2], +m[3]);
        m = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
        return m ? ok(m[1], +m[2], +m[3]) : v
    };
    const dot = v => /^\d{4}-\d\d-\d\d$/.test(v) ? v.split('-').map(Number).join('.') : v;
    function world(c, name) {
        name = name.trim();
        if (!name)
            return '';
        let w = S.worlds.find(w => w.name.trim() === name);
        if (!w)
            S.worlds.push(
                w = {
                    id: uid(),
                    name,
                    tagline: '',
                    cover: '',
                    desc: '',
                    sections:[],
                    paros:[],
                    events:[],
                    cast:[]
                }
            );
        setCast(w, c.id, true);
        return w.id
    }
    function addRec(c, date, name, kp = '', reward = '', desc = '') {
        name = String(name || '').trim();
        date = iso(date);
        if (!name || /^例/.test(String(date)) || /^例/.test(name) || (name === '廢棄洋館' && kp === 'QAQ'))
            return;
        c.records ||= [];
        if (!c.records.some(r => r.date === date && r.name === name))
            c.records.push({
                id: uid(),
                date,
                name,
                w: world(c, name),
                kp,
                reward,
                desc
            })
    }
    const OLD = {
        玩家: 'PL',
        出生地: '出身',
        簡介: '形象描述',
        故事: '背景故事',
        特質: '性格特徵',
        思想信念: '思想與信念',
        重要之人: '重要之人與理由',
        珍視之物: '寶貴之物',
        傷勢傷痕: '傷勢與傷痕',
        恐懼與狂熱: '恐懼症與狂躁症'
    };
    /* 把上一版匯入時多出來的欄位併回原欄位 */
    function migrate(c) {
        if (!c.tabs.some(t => t.type === 'sheet' && (t.items || []).some(l => isSheetUrl(l.url))))
            return;
        let hit = false;
        for (const f of [...c.fields]) {
            const drop = () => {
                c.fields = c.fields.filter(x => x !== f);
                hit = true
            };
            if (f.label === '經歷模組') {
                f.value.split('\n').forEach(
                    l => {
                        const p = l.split('｜');
                        addRec(c, p[0], p[1], p[2], p[3], p.slice(4).join('｜'))
                    }
                );
                drop();
                continue
            }
            const to = OLD[f.label];
            if (!to)
                continue;
            const g = c.fields.find(x => norml(x.label) === norml(to));
            if (!g) {
                f.label = to;
                hit = true
            } else
                if (!g.value || g.value === f.value) {
                    g.value = f.value;
                    drop()
                }
        }
        if (hit)
            save()
    }
    const rcss = document.createElement('style');
    rcss.textContent = '.rtl{list-style:none;margin:0;padding:0}.rtl>li{position:relative;padding:0 0 28px 28px}.rtl>li::after{content:"";position:absolute;left:5px;top:12px;bottom:-12px;border-left:1px solid var(--line)}.rtl>li:last-child{padding-bottom:6px}.rtl>li:last-child::after{display:none}.rtl .dot{position:absolute;left:0;top:8px;width:11px;height:11px;border-radius:50%;background:var(--bg);border:2px solid var(--ac);z-index:1}';
    document.head.appendChild(rcss);
    function records(c) {
        let fixed = 0;
        (c.records || []).forEach(r => {
            const d = iso(r.date);
            if (d !== r.date) {
                r.date = d;
                fixed++
            }
        });
        if (fixed)
            save();
        const list = [...(c.records || [])].sort((a,
        b) => String(a.date).localeCompare(String(b.date)));
        const rest = scnsOf(c).filter(w => !list.some(r => r.w === w.id)),
        tag = (id, n) => W(id) ? `<a class="chip" style="padding-left:12px" href="#w-${id}">${esc(W(id).name)}</a>` : esc(n);
        return `<div class="long"><div><h3>經歷過的劇本</h3>${list.length ? `<ol class="rtl">${list.map(
            r => {
                const row = (k, v) => `<div style="display:grid;grid-template-columns:3em minmax(0,1fr);gap:10px;margin-top:4px"><span style="color:var(--mut)">${k}</span><div style="white-space:pre-wrap;min-width:0">${esc(v)}</div></div>`,
                title = W(r.w) ? `<a href="#w-${r.w}" style="color:inherit;text-decoration:none">${esc(W(r.w).name)}</a>` : esc(r.name),
                sub = [r.date, r.kp ? 'KP：' + r.kp : ''].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
                return `<li><span class="dot"></span><div class="eh"><h3 style="margin:0 0 2px;font:600 17px/1.45 var(--sans)">${title}</h3>${E(
                    `<span style="flex:none"><button class="ib sm" data-rec="${c.id}/${r.id}" aria-label="編輯">${ic('edit')}</button><button class="ib sm" data-rdel="${c.id}/${r.id}" aria-label="刪除">${ic('trash')}</button></span>`
                )}</div>${sub ? `<div style="display:flex;flex-wrap:wrap;gap:0 16px;color:var(--mut);font-size:14px;margin-bottom:6px">${sub}</div>` : ''}${r.reward ? row('獎勵', r.reward) : ''}${r.desc ? row('描述', r.desc) : ''}</li>`
            }
        ).join('')}</ol>` : ''}${rest.length ? `<div class="chips">${rest.map(w => tag(w.id)).join('')}</div>` : ''}${!list.length && !rest.length ? '<p class="note">還沒有紀錄</p>' : ''}${E(
            `<div class="row" style="margin-top:12px"><button class="btn sm pri" data-rec="${c.id}">${ic('plus')}新增紀錄</button><button class="btn sm" data-mod="${c.id}">選擇劇本標籤</button></div>`
        )}</div></div>`
    }
    /* 舊資料：把「相關文件」欄裡的連結搬進角色卡連結（同一份文件只留一筆），再刪掉該欄；整個網站只掃一次 */
    const docId = u => (/\/d\/([\w-]+)/.exec(u || '') || [])[1] || u;
    function moveDocs(c) {
        const i = (c.fields || []).findIndex(f => norml(f.label) === '相關文件');
        if (i < 0)
            return false;
        const rows = String(c.fields[i].value || '').split('\n').map(
            l => {
                const m = /(https?:\/\/[^\s"'<>\\｜]+)(?:\s*｜\s*(.+))?/.exec(l);
                return m && {
                    url: m[1].replace(/[),.;，。、）]+$/, ''),
                    name: (m[2] || '').trim()
                }
            }
        ).filter(Boolean);
        let t = c.tabs.find(t => t.type === 'sheet');
        if (rows.length) {
            if (!t) {
                t = newTab('sheet', TYPES.sheet.name);
                c.tabs.push(t)
            }
            t.items = t.items || [];
            for (const r of rows)
                if (!t.items.some(x => docId(x.url) === docId(r.url)))
                    t.items.push({
                        id: uid(),
                        title: r.name || 'Word 文件',
                        url: r.url
                    })
        }
        c.fields.splice(i, 1);
        return true
    }
    /* 舊資料：背景故事文字裡的文件連結也搬進角色卡連結，並從文字中拿掉 */
    const DOCRE = /https?:\/\/(?:docs\.google\.com\/document\/(?:u\/\d+\/)?d\/|drive\.google\.com\/file\/(?:u\/\d+\/)?d\/)([\w-]+)[^\s"'<>\\｜]*/g;
    function pullDocs(c) {
        const f = (c.fields || []).find(f => norml(f.label) === '背景故事');
        if (!f || !f.value)
            return false;
        const v = String(f.value),
        ms = [...v.matchAll(DOCRE)];
        if (!ms.length)
            return false;
        let t = c.tabs.find(t => t.type === 'sheet');
        if (!t) {
            t = newTab('sheet', TYPES.sheet.name);
            c.tabs.push(t)
        }
        t.items = t.items || [];
        for (const m of ms)
            if (!t.items.some(x => docId(x.url) === m[1]))
                t.items.push({
                    id: uid(),
                    title: 'Word 文件',
                    url: m[0].replace(/[),.;，。、）]+$/, '')
                });
        f.value = v.replace(DOCRE, '').replace(/[ \t\u3000]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
        return true
    }
    let swept = 0;
    const tb = tabBody;
    tabBody = (c, t, i) => {
        if (!swept && S.chars) {
            swept = 1;
            if (S.chars.map(c => moveDocs(c) | pullDocs(c)).some(Boolean))
                save()
        }
        if (t.type !== 'intro')
            return tb(c, t, i);
        if (EDIT)
            migrate(c);
        const h = tb(c, t, i),
        k = h.lastIndexOf('<div class="long"><div><h3>經歷過的模組');
        return(k < 0 ? h : h.slice(0, k)) + recDot(c, records(c))
    };
    function recForm(c, r) {
        const d = new Date(),
        today = iso(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
        const box = (k, label, n, v, ph) => `<div class="fl"><span>${label}</span><div class="pick combo" data-combo="${k}"><input type="text" name="${n}" value="${esc(v)}" placeholder="${ph}" aria-label="${label}" autocomplete="off" spellcheck="false"><div class="plist" hidden></div></div></div>`;
        const el = modal(
            {
                title: r ? '編輯紀錄' : '新增紀錄',
                body: fld('日期', `<input type="date" name="date" value="${esc(r ? r.date : today)}">`) + box('s',
                '劇本',
                'name',
                r ? (W(r.w)?.name || r.name) : '',
                '打名字找劇本') + box('k',
                'KP',
                'kp',
                r?.kp || '',
                '點一下選擇，或直接輸入') + fld('獎勵',
                inp('reward', r?.reward || '')) + fld('描述',
                `<textarea name="desc" rows="3">${esc(r?.desc || '')}</textarea>`), onOk: f => {
                    const v = vals(f),
                    name = v.name.trim();
                    if (!need(name, '請填寫劇本'))
                        return false;
                    const o = {
                        date: iso(v.date || r?.date || ''),
                        name,
                        w: world(c, name),
                        kp: v.kp,
                        reward: v.reward,
                        desc: v.desc
                    };
                    if (r)
                        Object.assign(r,
                        o);
                    else
                        (c.records ||= []).push({
                            id: uid(),
                            ...o
                        });
                    save();
                    render()
                }
            }
        );
        combo(el, 's', S.worlds.map(w => w.name), true);
        combo(el, 'k', S.chars.flatMap(c => (c.records || []).map(r => r.kp)), false)
    }
    /* 搜尋下拉框。single：打字才出現選項，選一個後變成標籤，按 × 才能重選 */
    function combo(el, k, all, single) {
        const p = el.querySelector(`[data-combo="${k}"]`), q = p.querySelector('input'), list = p.querySelector('.plist'), names = [...new Set(all.map(x => String(x || '').trim()).filter(Boolean))];
        const opt = (v,
        tip,
        text) => `<button type="button" class="sopt" data-v="${esc(v)}"><span>${esc(text || v)}</span><em>${tip}</em></button>`;
        const show = () => {
            const t = q.value.trim().toLowerCase(),
            typed = single || !names.includes(q.value.trim());
            const hit = names.filter(n => !t || !typed || n.toLowerCase().includes(t));
            let h = single && !t ? '' : hit.slice(0, 30).map(n => opt(n, single ? '＋ 新增' : '')).join('');
            if (single && t && !names.some(n => n.toLowerCase() === t))
                h += opt(q.value.trim(), '＋ 新增', `新劇本「${q.value.trim()}」`);
            list.innerHTML = h;
            list.hidden = !h
        };
        const pick = v => {
            q.value = v;
            list.hidden = true;
            if (!single)
                return;
            q.hidden = true;
            p.insertAdjacentHTML(
                'afterbegin',
                `<div class="picked"><span>${esc(v)}</span><button type="button" class="ib sm" data-clear aria-label="移除">${ic('x')}</button></div>`
            )
        };
        q.addEventListener('input', show);
        if (!single) {
            q.addEventListener('focus', show);
            q.addEventListener('click', show)
        }
        q.addEventListener(
            'blur',
            () => setTimeout(
                () => {
                    if (document.activeElement !== q && !list.contains(document.activeElement))
                        list.hidden = true
                },
                150
            )
        );
        q.addEventListener(
            'keydown',
            e => {
                if (e.key !== 'Enter')
                    return;
                e.preventDefault();
                const b = list.querySelector('.sopt');
                if (!e.isComposing && !list.hidden && b)
                    pick(b.dataset.v)
            }
        );
        list.addEventListener('mousedown', e => e.preventDefault());
        p.addEventListener(
            'click',
            e => {
                const b = e.target.closest('.sopt');
                if (b) {
                    e.preventDefault();
                    pick(b.dataset.v)
                } else
                    if (e.target.closest('[data-clear]')) {
                        p.querySelector('.picked').remove();
                        q.value = '';
                        q.hidden = false;
                        q.focus()
                    }
            }
        );
        if (single && q.value)
            pick(q.value)
    }
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-rec],[data-rdel]');
            if (!b)
                return;
            const[cid, id] = (b.dataset.rec || b.dataset.rdel).split('/'),
            c = C(cid),
            r = (c.records || []).find(r => r.id === id);
            if (b.dataset.rec)
                recForm(c, r);
            else
                confirmDel(() => {
                    c.records = c.records.filter(x => x !== r);
                    save();
                    render()
                })
        }
    );
    /* 新增角色：在標籤上方加上角色卡連結。點欄位標題切換「單個／多個」
       單個＝貼上就讀取、自動帶入名字；多個＝按儲存才讀取，只有標籤和劇本套用到全部 */
    /* 重複檢查：同一份試算表（網址裡 /d/ 後面那串 ID）就是同一張角色卡，後面的 gid、usp 等參數都不看 */
    const sheetRef = u => {
        try {
            const x = new URL(String(u || '').trim()),
            m = x.pathname.match(/\/spreadsheets\/d\/([\w-]+)/);
            return m ? {
                id: m[1],
                gid: x.searchParams.get('gid') || ''
            } : null
        } catch (e) {
            return null
        }
    };
    const sameSheet = (a, b) => !!a && !!b && a.id === b.id;
    const existingSheets = () => {
        const list = [];
        S.chars.forEach(c => c.tabs.forEach(t => {
            if (t.type === 'sheet')
                (t.items || []).forEach(l => {
                    const r = isSheetUrl(l.url) ? sheetRef(l.url) : null;
                    if (r)
                        list.push(Object.assign(r, {
                            name: c.name || '（未命名）'
                        }))
                })
        }));
        return list
    };
    const dupOf = (u, list) => {
        const r = sheetRef(u);
        return r ? list.find(x => sameSheet(r, x)) : null
    };
    const form0 = charForm;
    charForm = (c, wid) => {
        form0(c, wid);
        if (c)
            return;
        const ov = [...document.querySelectorAll('.ov')].pop(),
        form = ov.querySelector('form'),
        ok = form.querySelector('footer .pri'),
        okText = ok.textContent;
        form.elements.tags.closest('.fl').insertAdjacentHTML(
            'beforebegin',
            fldD(
                '角色卡連結<span data-mode-text>（單個）</span>',
                '<input name="sheetUrl" placeholder="貼上 Google 試算表網址" aria-label="角色卡連結"><textarea name="sheetUrls" rows="4" wrap="off" spellcheck="false" placeholder="貼上 Google 試算表網址，一行一個" aria-label="多個角色卡連結" style="display:none"></textarea>',
                '<span data-st style="white-space:pre-line"></span>'
            )
        );
        const el = form.elements.sheetUrl,
        area = form.elements.sheetUrls,
        st = form.querySelector('[data-st]'),
        modeText = form.querySelector('[data-mode-text]'),
        title = modeText.parentElement,
        single = ['name', 'subtitle', 'avatar'].map(k => form.elements[k].closest('.fl'));
        const HINT = '貼上後自動讀取，試算表需開放「知道連結者可檢視」',
        HINT_MANY = '一行一個連結，按儲存後才開始讀取。標籤和劇本會套用到全部角色。';
        /* 沒按換行就接著貼下一個：自動分行 */
        const splitLinks = v => v.replace(/(\S)[ \t]*(?=https?:\/\/docs\.google\.com\/)/g, '$1\n');
        const linesOf = v => [...new Set(splitLinks(v).split('\n').map(s => s.trim()).filter(Boolean))];
        let many = false,
        busy = false,
        data,
        url,
        seq = 0;
        st.textContent = HINT;
        async function readOne() {
            const u = el.value.trim(),
            n = ++seq;
            data = null;
            ok.disabled = false;
            if (linesOf(u).length > 1) {
                st.textContent = '這裡有不只一個連結，點上面的標題可切換成「多個」';
                return
            }
            if (!isSheetUrl(u)) {
                st.textContent = HINT;
                return
            }
            const have = dupOf(u, existingSheets());
            if (have) {
                st.textContent = '已經有這個角色了：' + have.name + '（不會重複新增，要新增請換別的連結）';
                ok.disabled = true;
                return
            }
            st.textContent = '讀取中…';
            ok.disabled = true;
            try {
                const d = await readCharacterSheet(u);
                if (n !== seq)
                    return;
                data = d;
                url = u;
                if (!form.elements.name.value)
                    form.elements.name.value = d.name || '';
                st.textContent = '已讀取：' + d.name
            } catch (e) {
                if (n === seq)
                    st.textContent = '讀取失敗：' + e.message
            }
            if (n === seq)
                ok.disabled = false
        }
        el.addEventListener('input', readOne);
        area.addEventListener('input', () => {
            const v = splitLinks(area.value);
            if (v !== area.value)
                area.value = v
        });
        /* 切換單個／多個：標題看起來和其他欄位一樣，只是可以點 */
        title.setAttribute('role', 'button');
        title.tabIndex = 0;
        title.style.cssText = 'cursor:pointer;justify-self:start;user-select:none';
        function toggle() {
            if (busy)
                return;
            many = !many;
            modeText.textContent = many ? '（多個）' : '（單個）';
            single.forEach(x => x.style.display = many ? 'none' : '');
            el.style.display = many ? 'none' : '';
            area.style.display = many ? '' : 'none';
            if (many) {
                const list = linesOf(area.value),
                first = linesOf(el.value).filter(u => !list.includes(u));
                area.value = [...list, ...first].join('\n');
                seq++; // 進行中的單個讀取作廢
                ok.disabled = false;
                st.textContent = HINT_MANY
            } else {
                el.value = linesOf(area.value)[0] || '';
                readOne()
            }
        }
        title.addEventListener('click', toggle);
        title.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle()
            }
        });
        async function addMany() {
            const pasted = linesOf(area.value);
            if (!pasted.length) {
                toast('請貼上試算表連結');
                return
            }
            /* 已經有的、或這次貼了兩次的，都不再新增 */
            const have = existingSheets(),
            kept = [],
            lines = [],
            dupNames = [];
            pasted.forEach(u => {
                const r = sheetRef(u),
                h = dupOf(u, have);
                if (h)
                    dupNames.push(h.name);
                else
                    if (r && kept.some(x => sameSheet(r, x)))
                        dupNames.push('（這次貼了兩次的連結）');
                    else {
                        if (r)
                            kept.push(r);
                        lines.push(u)
                    }
            });
            const dupNote = dupNames.length ? '已略過 ' + dupNames.length + ' 個重複：' + dupNames.join('、') : '';
            if (!lines.length) {
                st.textContent = dupNote;
                toast('這些角色都已經有了，沒有新增');
                return
            }
            busy = true;
            ok.disabled = true;
            area.readOnly = true;
            const res = [];
            let next = 0,
            done = 0;
            const show = () => {
                ok.textContent = `讀取中 ${done}/${lines.length}`;
                st.textContent = lines.map((u, i) => `${i + 1}. ` + (!res[i] ? '讀取中…' : res[i].data ? res[i].data.name : '讀取失敗：' + res[i].error)).join('\n')
            };
            show();
            await Promise.all(
                [0, 1, 2].map(async() => {
                    // 視窗被關掉就停止
                    while (next < lines.length && ov.isConnected) {
                        const i = next++;
                        try {
                            res[i] = { data: await readCharacterSheet(lines[i]) }
                        } catch (e) {
                            res[i] = { error: e.message }
                        }
                        done++;
                        show()
                    }
                })
            );
            if (!ov.isConnected)
                return; // 取消＝一個都不建立
            const tags = splitTags(form.elements.tags.value),
            scns = [...form.querySelectorAll('[data-scn]:checked')].map(b => b.dataset.scn),
            failed = [];
            let added = 0;
            lines.forEach((u, i) => {
                const d = res[i].data;
                if (!d) {
                    failed.push([u, res[i].error]);
                    return
                }
                const nc = Object.assign(blankChar(), {
                    name: d.name,
                    subtitle: '',
                    avatar: '',
                    tags: [...tags]
                });
                S.chars.push(nc);
                scns.forEach(id => setCast(W(id), nc.id, true));
                apply(nc, d, u);
                added++
            });
            if (added) {
                save();
                render()
            }
            busy = false;
            if (!failed.length) {
                ov.close();
                toast(`已新增 ${added} 個角色` + (dupNames.length ? `，略過 ${dupNames.length} 個已存在的` : ''));
                return
            }
            /* 失敗的留在框裡，修好權限後可以直接再按一次儲存 */
            area.readOnly = false;
            area.value = failed.map(f => f[0]).join('\n');
            st.textContent = (dupNote ? dupNote + '\n' : '') + `已新增 ${added} 個，下面 ${failed.length} 個沒有成功：\n` + failed.map((f, i) => `${i + 1}. ${f[1]}`).join('\n');
            ok.textContent = okText;
            ok.disabled = false
        }
        let before;
        ov.addEventListener(
            'submit',
            e => {
                before = new Set(S.chars);
                if (!many)
                    return;
                e.preventDefault();
                e.stopPropagation();
                if (!busy)
                    addMany()
            },
            true
        );
        /* 單個：原本的流程建立角色後，再帶入試算表資料 */
        form.addEventListener(
            'submit',
            () => {
                const nc = S.chars.find(x => !before.has(x));
                if (nc && data && url === el.value.trim()) {
                    apply(nc, data, url);
                    save();
                    render()
                }
            }
        );
    };
    /* 編輯角色卡：貼上「只有網址」的新行時，帶入一次角色名稱 */
    document.addEventListener(
        'paste',
        e => {
            const ta = e.target;
            if (ta.name !== 'links')
                return;
            setTimeout(
                async() => {
                    for (const line of ta.value.split('\n')) {
                        const u = line.trim();
                        if (/\s/.test(u) || !isSheetUrl(u))
                            continue;
                        let name;
                        try {
                            name = (await readCharacterSheet(u)).name
                        } catch (err) {
                            toast('讀不到角色名稱：' + err.message);
                            continue
                        }
                        ta.value = ta.value.split('\n').map(l => l.trim() === u ? name + ' ' + u : l).join('\n')
                    }
                }
            )
        }
    );
    /* 打開角色卡：比對試算表（基礎數值＋技能），確認後才更新 */
    const seen = {};
    /* 隨身物品只差在分隔符號時，直接換成有頓號的版本；手動改過內容的不動 */
    function fixItems(t, v) {
        const f = S.chars.find(c => c.tabs.includes(t))?.fields.find(f => norml(f.label) === '隨身物品'),
        bare = x => String(x).replace(/[\s　、，,；;｜]/g, '');
        if (f && f.value && v && f.value !== v && (bare(f.value) === bare(v) || (!/[、，,；;\n]/.test(f.value) && bare(v).includes(bare(f.value))))) {
            f.value = v;
            save()
        }
    }
    async function check(t) {
        const link = (t.items || []).find(l => isSheetUrl(l.url));
        if (!link)
            return;
        const s = seen[t.id] = {
            url: link.url,
            msg: '正在比對試算表…'
        };
        try {
            const d = await readCharacterSheet(link.url),
            n = statsOf(d);
            s.diff = Object.fromEntries(STATS.filter(k => n[k] && n[k] !== (t.stats?.[k] || '')).map(k =>[k, n[k]]));
            fixItems(t, d.items);
            const ns = skillsOf(d.skills),
            os = skillsOf(t.skills);
            s.skills = Object.keys(ns).length ? d.skills : null;
            s.sdiff = s.skills ? [...new Set([...Object.keys(os), ...Object.keys(ns)])].filter(k => (os[k] || '') !== (ns[k] || '')).map(k =>[k, os[k] || '', ns[k] || '']) : [];
            s.msg = Object.keys(s.diff).length || s.sdiff.length ? '' : '數值與技能都和試算表一致'
        } catch (e) {
            s.msg = '比對失敗：' + e.message
        }
        render()
    }
    const sheet0 = cSheet;
    cSheet = (c, t) => {
        let last = t.history?.at(-1);
        const cur = t.stats || {};
        /* 舊紀錄沒有存技能：把目前的技能補到最後一筆，下次更新才比得出差異 */
        if (EDIT && last && !last.skills) {
            last.skills = skillsOf(t.skills);
            save()
        }
        if (EDIT && STATS.some(k => cur[k]) && (!last || STATS.some(k => (last.stats[k] || '') !== (cur[k] || '')))) {
            snap(t, last ? '手動修改' : '初始紀錄');
            save()
        }
        const link = (t.items || []).find(l => isSheetUrl(l.url));
        if (EDIT && link && seen[t.id]?.url !== link.url)
            setTimeout(() => {
                if (seen[t.id]?.url !== link.url)
                    check(t)
            });
        const s = EDIT && seen[t.id],
        diff = s && s.diff || {},
        sdiff = s && s.sdiff || [],
        n = Object.keys(diff).length + sdiff.length;
        let h = sheet0(c, t);
        for (const k in diff)
            h = h.replace(
                new RegExp(`<small>${k}</small><b>(.*?)</b>`),
                (m,
                v) => `<small>${k}</small><b>${v}<span style="color:var(--ac)"> → ${esc(diff[k])}</span></b>`
            );
        if (s)
            h += `${sdiff.length ? `<div style="margin-top:14px"><b>技能變化</b><dl class="kv">${sdiff.map(
                ([k, a, b]) => `<dt>${esc(k)}</dt><dd>${esc(a || '—')} <span style="color:var(--ac)">→ ${esc(b || '移除')}</span></dd>`
            ).join('')}</dl></div>` : ''}<div class="row" style="margin-top:14px">${n ? `<span>有 ${n} 項改變</span><select data-sscn style="width:auto" aria-label="這次變化的劇本"><option>未指定劇本</option>${S.worlds.map(w => `<option>${esc(w.name)}</option>`).join('')}</select><button class="btn pri" data-sup="${c.id}/${t.id}">更新</button><button class="btn" data-sno="${t.id}">先不要</button>` : `<span class="note" style="margin:0">${esc(s.msg || '')}</span><button class="btn sm" data-sre="${c.id}/${t.id}">重新比對</button>`}</div>`;
        const sk = Object.entries(t.skills || {});
        if (sk.length)
            h += `<details style="margin-top:20px"><summary>技能（${sk.length}）</summary><dl class="kv">${sk.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(text(v))}</dd>`).join('')}</dl></details>`;
        return h + chart(c, t)
    };

    /* 折線圖：只畫「曾經改變過」的項目；左右拖動垂直線查看每一次紀錄 */
    const off = new Set(), pick = {};
    let charts = {};
    const valOf = (e, key) => {
        const m = key[0] === 'S' ? e.stats : e.skills;
        return m ? String(m[key.slice(2)] ?? '') : null
    }; // null＝那筆紀錄沒有存
    const changed = (H, i, key) => {
        if (!i)
            return false;
        const a = valOf(H[i - 1], key),
        b = valOf(H[i], key);
        return a !== null && b !== null && a !== b
    };
    function keysOf(H) {
        const names = [...new Set(H.flatMap(e => Object.keys(e.skills || {})))];
        return [...STATS.map(k => 'S:' + k), ...names.map(k => 'K:' + k)].filter(key => H.some((_, i) => changed(H, i, key)))
    }
    const colorOf = (key, keys) => key[0] === 'S' ? `hsl(${STATS.indexOf(key.slice(2)) * 30} 65% 48%)` : `hsl(${Math.round(keys.filter(k => k[0] === 'K').indexOf(key) * 137.5 + 15) % 360} 65% 48%)`;
    function info(cid) {
        const { H, keys, i } = charts[cid],
        e = H[i],
        dot = k => `<span style="color:${colorOf(k, keys)}">●</span> ${esc(k.slice(2))}`;
        const shown = keys.filter(k => !off.has(k)), list = i ? shown.filter(k => changed(H,
        i,
        k)) : shown.filter(k => valOf(e,
        k));
        const rows = list.map(
            k => {
                const b = valOf(e, k);
                if (!i)
                    return `<dt>${dot(k)}</dt><dd>${esc(b)}</dd>`;
                const a = valOf(H[i - 1],
                k), d = Number(b) - Number(a), num = a !== '' && b !== '' && Number.isFinite(d);
                return `<dt>${dot(k)}</dt><dd>${esc(a || '—')} → <b>${esc(b || '移除')}</b>${num ? ` <span style="color:var(--mut)">（${d > 0 ? '+' : ''}${d}）</span>` : ''}</dd>`
            }
        ).join('');
        return `<div class="row" style="justify-content:space-between"><b>${esc(e.scn)}</b><span style="color:var(--mut)">${new Date(e.at).toLocaleDateString()}（${i + 1}／${H.length}）</span></div>${rows ? `<dl class="kv" style="margin-top:8px">${rows}</dl>` : '<p class="note" style="margin:8px 0 0">這次沒有改變</p>'}`
    }
    function chart(c, t) {
        const H = t.history || [];
        if (!H.length)
            return '';
        const keys = keysOf(H),
        shown = keys.filter(k => !off.has(k)),
        num = (i, k) => {
            const v = valOf(H[i], k);
            return v === null || v === '' ? NaN : Number(v)
        };
        const edit = E(
            `<details><summary>修改每筆紀錄的劇本</summary>${H.map(
                (e, i) => `<label class="row" style="margin-top:8px"><span>${new Date(e.at).toLocaleDateString()}</span><input style="flex:1;width:0" value="${esc(e.scn)}" data-hs="${c.id}/${t.id}/${i}"></label>`
            ).join('')}</details>`
        );
        const title = '<h3 style="margin:32px 0 10px">數值成長紀錄</h3>';
        if (!keys.length)
            return title + '<p class="note">還沒有數值或技能改變。之後更新角色卡，變動的項目會畫在這裡。</p>' + edit;
        const all = H.flatMap((_, i) => shown.map(k => num(i, k))).filter(Number.isFinite), lo = all.length ? Math.max(0, Math.min(...all) - 5) : 0, hi = all.length ? Math.max(...all) + 5 : 100;
        const W = Math.max(300, Math.min(innerWidth - 40, 900)), X = i => H.length < 2 ? W / 2 : 40 + i * (W - 56) / (H.length - 1), Y = v => 200 - (v - lo) / (hi - lo) * 185;
        const i = Math.min(pick[t.id] ?? H.length - 1, H.length - 1);
        charts[t.id] = {
            H,
            keys,
            i,
            xs: H.map((_, j) => X(j)),
            W
        };
        let g = [lo, (lo + hi) / 2, hi].map(
            v => `<line x1="30" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v) + 4}" font-size="11" fill="var(--mut)">${Math.round(v)}</text>`
        ).join('');
        const step = Math.ceil(H.length / Math.floor((W - 40) / 40));
        g += H.map(
            (e, j) => {
                if ((H.length - 1 - j) % step)
                    return '';
                const d = new Date(e.at);
                return `<text x="${X(j)}" y="222" text-anchor="middle" font-size="11" fill="var(--mut)">${d.getMonth() + 1}/${d.getDate()}</text>`
            }
        ).join('');
        g += `<line data-cur x1="${X(i)}" x2="${X(i)}" y1="8" y2="206" stroke="var(--ink)" stroke-width="1.5"/>`;
        for (const k of shown) {
            const col = colorOf(k, keys),
            p = H.map((_, j) =>[j, num(j, k)]).filter(a => Number.isFinite(a[1]));
            g += `<polyline fill="none" stroke="${col}" stroke-width="2" points="${p.map(([j, v]) => X(j) + ',' + Y(v)).join(' ')}"/>`;
            g += p.map(([j, v]) => `<circle cx="${X(j)}" cy="${Y(v)}" r="3.5" fill="${col}"/>`).join('')
        }
        return `${title}<div class="checks"><button class="btn sm" data-sall="1">全部</button><button class="btn sm" data-sall="">清除</button>${keys.map(
            k => `<label><input type="checkbox" data-sk="${esc(k)}" ${off.has(k) ? '' : 'checked'}><span style="color:${colorOf(k, keys)}">●</span>${esc(k.slice(2))}</label>`
        ).join('')}</div>
 <svg data-chart="${t.id}" viewBox="0 0 ${W} 230" tabindex="0" role="slider" aria-label="成長紀錄，左右拖動或用方向鍵查看" aria-valuemin="1" aria-valuemax="${H.length}" aria-valuenow="${i + 1}" style="display:block;width:100%;height:auto;margin-top:12px;touch-action:pan-y;user-select:none;cursor:ew-resize;outline:none">${g}</svg>
 <div data-info="${t.id}" style="margin-top:10px;padding:12px 16px;border:1px solid var(--line);border-radius:12px;background:var(--card)">${info(t.id)}</div>${edit}`
    }
    /* 垂直線只停在紀錄點上，沒有中間值 */
    function move(svg, i) {
        const id = svg.dataset.chart,
        m = charts[id];
        if (!m)
            return;
        i = Math.max(0, Math.min(m.H.length - 1, i));
        if (i === m.i)
            return;
        m.i = pick[id] = i;
        const l = svg.querySelector('[data-cur]');
        l.setAttribute('x1', m.xs[i]);
        l.setAttribute('x2', m.xs[i]);
        svg.setAttribute('aria-valuenow', i + 1);
        document.querySelector(`[data-info="${id}"]`).innerHTML = info(id)
    }
    function drag(e) {
        const svg = e.target.closest?.('[data-chart]');
        if (!svg)
            return;
        const m = charts[svg.dataset.chart];
        if (!m)
            return;
        const r = svg.getBoundingClientRect(),
        x = (e.clientX - r.left) * m.W / r.width;
        move(
            svg,
            m.xs.reduce((best, v, j) => Math.abs(v - x) < Math.abs(m.xs[best] - x) ? j : best, 0)
        )
    }
    document.addEventListener('pointerdown', drag);
    document.addEventListener('pointermove', drag);
    document.addEventListener(
        'keydown',
        e => {
            const svg = e.target.closest?.('[data-chart]'),
            d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
            if (!svg || !d)
                return;
            e.preventDefault();
            move(svg, charts[svg.dataset.chart].i + d)
        }
    );
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-sup],[data-sno],[data-sre],[data-sall]');
            if (!b)
                return;
            const d = b.dataset;
            if (d.sall !== undefined) {
                off.clear();
                if (!d.sall)
                    document.querySelectorAll('[data-sk]').forEach(x => off.add(x.dataset.sk))
            } else
                if (d.sno)
                    seen[d.sno] = {
                        url: seen[d.sno].url,
                        msg: '這次沒有更新'
                    };
                else {
                    const[cid, tid] = (d.sup || d.sre).split('/'),
                    t = tabOf(cid, tid);
                    if (d.sre)
                        return check(t);
                    const s = seen[tid];
                    t.stats = {
                        ...t.stats,
                        ...s.diff
                    };
                    if (s.skills)
                        t.skills = s.skills;
                    snap(t, document.querySelector('[data-sscn]').value);
                    delete pick[tid];
                    seen[tid] = {
                        url: s.url,
                        msg: '已更新'
                    };
                    save()
                }
            render()
        }
    );
    document.addEventListener(
        'change',
        e => {
            const d = e.target.dataset;
            if (d.sk) {
                e.target.checked ? off.delete(d.sk) : off.add(d.sk);
                render()
            } else
                if (d.hs) {
                    const[c, t, i] = d.hs.split('/');
                    tabOf(c, t).history[i].scn = e.target.value;
                    save();
                    render()
                }
        }
    );

    /* ===== 紅點提示＋一鍵更新 =====
   紅點只存在這個瀏覽器（localStorage），只有編輯模式看得到。
   sheet＝技能或數值和試算表不同（顯示在角色卡分頁）；rec＝新增了劇本（顯示在介紹分頁的「經歷過的劇本」）。
   看過那一頁、再離開，該紅點就消失；角色卡右上角的紅點在所有細項都看過後才消失。 */
    const DOT = {
        c: null,
        get() {
            if (!DOT.c) {
                try {
                    DOT.c = JSON.parse(localStorage.getItem('oc-dots') || '{}')
                } catch (e) {
                    DOT.c = {}
                }
            }
            return DOT.c
        },
        put() {
            try {
                localStorage.setItem('oc-dots', JSON.stringify(DOT.c || {}))
            } catch (e) {}
        },
        set(cid, k, on) {
            const o = DOT.get(),
            d = o[cid] || (o[cid] = {});
            if (on)
                d[k] = 1;
            else
                delete d[k];
            if (!Object.keys(d).length)
                delete o[cid];
            DOT.put()
        },
        any(cid) {
            const d = DOT.get()[cid];
            return !!d && Object.keys(d).length > 0
        }
    };
    window.DOTS = {
        has: id => !!EDIT && DOT.any(id)
    };
    const st = document.createElement('style');
    st.textContent = '[data-dot="1"]{position:relative}.rdot{position:absolute;top:7px;right:7px;width:6px;height:6px;border-radius:50%;background:#e5484d;box-shadow:0 0 0 1px var(--bg,#fff);pointer-events:none;z-index:5}.tabs a[data-dot] .rdot{top:4px;right:2px}h3[data-dot]{display:inline-block}h3[data-dot] .rdot{top:1px;right:-10px}';
    document.head.appendChild(st);
    const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    function recDot(c, h) {
        return EDIT && DOT.get()[c.id]?.rec ? h.replace('<h3>經歷過的劇本</h3>', '<h3 data-dot="1">經歷過的劇本<i class="rdot"></i></h3>') : h
    }
    /* 角色卡（格狀／列表）右上角 */
    try {
        if (typeof CARD !== 'undefined')
            for (const k of ['ccard', 'crow']) {
                const f0 = CARD[k];
                if (typeof f0 !== 'function')
                    continue;
                CARD[k] = function (c) {
                    const h = f0.apply(this, arguments);
                    return EDIT && c && DOT.any(c.id) ? String(h).replace(/^(\s*<[a-zA-Z][^>]*)>/, '$1 data-dot="1"><i class="rdot"></i>') : h
                }
            }
    } catch (e) {}
    /* 分頁列：角色卡分頁／介紹分頁 */
    const tabsBar0 = tabsBar;
    tabsBar = function (base) {
        let h = tabsBar0.apply(this, arguments);
        if (!EDIT || !/^c-/.test(base))
            return h;
        const c = S.chars.find(x => 'c-' + x.id === base),
        d = c && DOT.get()[c.id];
        if (!d)
            return h;
        for (const t of c.tabs) {
            if (!((t.type === 'sheet' && d.sheet) || (t.type === 'intro' && d.rec)))
                continue;
            h = h.replace(new RegExp('(<a href="#' + escRe(base + '-' + t.id) + '"[^>]*)>'), '$1 data-dot="1"><i class="rdot"></i>')
        }
        return h
    };
    /* 離開某一頁時，那一頁的紅點才消失 */
    let lastV = null;
    const view = () => {
        if (!EDIT || typeof R === 'undefined' || !R || R.v !== 'char')
            return null;
        const c = S.chars.find(x => x.id === R.id);
        if (!c)
            return null;
        const t = c.tabs.find(x => x.id === R.tab) || c.tabs[0];
        return t ? {
            cid: c.id,
            tid: t.id,
            type: t.type
        } : null
    };
    const render3 = render;
    render = function () {
        const v = view();
        if (lastV && (!v || v.cid !== lastV.cid || v.tid !== lastV.tid)) {
            if (lastV.type === 'sheet')
                DOT.set(lastV.cid, 'sheet', 0);
            if (lastV.type === 'intro')
                DOT.set(lastV.cid, 'rec', 0)
        }
        lastV = v;
        return render3.apply(this, arguments)
    };
    /* 一鍵更新：一張一張讀試算表。新劇本直接加入（日期＋劇本名稱相同就不重複）；技能／數值有差異只標紅點，進角色卡再確認 */
    const BULK = {
        run: 0,
        done: 0,
        total: 0
    };
    const paint = () => document.querySelectorAll('[data-bulk]').forEach(
        b => {
            b.disabled = !!BULK.run;
            b.textContent = BULK.run ? '檢查中 ' + BULK.done + '/' + BULK.total : '一鍵更新'
        }
    );
    async function probe(c) {
        const t = c.tabs.find(t => t.type === 'sheet' && (t.items || []).some(l => isSheetUrl(l.url)));
        if (!t)
            return null;
        const link = t.items.find(l => isSheetUrl(l.url)),
        d = await readCharacterSheet(link.url),
        n = statsOf(d);
        const diff = Object.fromEntries(STATS.filter(k => n[k] && n[k] !== (t.stats?.[k] || '')).map(k =>[k, n[k]]));
        const ns = skillsOf(d.skills),
        os = skillsOf(t.skills),
        skills = Object.keys(ns).length ? d.skills : null;
        const sdiff = skills ? [...new Set([...Object.keys(os), ...Object.keys(ns)])].filter(k => (os[k] || '') !== (ns[k] || '')).map(k =>[k, os[k] || '', ns[k] || '']) : [];
        const had = (c.records || []).length;
        (d.scenarioHistory || []).forEach(r => addRec(c, r.date, r.name, r.kp, r.reward, r.description));
        const added = (c.records || []).length - had,
        changed = Object.keys(diff).length + sdiff.length > 0;
        if (changed)
            seen[t.id] = {
                url: link.url,
                diff,
                skills,
                sdiff,
                msg: ''
            };
        else
            delete seen[t.id];
        DOT.set(c.id, 'sheet', changed);
        if (added > 0)
            DOT.set(c.id, 'rec', true);
        return {
            changed,
            added
        }
    }
    async function bulk() {
        if (BULK.run)
            return;
        const all = S.chars.filter(c => c.tabs.some(t => t.type === 'sheet' && (t.items || []).some(l => isSheetUrl(l.url))));
        if (!all.length) {
            toast('還沒有角色設定試算表連結');
            return
        }
        /* 設定裡有填「我的 PL 名稱」才篩選（跟角色頁的篩選同一套規則）；沒填就全部更新。角色卡的 PL 欄是空的也會更新（看不出是誰的） */
        const want = PLMINE.names(),
        list = want.length ? all.filter(c => PLMINE.isMine(c)) : all,
        skipped = all.length - list.length;
        if (!list.length) {
            toast('沒有角色的 PL 符合「' + want.join('、') + '」，請到設定檢查 PL 名稱');
            return
        }
        BULK.run = 1;
        BULK.done = 0;
        BULK.total = list.length;
        paint();
        let fail = 0,
        sk = 0,
        rc = 0;
        const q = [...list];
        await Promise.all(
            [0, 1, 2].map(
                async() => {
                    for (let c; (c = q.shift());) {
                        try {
                            const r = await probe(c);
                            if (r) {
                                if (r.changed)
                                    sk++;
                                rc += r.added
                            }
                        } catch (e) {
                            fail++
                        }
                        BULK.done++;
                        paint()
                    }
                }
            )
        );
        BULK.run = 0;
        save();
        render();
        toast('已檢查 ' + list.length + ' 張：新增劇本 ' + rc + ' 筆、技能有變化 ' + sk + ' 張' + (fail ? '、' + fail + ' 張讀取失敗' : '') + (skipped ? '；略過 ' + skipped + ' 張（PL 不在設定的名單內）' : ''))
    }
    document.addEventListener('click', e => {
        if (e.target.closest('[data-bulk]'))
            bulk()
    });
    if (window.CSORT) {
        const bar0 = CSORT.bar;
        CSORT.bar = () => (!EDIT ? '' : '<button type="button" class="hicon" data-bulk="1"' + (BULK.run ? ' disabled' : '') + ' title="一鍵更新：一張一張檢查試算表有沒有新劇本、技能變化" aria-label="一鍵更新"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5"/></svg>' + (BULK.run ? '<small>' + BULK.done + '/' + BULK.total + '</small>' : '') + '</button>') + bar0()
    }

    /* ===== 圖庫：日期選擇器、劇本搜尋、照片拍攝日期 ===== */
    const css2 = document.createElement('style');
    css2.textContent = '.dtw{position:relative;display:block}.dtw>input:not([data-dtp]){width:100%;padding-right:44px;box-sizing:border-box}.dtb{position:absolute;right:2px;top:2px;bottom:2px;width:40px;display:grid;place-items:center;cursor:pointer;color:var(--mut,#777);border-radius:8px}.dtb input{position:absolute;inset:0;width:100%;height:100%;min-height:0;opacity:0;cursor:pointer;border:0;padding:0}.scnq{position:relative}.scnq .sl{position:absolute;z-index:40;left:0;right:0;top:calc(100% + 4px);max-height:240px;overflow:auto;background:var(--card,#fff);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:4px}.ball.b6{grid-template-columns:auto minmax(0,1fr) minmax(0,1fr) auto minmax(0,1.3fr) auto}@media(max-width:600px){.ball.b6{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}.scnq .sl button em{font-style:normal;font-size:13px;color:var(--mut,#777);white-space:nowrap}.scnq .sl button span{min-width:0;overflow:hidden;text-overflow:ellipsis}.scnq .sl button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left;min-height:44px;padding:8px 12px;border:0;background:none;border-radius:8px;font:inherit;color:inherit;cursor:pointer}.scnq .sl button:hover,.scnq .sl button:focus-visible{background:var(--soft,#f3f3f3)}';
    document.head.appendChild(css2);
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    /* 日期欄：可以直接打字（例如 2026-05），右邊的月曆按鈕會跳出日期選擇器 */
    window.dtField = (name, val, ph, attrs = '') => `<div class="dtw"><input ${name ? `name="${name}" ` : ''}value="${esc(val || '')}" placeholder="${esc(ph || '')}" autocomplete="off" ${attrs}><label class="dtb" title="選日期"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg><input type="date" tabindex="-1" data-dtp aria-label="選擇日期"></label></div>`;
    document.addEventListener(
        'click',
        e => {
            const p = e.target.closest?.('[data-dtp]');
            if (!p)
                return;
            const t = p.closest('.dtw').querySelector('input:not([data-dtp])').value.trim(),
            pad = a => a.split('-').map((x, i) => i ? x.padStart(2, '0') : x);
            if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(t))
                p.value = pad(t).join('-');
            else
                if (/^\d{4}-\d{1,2}$/.test(t))
                    p.value = pad(t).join('-') + '-01';
            try {
                p.showPicker()
            } catch (_) {}
        }
    );
    document.addEventListener(
        'change',
        e => {
            const p = e.target;
            if (!p.matches?.('[data-dtp]') || !p.value)
                return;
            const i = p.closest('.dtw').querySelector('input:not([data-dtp])');
            i.value = p.value;
            i.dispatchEvent(new Event('input', {
                bubbles: true
            }))
        }
    );
    /* 劇本欄：打字搜尋現有劇本，沒有的可以直接新增。欄位的值是劇本 id，或「new:名稱」（送出後才真的建立） */
    const scnName = id => S.worlds.find(w => w.id === id)?.name || '';
    window.scnBox = (name, id) => `<div class="scnq" data-scnq><input type="hidden" name="${name}" value="${esc(id || '')}"><input type="text" class="sq" value="${esc(scnName(id))}" placeholder="打字搜尋劇本，沒有的可以直接新增" aria-label="劇本／活動" autocomplete="off" spellcheck="false"><div class="sl" hidden></div></div>`;
    window.scnSet = (box, id, label) => {
        box.querySelector('input[type=hidden]').value = id;
        box.querySelector('.sq').value = label;
        box.querySelector('.sl').hidden = true
    };
    window.scnResolve = v => {
        v = String(v || '');
        if (!v.startsWith('new:'))
            return v;
        const n = v.slice(4).trim();
        if (!n)
            return '';
        let w = S.worlds.find(w => w.name.trim() === n);
        if (!w)
            S.worlds.push(
                w = {
                    id: uid(),
                    name: n,
                    tagline: '',
                    cover: '',
                    desc: '',
                    sections:[],
                    paros:[],
                    events:[],
                    cast:[]
                }
            );
        return w.id
    };
    function scnList(b) {
        const q = b.querySelector('.sq'),
        l = b.querySelector('.sl'),
        raw = q.value.trim(),
        t = raw.toLowerCase();
        const hit = S.worlds.filter(w => !t || w.name.toLowerCase().includes(t)).slice(0, 30),
        exact = S.worlds.some(w => w.name.trim().toLowerCase() === t);
        let h = hit.map(
            w => `<button type="button" data-sid="${esc(w.id)}"><span>${esc(w.name)}</span><em>＋ 新增</em></button>`
        ).join('');
        if (t && !exact)
            h += `<button type="button" data-snew="${esc(raw)}"><span>新劇本「${esc(raw)}」</span><em>＋ 新增</em></button>`;
        l.innerHTML = h;
        l.hidden = !h
    }
    document.addEventListener(
        'input',
        e => {
            const q = e.target.closest?.('.scnq .sq');
            if (!q)
                return;
            const b = q.closest('.scnq');
            b.querySelector('input[type=hidden]').value = '';
            scnList(b)
        }
    );
    document.addEventListener(
        'focusin',
        e => {
            const q = e.target.closest?.('.scnq .sq');
            if (q)
                scnList(q.closest('.scnq'))
        }
    );
    document.addEventListener('mousedown', e => {
        if (e.target.closest?.('.scnq .sl button'))
            e.preventDefault()
    });
    document.addEventListener(
        'click',
        e => {
            const o = e.target.closest?.('.scnq .sl button');
            if (!o)
                return;
            e.preventDefault();
            const b = o.closest('.scnq');
            if (o.dataset.snew !== undefined)
                scnSet(b, 'new:' + o.dataset.snew, o.dataset.snew);
            else {
                const w = S.worlds.find(w => w.id === o.dataset.sid);
                if (w)
                    scnSet(b, w.id, w.name)
            }
        }
    );
    document.addEventListener(
        'focusout',
        e => {
            const q = e.target.closest?.('.scnq .sq');
            if (!q)
                return;
            const b = q.closest('.scnq');
            setTimeout(
                () => {
                    if (!b.isConnected)
                        return;
                    const h = b.querySelector('input[type=hidden]');
                    if (!h.value) {
                        const w = S.worlds.find(w => w.name.trim() === q.value.trim());
                        if (w && q.value.trim())
                            scnSet(b, w.id, w.name);
                        else
                            q.value = ''
                    }
                    b.querySelector('.sl').hidden = true
                },
                150
            )
        }
    );
    /* 照片的拍攝日期：優先讀圖片裡的 EXIF（JPEG、PNG、WebP）；沒有就用檔案的修改日期。修改日期是今天的話視為不可靠，留空 */
    function exifDate(buf) {
        const dv = new DataView(buf),
        len = buf.byteLength;
        let tiff = -1;
        const asc = (o, n) => {
            let s = '';
            for (let i = 0; i < n && o + i < len; i++)
                s += String.fromCharCode(dv.getUint8(o + i));
            return s
        };
        if (len > 4 && dv.getUint16(0) === 0xFFD8) {
            let p = 2;
            while (p + 4 < len) {
                if (dv.getUint8(p) !== 0xFF)
                    break;
                const mk = dv.getUint8(p + 1),
                sz = dv.getUint16(p + 2);
                if (mk === 0xE1 && asc(p + 4, 6) === 'Exif\0\0') {
                    tiff = p + 10;
                    break
                }
                if (mk === 0xDA)
                    break;
                p += 2 + sz
            }
        } else
            if (asc(1, 3) === 'PNG') {
                let p = 8;
                while (p + 8 < len) {
                    const sz = dv.getUint32(p),
                    ty = asc(p + 4, 4);
                    if (ty === 'eXIf') {
                        tiff = p + 8;
                        break
                    }
                    if (ty === 'IDAT')
                        break;
                    p += 12 + sz
                }
            } else
                if (asc(0, 4) === 'RIFF' && asc(8, 4) === 'WEBP') {
                    let p = 12;
                    while (p + 8 < len) {
                        const ty = asc(p, 4),
                        sz = dv.getUint32(p + 4, true);
                        if (ty === 'EXIF') {
                            tiff = p + 8 + (asc(p + 8, 6) === 'Exif\0\0' ? 6 : 0);
                            break
                        }
                        p += 8 + sz + (sz & 1)
                    }
                }
        if (tiff < 0 || tiff + 8 > len)
            return '';
        const le = asc(tiff, 2) === 'II',
        u16 = o => dv.getUint16(o, le),
        u32 = o => dv.getUint32(o, le);
        const ifd = (off, tags) => {
            const o = tiff + off,
            out = {};
            if (o + 2 > len)
                return out;
            const n = u16(o);
            for (let i = 0; i < n; i++) {
                const e = o + 2 + i * 12;
                if (e + 12 > len)
                    break;
                const tag = u16(e),
                type = u16(e + 2),
                cnt = u32(e + 4);
                if (!tags.includes(tag))
                    continue;
                if (type === 2 && cnt >= 10)
                    out[tag] = asc(cnt > 4 ? tiff + u32(e + 8) : e + 8, cnt);
                else
                    if (tag === 0x8769)
                        out[tag] = u32(e + 8)
            }
            return out
        };
        const a = ifd(u32(tiff + 4), [0x0132, 0x8769]),
        b = a[0x8769] ? ifd(a[0x8769], [0x9003, 0x9004]) : {},
        s = b[0x9003] || b[0x9004] || a[0x0132] || '';
        const m = /^(\d{4}):(\d\d):(\d\d)/.exec(s);
        return m && m[1] !== '0000' && m[2] !== '00' && m[3] !== '00' ? m[1] + '-' + m[2] + '-' + m[3] : ''
    }
    window.exifDate = exifDate;
    window.photoDate = async f => {
        try {
            const d = exifDate(await f.slice(0, 262144).arrayBuffer());
            if (d)
                return d
        } catch (e) {}
        if (f.lastModified) {
            const t = new Date(f.lastModified);
            if (ymd(t) !== ymd(new Date()))
                return ymd(t)
        }
        return ''
    };
    /* 單張新增：選好圖片後，日期還空著就帶入照片的拍攝日期 */
    document.addEventListener(
        'change',
        e => {
            const t = e.target;
            if (t.type !== 'file' || t.dataset.img !== 'img' || !t.files?.[0])
                return;
            const f = t.form;
            if (!f || !f.elements.artist || !f.elements.date || !f.elements.link)
                return;
            photoDate(t.files[0]).then(d => {
                if (d && !f.elements.date.value.trim())
                    f.elements.date.value = d
            })
        },
        true
    );
})();