/* 編輯器、上傳、拖曳、按鈕動作、圖片顯示範圍（接在 app.js 後面載入） */
'use strict';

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
 <div class="ball b6${inCol(t) ? ' ballc' : ''}"><span class="note" style="margin:0">一次填給全部</span><input data-all="artist" list="oc-artists" placeholder="繪師" aria-label="全部的繪師">${typeof dtField === 'function' ? dtField('', '', '日期', 'data-all="date" aria-label="全部的日期"') : '<input data-all="date" placeholder="日期" aria-label="全部的日期">'}${inCol(t) ? '<input data-all="link" placeholder="繪師連結 https://" aria-label="全部的繪師連結">' : ''}<select class="rsel" data-all-rate aria-label="全部的內容分級">${rOpts('')}</select>${window.scnBox && !inCol(t) && !isWTab(t) ? scnBox('allscn', '') : ''}<button type="button" class="btn sm" data-apply>套用到全部</button></div>
 <details class="wsel" data-all-with><summary>這批圖全部都有的角色<span></span></summary>${charPick([], cid)}</details>
 <p class="note dupst" role="status" style="margin:0">⏳ 正在比對有沒有新增過…</p><p class="note" style="margin:0">每張都可以分開填繪師、劇本和 ft. 角色；不要的圖按右邊的 ✕ 移除。</p>${dates.some(Boolean) ? '<p class="note" style="margin:0">已帶入照片的拍攝日期（讀不到的留空），可以直接改。</p>' : ''}
 <div class="blist">${imgs.map(
                (u, i) => `<div class="bitem" data-i="${i}"><img src="${u}" alt="第 ${i + 1} 張"><div class="bf"><div class="g2"><input name="artist_${i}" list="oc-artists" placeholder="繪師" aria-label="第 ${i + 1} 張的繪師">${typeof dtField === 'function' ? dtField('date_' + i, dates[i] || '', '日期，例如 2026-05', `aria-label="第 ${i + 1} 張的日期"`) : `<input name="date_${i}" value="${esc(dates[i] || '')}" placeholder="日期，例如 2026-05" aria-label="第 ${i + 1} 張的日期">`}</div><input name="link_${i}" placeholder="繪師連結 https://（選填）" aria-label="第 ${i + 1} 張的繪師連結"><input name="note_${i}" placeholder="備註（選填）" aria-label="第 ${i + 1} 張的備註">${window.scnBox && !inCol(t) && !isWTab(t) ? scnBox('scn_' + i, '') : ''}<select class="rsel" name="rate_${i}" aria-label="第 ${i + 1} 張的內容分級">${rOpts('')}</select><details class="wsel"><summary>ft. 角色<span></span></summary>${charPick([], cid)}</details></div><button type="button" class="ib sm" data-brm aria-label="移除第 ${i + 1} 張" title="不要這張">${ic('x')}</button></div>`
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
                    x.scn = isWTab(t) ? cid : window.scnResolve && !inCol(t) ? scnResolve(x.scn) : ''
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
        return `<p class="note" style="margin:0">長按分類那一列再拖曳，就能調整順序；名稱可以直接修改。頁面上方的分頁，長按後也可以直接拖曳。</p>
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
                    if (!keep && has)
                        trashTab(c, t);
                    c.tabs = c.tabs.filter(x => x !== t);
                    save();
                    refresh();
                    render()
                };
                if (!keep && !has)
                    return run();
                confirmBox(
                    `刪除「${t.name}」分類？`,
                    keep ? '裡面的資料會保留，之後重新加回這個分類就會再出現。' : `裡面的 ${t.items.length ? t.items.length + ' 個項目' : '內容'}會一起移到垃圾桶，40 天內可以在設定頁復原。`,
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
document.head.insertAdjacentHTML('beforeend', '<style>.grip,.grip *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.grip svg{pointer-events:none}#app .grip{border:0!important;box-shadow:none!important}</style>');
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
        if (['Gal', 'Art', 'Sprite'].includes(kind))
            toTrash(tabOf(d.p, d.t), x, i);
        if (kind === 'Ref')
            trashRef(C(d.p), x, i);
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
    confirmBox(`刪除${NAMES[kind]}？`, kind === 'Paro' ? '它的子分支會接到上一層，角色在這個分支的版本會一併刪除。' : ['Gal', 'Art', 'Sprite', 'Ref'].includes(kind) ? TRASH_NOTE() : '刪除後無法復原。', run)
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
                if (t.type === 'gallery' || t.type === 'articles' || t.type === 'video' || t.type === 'bgm')
                    t.items.forEach(g => {
                        if (g.with)
                            g.with = g.with.filter(x => !ids.has(x))
                    })
            }
        )
    );
    S.worlds.forEach(w => (w.tabs || []).forEach(t => (t.items || []).forEach(g => {
        if (g.with)
            g.with = g.with.filter(x => !ids.has(x))
    })));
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
            '劇本的設定、時間線和這團的關係線會移到垃圾桶（40 天內可復原），角色會保留。',
            () => {
                trashWorld(w);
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
            '角色的介紹、圖片、文章和關係會移到垃圾桶，40 天內可以在設定頁復原。',
            () => {
                const wid = c.worldId;
                trashChar(c);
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
        if (isWid(d.p))
            return wGalForm(d.p, d.t);
        galForm(d.p,
        d.t)
    }, edGal(d) {
        if (isWid(d.p))
            return wGalForm(d.p, d.t, d.id);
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
        const nf = {
            id: uid(),
            label: '新欄位',
            value: '',
            long: false
        };
        C(d.id).fields.push(nf);
        save();
        render();
        const k = app.querySelector(`.ie-k[data-i="${nf.id}"]`);
        if (k) {
            k.focus();
            k.select()
        }
    }, sortFld(d) {
        const c = C(d.id);
        if (!c)
            return;
        modal({
            title: '調整欄位順序',
            ok: '完成',
            body: `<p class="note" style="margin:0">長按欄位再拖曳，就能調整順序。短欄位和長文會分開顯示，各自照這裡的順序排。</p><div class="fsrt" data-sort="Fld" data-p="${c.id}">${c.fields.map(f => `<div class="fsr" data-sid="${f.id}">${grip()}<b>${esc(f.label || '（未命名）')}</b><small>${f.long ? '長文' : '短欄位'}</small></div>`).join('')}</div>`,
            onOk: () => {}
        })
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
                S.col = [];
                S.trash = [];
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
        im.style.maxWidth = 'none';
        im.style.maxHeight = 'none';
        im.style.width = zw + 'px';
        im.style.height = zh + 'px';
        im.style.left = L + 'px';
        im.style.top = T + 'px';
        rg.value = z
    },
    /* 圖片可能先載入暫時的小圖／占位圖，之後才換成原圖：每次 load 都用「目前」的實際尺寸重算，不要只鎖第一次的比例 */
    init = () => {
        if (!im.naturalWidth || (iw === im.naturalWidth && ih === im.naturalHeight))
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

