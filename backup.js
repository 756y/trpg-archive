/* 備份：匯出成 .zip（data.json＋images/），匯入支援 .zip 和舊的 .json。放在 login.js 之後載入 */
(() => {
    const TOKEN_RE = /backup-image:(images\/[A-Za-z0-9_.-]+)/g;
    const EXT = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'image/svg+xml': 'svg',
        'image/avif': 'avif',
        'image/bmp': 'bmp'
    };
    const MIME = Object.fromEntries(Object.entries(EXT).map(([m, e]) =>[e, m]));
    const CRC = Array.from(
        {
            length: 256
        },
        (_, n) => {
            for (let k = 0; k < 8; k++)
                n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
            return n >>> 0
        }
    );
    const crc = u => {
        let c = ~0;
        for (let i = 0; i < u.length; i++)
            c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8);
        return ~c >>> 0
    };
    const rec = (size, fields) => {
        const v = new DataView(new ArrayBuffer(size));
        fields.forEach(([at, val, n]) => n === 4 ? v.setUint32(at, val, true) : v.setUint16(at, val, true));
        return new Uint8Array(v.buffer)
    };
    /* 圖片本身已經壓縮過，zip 只打包不再壓縮 */
    function zip(files) {
        const parts = [],
        dir = [];
        let off = 0;
        for (const f of files) {
            const name = new TextEncoder().encode(f.name),
            c = crc(f.data),
            n = f.data.length;
            parts.push(
                rec(
                    30,
                    [
                        [0, 0x04034b50, 4],
                        [4, 20],
                        [6, 0x800],
                        [14, c, 4],
                        [18, n, 4],
                        [22, n, 4],
                        [26, name.length]
                    ]
                ),
                name,
                f.data
            );
            dir.push(
                rec(
                    46,
                    [
                        [0, 0x02014b50, 4],
                        [4, 20],
                        [6, 20],
                        [8, 0x800],
                        [16, c, 4],
                        [20, n, 4],
                        [24, n, 4],
                        [28, name.length],
                        [42, off, 4]
                    ]
                ),
                name
            );
            off += 30 + name.length + n
        }
        const size = dir.reduce((a, b) => a + b.length, 0);
        return new Blob(
            [
                ...parts,
                ...dir,
                rec(
                    22,
                    [[0, 0x06054b50, 4], [8, files.length], [10, files.length], [12, size, 4], [16, off, 4]]
                )
            ],
            {
                type: 'application/zip'
            }
        )
    }
    /* 也讀得懂解開後用其他軟體重新壓縮的檔案 */
    async function unzip(file) {
        const buf = await file.arrayBuffer(),
        v = new DataView(buf),
        out = new Map();
        let e = buf.byteLength - 22;
        while (e >= 0 && v.getUint32(e, true) !== 0x06054b50)
            e--;
        if (e < 0)
            throw new Error('zip');
        let p = v.getUint32(e + 16, true);
        for (let i = v.getUint16(e + 10, true); i > 0; i--) {
            const method = v.getUint16(p + 10, true),
            n = v.getUint32(p + 20, true),
            nl = v.getUint16(p + 28, true),
            at = v.getUint32(p + 42, true);
            const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)),
            start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
            let data = new Blob([new Uint8Array(buf, start, n)]);
            if (method === 8)
                data = await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
            else
                if (method)
                    throw new Error('zip');
            out.set(name, data);
            p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
        }
        return out
    }
    const dataURL = b => new Promise(
        (res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result);
            r.onerror = rej;
            r.readAsDataURL(b)
        }
    );

    async function build(note) {
        let text = JSON.stringify(S);
        const refs = [...new Set(text.match(/drive:[A-Za-z0-9_-]+|data:image\/[a-z0-9+.-]+;base64,[A-Za-z0-9+\/=]+/g) || [])],
        files = [],
        map = new Map();
        let missing = 0,
        i = 0;
        for (const ref of refs) {
            note(`整理圖片 ${++i}/${refs.length}`);
            try {
                const blob = ref.startsWith('drive:') ? await fullBlob(ref.slice(6)) : await(await fetch(ref)).blob();
                const name = `images/${i}.${EXT[blob.type] || 'jpg'}`;
                files.push({
                    name,
                    data: new Uint8Array(await blob.arrayBuffer())
                });
                map.set(ref,
                'backup-image:' + name)
            } catch (e) {
                missing++
            }
        }
        text = text.replace(/drive:[A-Za-z0-9_-]+|data:image\/[a-z0-9+.-]+;base64,[A-Za-z0-9+\/=]+/g, r => map.get(r) || r);
        files.unshift({
            name: 'data.json',
            data: new TextEncoder().encode(text)
        });
        return {
            blob: zip(files),
            count: files.length - 1,
            missing
        }
    }

    A.exportText = A.exportJSON;
    A.exportJSON = async() => {
        const el = modal({
            title: '匯出備份',
            body: '<p data-st role="status">準備中…</p>'
        }),
        st = el.querySelector('[data-st]');
        try {
            const { blob, count, missing } = await build(t => st.textContent = t),
            name = 'oc-backup-' + today() + '.zip';
            st.textContent = `${name}，含 ${count} 張圖片，約 ${(blob.size / 1048576).toFixed(1)} MB。` + (missing ? `有 ${missing} 張讀不到，沒有放進去，建議確認網路和登入後再匯出一次。` : '');
            st.insertAdjacentHTML('afterend', '<button type="button" class="btn pri" data-dl>下載檔案</button>');
            el.querySelector('[data-dl]').addEventListener(
                'click',
                () => {
                    const a = document.createElement('a'),
                    u = URL.createObjectURL(blob);
                    a.href = u;
                    a.download = name;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(u),
                    30000)
                }
            )
        } catch (e) {
            st.textContent = '匯出失敗：' + e.message
        }
    };

    async function read(f) {
        const isZip = new Uint8Array(await f.slice(0, 2).arrayBuffer()).join() === '80,75';
        if (!isZip)
            return JSON.parse(await f.text());
        const files = await unzip(f),
        key = [...files.keys()].find(k => /(^|\/)data\.json$/.test(k)),
        root = key.slice(0, -9),
        urls = new Map();
        const d = JSON.parse(await files.get(key).text());
        for (const[k, b]of files) {
            const name = k.slice(root.length);
            if (name.startsWith('images/') && !name.endsWith('/'))
                urls.set(name, await dataURL(new Blob([b], {
                    type: MIME[name.split('.').pop()] || 'image/jpeg'
                })))
        }
        const walk = o => {
            for (const k in o) {
                const v = o[k];
                if (typeof v === 'string')
                    o[k] = v.replace(TOKEN_RE, (all, n) => {
                        if (!urls.has(n))
                            throw new Error('缺圖');
                        return urls.get(n)
                    });
                else
                    if (v && typeof v === 'object')
                        walk(v)
            }
        };
        walk(d);
        return d
    }

    /* 合併匯入：原有資料一律保留，只補上沒有的（用 id 判斷是不是同一筆） */
    const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
    function merge(a, b) {
        if (Array.isArray(a)) {
            if (!Array.isArray(b))
                return a;
            if (!a.length)
                return b;
            for (const x of b) {
                if (isObj(x)) {
                    if (!x.id)
                        continue;
                    const old = a.find(y => y && y.id === x.id);
                    if (old)
                        merge(old, x);
                    else
                        a.push(x)
                } else
                    if (!a.includes(x))
                        a.push(x)
            }
            return a
        }
        if (isObj(a)) {
            if (isObj(b))
                for (const k in b) {
                    if (a[k] === undefined || a[k] === '')
                        a[k] = b[k];
                    else
                        if (a[k] && typeof a[k] === 'object')
                            a[k] = merge(a[k], b[k])
                }
            return a
        }
        return a
    }
    function combine(d) {
        /* 剛清空過（沒有角色也沒有劇本）就整份照備份還原，包含外觀和介面文字 */
        if (!S.chars.length && !S.worlds.length && !S.col?.length)
            return d;
        const cur = JSON.parse(JSON.stringify(S)),
        add = norm(d),
        names = new Set(cur.templates.map(t => t.name));
        add.templates = add.templates.filter(t => !names.has(t.name));
        return merge(cur, add)
    }

    A.importJSON = () => pickFiles(
        false,
        async([f]) => {
            let d;
            try {
                d = await read(f);
                if (!Array.isArray(d.chars) && !Array.isArray(d.worlds))
                    throw 0
            } catch (e) {
                toast('檔案格式不正確，或備份裡缺少圖片');
                return
            }
            confirmBox('把備份加進目前的資料？', '原有的內容會保留，只新增目前沒有的部分；同一筆資料兩邊不一樣時，以目前的為準。', () => {
                importData(combine(d))
            }, '匯入')
        },
        '.zip,.json,application/zip,application/json'
    );
})();