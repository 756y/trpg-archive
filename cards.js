/* 卡片顯示：角色與劇本的縮圖下面要放哪些資料、順序、比例、對齊。設定頁的選項和預覽也在這裡
   圖片和名稱固定顯示；設定存在 S.site.card，訪客看到的就是你選的樣子 */
(() => {
    const DEF = {
        chars: {
            items:['subtitle'],
            ratio: '3/4',
            align: 'left',
            label: false,
            flow: 'lines'
        },
        worlds: {
            items:['tagline', 'avs', 'count'],
            ratio: '16/10',
            align: 'left',
            label: false,
            flow: 'lines'
        }
    };
    const RATIOS = {
        chars:[['3/4', '直式 3:4'], ['2/3', '長直式 2:3'], ['4/5', '4:5'], ['1/1', '正方形']],
        worlds:[['16/10', '橫式 16:10'], ['16/9', '寬 16:9'], ['1/1', '正方形'], ['3/4', '直式 3:4']]
    };
    const cfg = k => {
        const s = (S.site.card || {})[k] || {},
        d = DEF[k];
        return {
            items: Array.isArray(s.items) ? s.items : d.items.map(id => ({
                id
            })),
            ratio: s.ratio || d.ratio,
            align: s.align || d.align,
            label: !!s.label,
            flow: s.flow || d.flow
        }
    };
    /* 要改設定時才把完整內容寫進資料 */
    function own(k) {
        S.site.card = S.site.card || {};
        return S.site.card[k] = cfg(k)
    }

    /* ---------- 可以選的項目 ---------- */
    /* 角色的欄位項目：模板和角色身上所有的短欄位，長文不適合放在縮圖 */
    function fieldNames() {
        const set = new Set();
        [...S.templates, ...S.chars].forEach(
            o => (o.fields || []).forEach(f => {
                const n = String(f.label || '').trim();
                if (n && !f.long)
                    set.add(n)
            })
        );
        return [...set]
    }
    function options(k) {
        return k === 'chars' ? [
            ['subtitle', '稱號／一句話'],
            ['tags', '標籤'],
            ['scns', '參加的劇本'],
            ...fieldNames().map(n =>['f:' + n, n])
        ] : [['tagline', '一句話簡介'], ['author', '作者'], ['avs', '角色頭像'], ['count', '角色人數'], ['names', '角色名字']]
    }
    const nameOf = (k, id) => options(k).find(o => o[0] === id)?.[1] || id.replace(/^f:/, '');

    /* ---------- 卡片內容 ---------- */
    function charText(c, id) {
        if (id === 'subtitle')
            return c.subtitle || '';
        if (id === 'tags')
            return(c.tags || []).join('、');
        if (id === 'scns')
            return scnsOf(c).map(w => w.name).join('、');
        const f = c.fields.find(f => String(f.label).trim() === id.slice(2));
        return f ? String(f.value || '').trim() : ''
    }
    function charLines(c) {
        const s = cfg('chars');
        return s.items.map(
            ({ id }) => {
                const v = charText(c, id);
                return v && s.label && id !== 'subtitle' ? nameOf('chars', id) + '：' + v : v
            }
        ).filter(Boolean)
    }
    function worldText(w, id) {
        const s = cfg('worlds');
        const v = id === 'tagline' ? w.tagline : id === 'author' ? w.author : id === 'names' ? charsOf(w.id).map(c => c.name).join('、') : '';
        return v && s.label && id !== 'tagline' ? nameOf('worlds', id) + '：' + v : v || ''
    }
    /* 換行時前兩個字、後兩個字各自綁在一起，任何一行都不會只剩一個字 */
    const keep = t => `<span class="kp">${esc(t)}</span>`;
    function words(v,
    sep = '') {
        const a = [...v];
        return a.length <= 3 ? keep(v + sep) : keep(a.slice(0, 2).join('')) + esc(a.slice(2, -2).join('')) + keep(a.slice(-2).join('') + sep)
    }
    /* flow：lines＝一項一行；inline＝排在同一行，放不下才整項換到下一行 */
    function textBlock(k,
    list,
    tag) {
        if (!list.length)
            return '';
        const inline = cfg(k).flow === 'inline',
        one = (v, i) => `<span class="ci">${words(v, inline && i < list.length - 1 ? '・' : '')}</span>`;
        return `<${tag} class="cl${inline ? ' inl' : ''}">${list.map(one).join('')}</${tag}>`
    }
    const style = k => {
        const r = cfg(k).ratio;
        return r === DEF[k].ratio ? '' : ` style="aspect-ratio:${r}"`
    };
    const al = k => cfg(k).align === 'center' ? ' tc' : '';
    const sid = (c, s) => s ? ` data-sid="${c.id}" draggable="false"` : '';
    const ccard = (c, s, g) => `<a class="ccard${al('chars')}" href="#c-${c.id}"${sid(c, s)}>${g ? E(grip('cgrip')) : ''}<div class="pic"${style('chars')}>${pic(c.avatar, c.name)}</div><h3>${esc(c.name)}</h3>${textBlock('chars', charLines(c), 'p')}</a>`;
    const crow = (c, s, g) => {
        return `<a class="lrow" href="#c-${c.id}"${sid(c,
        s)}>${g ? E(grip('cgrip')) : ''}<span class="th">${pic(c.avatar, c.name)}</span><span class="t"><b>${esc(c.name)}</b>${textBlock('chars', charLines(c), 'small')}</span></a>`
    };
    function wcard(w) {
        const cs = charsOf(w.id),
        ids = cfg('worlds').items.map(x => x.id),
        av = ids.includes('avs'),
        num = ids.includes('count');
        let done = false;
        let run = [];
        const flush = () => {
            const h = textBlock('worlds', run, 'p');
            run = [];
            return h
        };
        const body = ids.map(
            id => {
                if (id === 'avs' || id === 'count') {
                    if (done)
                        return '';
                    done = true;
                    const before = flush();
                    /* 頭像和人數排在同一行 */
                    const a = av && cs.length ? `<span class="avs">${cs.slice(0, 5).map(c => `<span>${pic(c.avatar, c.name)}</span>`).join('')}</span>` : '',
                    n = num ? `${cs.length} ${esc(L('charCount'))}` : '';
                    return before + (a || n ? `<div class="cnt">${a}${n}</div>` : '')
                }
                const v = worldText(w, id);
                if (v)
                    run.push(v);
                return ''
            }
        ).join('') + flush();
        return `<a class="wcard${al('worlds')}" href="#w-${w.id}" data-sid="${w.id}" draggable="false">${E(grip('cgrip'))}<div class="cov"${style('worlds')}>${pic(w.cover, w.name)}</div><div class="wb"><h3>${esc(w.name)}</h3>${body}</div></a>`
    }
    function wrow(w) {
        const ids = cfg('worlds').items.map(x => x.id),
        t = ids.map(id => id === 'avs' || id === 'count' ? '' : worldText(w, id)).filter(Boolean);
        return `<a class="lrow" href="#w-${w.id}" data-sid="${w.id}" draggable="false">${E(grip('cgrip'))}<span class="th w">${pic(w.cover, w.name)}</span><span class="t"><b>${esc(w.name)}</b>${textBlock('worlds', t, 'small')}</span>${ids.includes('count') ? `<span class="n">${charsOf(w.id).length} ${esc(L('charCount'))}</span>` : ''}</a>`
    }

    /* ---------- 設定頁 ---------- */
    /* 預覽挑資料填得最多的幾個來示範 */
    function samples(k) {
        const list = k === 'chars' ? S.chars : S.worlds,
        ids = cfg(k).items.map(x => x.id);
        const score = o => (k === 'chars' ? ids.filter(id => charText(o, id)).length + (o.avatar ? .5 : 0) : (o.tagline ? 1 : 0) + (o.author ? 1 : 0) + (o.cover ? .5 : 0) + Math.min(charsOf(o.id).length, 3) / 3);
        const real = [...list].sort((a, b) => score(b) - score(a)).slice(0, k === 'chars' ? 3 : 2);
        if (real.length)
            return real;
        return k === 'chars' ? [
            {
                id: 'demo',
                name: '範例角色',
                subtitle: '稱號或一句話',
                tags:['標籤'],
                avatar: '',
                fields: fieldNames().map(n => ({
                    label: n,
                    value: n + '內容'
                }))
            }
        ] : [{
            id: 'demo',
            name: '範例劇本',
            tagline: '一句話簡介',
            author: '作者名',
            cover: '',
            cast:[]
        }]
    }
    function preview(k) {
        const list = samples(k),
        card = k === 'chars' ? ccard : wcard,
        row = k === 'chars' ? crow : wrow;
        return `<div class="cprev" inert aria-label="預覽"><small>預覽・圖表</small><div class="${k === 'chars' ? 'cgrid' : 'wgrid'}">${list.map(o => card(o)).join('')}</div><small>預覽・列表</small><div class="lrows">${row(list[0])}</div></div>`
    }
    function block(k, title) {
        const s = cfg(k),
        sel = s.items.map(x => x.id),
        rest = options(k).filter(o => !sel.includes(o[0]));
        const seg = (prop, list, label) => `<div class="fl"><span>${label}</span><div class="seg">${list.map(
            ([v, l]) => `<button type="button" class="${String(s[prop]) === v ? 'on' : ''}" aria-pressed="${String(s[prop]) === v}" data-cc="${prop}" data-k="${k}" data-v="${v}">${l}</button>`
        ).join('')}</div></div>`;
        return `<div class="cset"><h3>${title}</h3>${preview(k)}
 <div class="fl"><span>名稱下面顯示（由上到下）</span><div class="cfix">圖片和名稱固定顯示</div>
 <div class="clist" data-sort="Card" data-p="${k}">${s.items.map(
            ({ id }, i) => `<div class="citem" data-sid="${esc(id)}">${grip()}<span>${esc(nameOf(k,
            id))}</span><button type="button" class="ib sm" data-cc="up" data-k="${k}" data-v="${i}" ${i ? '' : 'disabled'} aria-label="上移" title="上移">▲</button><button type="button" class="ib sm" data-cc="down" data-k="${k}" data-v="${i}" ${i < s.items.length - 1 ? '' : 'disabled'} aria-label="下移" title="下移">▼</button><button type="button" class="ib sm" data-cc="del" data-k="${k}" data-v="${i}" aria-label="不顯示" title="不顯示">${ic('x')}</button></div>`
        ).join('') || '<p class="note" style="margin:0">目前只顯示圖片和名稱。</p>'}</div></div>
 ${rest.length ? `<div class="fl"><span>點一下加入</span><div class="cadd">${rest.map(
            ([id, l]) => `<button type="button" class="chip" data-cc="add" data-k="${k}" data-v="${esc(id)}">＋ ${esc(l)}</button>`
        ).join('')}</div></div>` : ''}
 ${seg('flow', [['lines', '一項一行'], ['inline', '排在同一行']], '換行方式')}${seg('ratio', RATIOS[k], '圖片比例')}${seg('align', [['left', '靠左'], ['center', '置中']], '文字對齊')}${seg('label', [['false', '只顯示內容'], ['true', '加上項目名稱']], k === 'chars' ? '項目名稱（例如「年齡：25」）' : '項目名稱（例如「作者：某某」）')}
 <div><button type="button" class="btn sm" data-cc="reset" data-k="${k}">還原預設</button></div></div>`
    }
    const panel = () => `<section><h2>卡片顯示</h2>${fold('chars', '角色卡片', block('chars', '角色卡片'))}${fold('worlds', '劇本卡片', block('worlds', '劇本卡片'))}</section>`;
    document.addEventListener(
        'click',
        e => {
            const b = e.target.closest('[data-cc]');
            if (!b || b.disabled)
                return;
            const { cc, k, v } = b.dataset;
            if (cc === 'reset') {
                if (S.site.card)
                    delete S.site.card[k]
            } else {
                const s = own(k),
                i = +v;
                if (cc === 'add')
                    s.items = [...s.items, {
                        id: v
                    }];
                else
                    if (cc === 'del')
                        s.items.splice(i, 1);
                    else
                        if (cc === 'up' || cc === 'down') {
                            const j = i + (cc === 'up' ? -1 : 1);
                            [s.items[i], s.items[j]] = [s.items[j], s.items[i]]
                        } else
                            s[cc] = cc === 'label' ? v === 'true' : v
            }
            save();
            render()
        }
    );

    document.head.insertAdjacentHTML(
        'beforeend',
        `<style>
.ccard p.cl,.lrow small.cl{white-space:normal;overflow:visible;overflow-wrap:anywhere;text-wrap:pretty;line-height:1.6}
.cl .ci{display:block}.cl.inl .ci{display:inline-block;max-width:100%;vertical-align:top}
.kp{white-space:nowrap}
.wb p.cl{display:block;overflow-wrap:anywhere;text-wrap:pretty}
.wb p.cl:not(.inl) .ci:only-child{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.wb p.cl+p.cl{margin-top:2px}
.ccard.tc,.wcard.tc{text-align:center}.wcard.tc .cnt{justify-content:center}
.cset{display:grid;gap:14px;padding:16px;border:1px solid var(--line);border-radius:var(--r)}
.cset h3{margin:0;font:700 18px var(--serif)}
.cprev{display:grid;gap:8px;padding:12px;border-radius:var(--r);background:var(--soft);pointer-events:none}
.cprev>small{font-size:12px;color:var(--mut)}
.cprev .cgrid{grid-template-columns:repeat(3,minmax(0,180px))}
.cprev .wgrid{grid-template-columns:repeat(2,minmax(0,260px))}
.cprev .lrows{grid-template-columns:minmax(0,400px)}
.cprev .cgrip{display:none}
.cprev .ccard .pic,.cprev .wcard .cov{background:var(--card)}
.cfix{font-size:13px;color:var(--mut)}
.clist{display:grid;gap:6px}
.citem{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto auto;align-items:center;gap:4px;padding:3px 6px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
.citem>span:not(.grip){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.citem .ib:disabled{opacity:.25;cursor:default}
.cadd{display:flex;flex-wrap:wrap;gap:6px}
.cset .seg{width:max-content;max-width:100%}.cset .seg button{flex:none}
</style>`
    );
    window.CARD = {
        ccard,
        crow,
        wcard,
        wrow,
        panel,
        items: k => own(k).items
    };
})();