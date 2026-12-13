/* Google 試算表讀取邏輯（由 SheetReader.js 拆出，不碰畫面） */
(() => {
    // 由使用者提供的《（保健室老師）.xlsx》擷取：生平故事旁的照片優先，其次為人物卡左上角立繪。

    // 依照參考的 googleSheets.js 讀取公開 Google 試算表，並保留整份角色 JSON，而非只擷取摘要欄位。
    function spreadsheetInfo(raw) {
        try {
            const u = new URL(String(raw || '').trim());
            if (!/(^|\.)docs\.google\.com$/i.test(u.hostname))
                return null;
            const m = u.pathname.match(/\/spreadsheets\/d\/([\w-]+)/);
            return m ? {
                id: m[1],
                gid: u.searchParams.get('gid') || ''
            } : null
        } catch (e) {
            return null
        }
    }
    // 與 googleSheets.js 相同：每個請求用各自獨立的回呼名稱（gviz 的 responseHandler），可同時送出多個請求而不互相搶用。
    let jsonpSeq = 0;
    function querySheetJsonp(url) {
        return new Promise(
            (resolve, reject) => {
                const name = '__sheetCb_' + Date.now().toString(36) + '_' + (++jsonpSeq);
                let done = false,
                script = null,
                timer = null;
                const cleanup = () => {
                    if (done)
                        return false;
                    done = true;
                    clearTimeout(timer);
                    if (script && script.parentNode)
                        script.parentNode.removeChild(script);
                    try {
                        delete window[name]
                    } catch (e) {
                        window[name] = undefined
                    }
                    return true
                };
                window[name] = res => {
                    if (!cleanup())
                        return;
                    if (!res || res.status === 'error' || !res.table) {
                        reject(new Error(res?.errors?.[0]?.detailed_message || 'Google 試算表沒有回傳資料'));
                        return
                    }
                    resolve(res)
                };
                script = document.createElement('script');
                script.async = true;
                script.src = url.replace('tqx=out:json', 'tqx=out:json;responseHandler:' + name);
                script.onerror = () => {
                    if (cleanup())
                        reject(new Error('無法讀取試算表，請檢查網址與共用權限。'))
                };
                timer = setTimeout(() => {
                    if (cleanup())
                        reject(new Error('讀取逾時，請確認試算表已設為可檢視或已發布。'))
                }, 16000);
                document.head.appendChild(script)
            }
        )
    }
    // 修補公式拼出來的 JSON：字串裡直接換行／Tab，或空白格造成的 "value":, 。只在原文解析失敗時使用。
    function repairJSON(text) {
        let out = '',
        inString = false;
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (inString) {
                if (ch === '\\') {
                    out += ch + (text[++i] || '');
                    continue
                }
                if (ch === '"')
                    inString = false;
                if (ch < ' ') {
                    out += JSON.stringify(ch).slice(1, -1);
                    continue
                }
                out += ch;
                continue
            }
            if (ch === '"')
                inString = true;
            out += ch;
            if (ch === ':' && /^\s*[,}\]]/.test(text.slice(i + 1)))
                out += /"(value|max)"\s*:$/.test(out) ? '0' : 'null'
        }
        return out
    }
    function parseJsonCandidate(v) {
        if (v == null)
            return null;
        if (typeof v === 'object')
            return v;
        if (typeof v !== 'string')
            return null;
        let t = v.trim();
        const tries = [t];
        if (t.startsWith('"') && t.endsWith('"'))
            tries.push(t.slice(1, -1).replace(/""/g, '"'));
        let a = t.indexOf('{'),
        b = t.lastIndexOf('}');
        if (a >= 0 && b > a)
            tries.push(t.slice(a, b + 1));
        for (let x of tries) {
            try {
                let o = JSON.parse(x);
                if (typeof o === 'string')
                    o = JSON.parse(o);
                if (o && typeof o === 'object')
                    return o
            } catch (e) {}
        }
        // 原文都解析失敗時，才用修補後的版本再試一次（壞掉的 JSON 也能讀到完整 commands 技能列表）。
        for (let x of tries) {
            if (!x.includes('{'))
                continue;
            try {
                let o = JSON.parse(repairJSON(x));
                if (typeof o === 'string')
                    o = JSON.parse(o);
                if (o && typeof o === 'object')
                    return o
            } catch (e) {}
        }
        return null
    }
    function unwrapRaw(o) {
        return o?.kind === 'character' && o.data ? o.data : (o?.data && typeof o.data === 'object' ? o.data : o)
    }
    function deepFind(obj, keys) {
        const wanted = new Set(keys.map(k => k.toLowerCase()));
        const seen = new Set();
        function walk(v) {
            if (!v || typeof v !== 'object' || seen.has(v))
                return '';
            seen.add(v);
            for (const[k, x]of Object.entries(v)) {
                if (wanted.has(k.toLowerCase()) && x !== null && x !== undefined && String(x).trim() !== '')
                    return x
            }
            for (const x of Object.values(v)) {
                const got = walk(x);
                if (got !== '' && got !== undefined)
                    return got
            }
            return ''
        }
        return walk(obj)
    }
    function toText(v) {
        if (v === null || v === undefined)
            return '';
        if (typeof v === 'string')
            return v;
        if (typeof v === 'number' || typeof v === 'boolean')
            return String(v);
        if (Array.isArray(v))
            return v.map(toText).filter(Boolean).join('\n');
        return JSON.stringify(v, null, 2)
    }
    function candidateScore(obj) {
        if (!obj || typeof obj !== 'object')
            return -1;
        const d = unwrapRaw(obj) || {};
        let score = 0;
        if (obj.kind === 'character')
            score += 20;
        if (typeof d.name === 'string' && d.name.trim())
            score += 100;
        if (typeof d.commands === 'string' && d.commands.length > 30)
            score += 25;
        if (Array.isArray(d.status))
            score += 12;
        if (Array.isArray(d.params))
            score += 8;
        if (d.infos || d.info || d.information)
            score += 8;
        if (d.attributes || d.attribs)
            score += 8;
        if (d.skills)
            score += 8;
        score += Math.min(15, Object.keys(d).length);
        return score;
    }
    function findFullJson(response) {
        const rows = response?.table?.rows || [];
        let best = null,
        bestScore = -1;
        const consider = obj => {
            if (!obj)
                return;
            const d = unwrapRaw(obj) || {};
            const valid = obj.kind === 'character' || (typeof d.name === 'string' && d.name.trim()) || Array.isArray(d.status) || Array.isArray(d.params);
            if (!valid)
                return;
            const sc = candidateScore(obj);
            if (sc > bestScore) {
                best = obj;
                bestScore = sc
            }
        };
        for (const row of rows) {
            const cells = row?.c || [];
            for (const cell of cells) {
                if (!cell)
                    continue;
                for (const val of [cell.v, cell.f])
                    consider(parseJsonCandidate(val));
            }
            // 某些 COC 試算表把 JSON 拆成相鄰儲存格；先收集所有候選，避免先遇到空白 name 的半成品就提早返回。
            for (let start = 0; start < cells.length; start++) {
                const firstCell = cells[start];
                const fv = firstCell?.v ?? firstCell?.f;
                const t = typeof fv === 'string' ? fv.trim() : '';
                if (!t.startsWith('{') || (!t.includes('"kind"') && !t.includes('"name"')))
                    continue;
                let combined = '';
                for (let end = start; end < Math.min(cells.length, start + 32); end++) {
                    const cell = cells[end];
                    const val = cell ? (cell.v ?? cell.f) : '';
                    if (val !== undefined && val !== null)
                        combined += String(val);
                    consider(parseJsonCandidate(combined));
                }
            }
        }
        return best;
    }
    function first(...values) {
        for (const v of values) {
            if (v !== undefined && v !== null && String(v).trim() !== '')
                return v
        }
        return '';
    }
    function cellText(cell) {
        if (!cell)
            return '';
        const v = cell.f !== undefined && cell.f !== null ? cell.f : cell.v;
        return v === undefined || v === null ? '' : String(v).trim()
    }

    // 針對「人物卡」這類 COC 7 版 Google Sheet：AM 欄是機器欄位名稱、AO 欄是對應值。
    // 不依賴 Excel 公式文字，而是讀取 Google Visualization API 回傳的計算結果。
    function extractCocKeyValueFields(response) {
        const rows = response?.table?.rows || [],
        fields = {};
        const cleanKey = v => String(v ?? '').trim().replace(/^\s*\[\s*\{\s*["']?/, '').replace(/["'\s]+$/, '').toLowerCase();
        const empty = v => v === undefined || v === null || String(v).trim() === '' || String(v).trim().toLowerCase() === 'none';
        for (const row of rows) {
            const cells = row?.c || [];
            const key = cleanKey(cellText(cells[38])); // AM
            const value = cellText(cells[40]); // AO
            if (key && !empty(value))
                fields[key] = value;
        }
        return fields;
    }
    const COC_FIELD_LABELS = {
        meaningful_locations: '意義非凡之地',
        meaningful_location: '意義非凡之地',
        important_places: '意義非凡之地',
        important_places_and_reasons: '意義非凡之地',
        character_name: '角色名稱',
        player: '玩家',
        occupation: '職業',
        sex: '性別',
        age: '年齡',
        birthplace: '出生地',
        residence: '居住地',
        str: '力量',
        dex: '敏捷',
        pow: '意志',
        con: '體質',
        app: '外貌',
        edu: '教育',
        know: '知識',
        knowledge: '知識',
        siz: '體型',
        int: '智力',
        idea: '靈感',
        inspiration: '靈感',
        luck: '幸運',
        hp: 'HP',
        mp: 'MP',
        san: 'SAN',
        armor: '護甲',
        psychology: '心理學',
        credit_rating: '信譽',
        persuade: '說服',
        fast_talk: '話術',
        intimidate: '恐嚇',
        charm: '取悅',
        navigate: '導航',
        jump: '跳躍',
        climb: '攀爬',
        swim: '游泳',
        drive_auto: '駕駛（汽車）',
        ride: '騎術',
        stealth: '潛行',
        track: '追蹤',
        disguise: '喬裝',
        locksmith: '鎖匠',
        sleight_of_hand: '妙手',
        language_own: '母語',
        accounting: '會計',
        law: '法律',
        occult: '神秘學',
        history: '歷史',
        natural_world: '自然學',
        anthropology: '人類學',
        archaeology: '考古學',
        compute_use: '電腦使用',
        acting: '表演',
        mech_repair: '機械維修',
        elec_repair: '電器維修',
        op_hv_machine: '操作重機',
        spot_hidden: '偵查',
        listen: '聆聽',
        library_use: '圖書館使用',
        appraise: '估價',
        cthulhu_mythos: '克蘇魯神話',
        first_aid: '急救',
        medicine: '醫學',
        pharmacy: '藥學',
        psychoanalysis: '精神分析',
        dodge: '閃避',
        fighting_brawl: '鬥毆',
        throw: '投擲',
        firearms_handgun: '射擊（手槍）',
        firearms_rifle: '射擊（步槍／霰彈槍）',
        submachine_gun: '射擊（衝鋒槍）',
        machine_gun: '射擊（機關槍）'
    };
    // 只從試算表回傳的儲存格內容尋找圖片網址／IMAGE("網址")公式，優先掃描生平故事欄位附近。
    // Google Sheets 的「浮動插入圖片」不屬於儲存格資料，GViz 不會回傳；這種情況需由使用者上傳或貼圖片直連網址。
    // 依使用者需求，不再嘗試從試算表擷取圖片；圖片只由編輯頁手動上傳。
    function extractSheetImageUrls(_response) {
        return [];
    }
    function canonicalCocAttributeLabel(value) {
        const raw = String(value ?? '').trim();
        const key = raw.toLowerCase().replace(/[\s　_－-]/g, '');
        const aliases = {
            str: '力量',
            strength: '力量',
            力量: '力量',
            dex: '敏捷',
            dexterity: '敏捷',
            敏捷: '敏捷',
            pow: '意志',
            power: '意志',
            willpower: '意志',
            意志: '意志',
            con: '體質',
            constitution: '體質',
            體質: '體質',
            app: '外貌',
            appearance: '外貌',
            外貌: '外貌',
            edu: '教育',
            education: '教育',
            教育: '教育',
            siz: '體型',
            size: '體型',
            體型: '體型',
            int: '智力',
            intelligence: '智力',
            智力: '智力',
            luck: '幸運',
            幸運: '幸運',
            idea: '靈感',
            idearoll: '靈感',
            'idea-roll': '靈感',
            inspiration: '靈感',
            靈感: '靈感',
            know: '知識',
            knowledge: '知識',
            knowroll: '知識',
            'knowledge-roll': '知識',
            知識: '知識',
            hp: 'HP',
            mp: 'MP',
            san: 'SAN',
            mov: 'MOV',
            db: 'DB',
            build: 'Build',
        };
        return aliases[key] || raw;
    }
    function orderCocAttributes(source) {
        const attrs = {};
        for (const[key, value]of Object.entries(source || {})) {
            const label = canonicalCocAttributeLabel(key);
            attrs[label] = value;
        }
        // CoC 的靈感檢定使用智力最終值；知識檢定使用教育最終值。
        if ((attrs['知識'] === undefined || attrs['知識'] === '') && attrs['教育'] !== undefined && attrs['教育'] !== '')
            attrs['知識'] = attrs['教育'];
        if ((attrs['靈感'] === undefined || attrs['靈感'] === '') && attrs['智力'] !== undefined && attrs['智力'] !== '')
            attrs['靈感'] = attrs['智力'];
        const ordered = {};
        const preferred = [
            '力量',
            '敏捷',
            '意志',
            '體質',
            '外貌',
            '教育',
            '知識',
            '體型',
            '智力',
            '靈感',
            '幸運',
            'HP',
            'MP',
            'SAN',
            'MOV',
            'DB',
            'Build'
        ];
        for (const key of preferred)
            if (Object.prototype.hasOwnProperty.call(attrs, key))
                ordered[key] = attrs[key];
        for (const[key, value]of Object.entries(attrs))
            if (!Object.prototype.hasOwnProperty.call(ordered, key))
                ordered[key] = value;
        return ordered;
    }
    function hasExplicitSkillCommandSections(raw) {
        const d = unwrapRaw(raw) || {};
        const commands = typeof d.commands === 'string' ? d.commands : '';
        return /\[(?:技能列表|技能清單|戰鬥列表|戰鬥技能列表)\]/i.test(commands);
    }
    function extractFinalCocAttributeCommands(raw) {
        const d = unwrapRaw(raw) || {};
        const commands = typeof d.commands === 'string' ? d.commands : '';
        const result = {};
        let section = '';
        const attrNames = new Set(
            [
                '力量',
                '敏捷',
                '意志',
                '體質',
                '外貌',
                '教育',
                '知識',
                '體型',
                '智力',
                '靈感',
                '幸運',
                'HP',
                'MP',
                'SAN',
                'MOV',
                'DB',
                'Build'
            ]
        );
        for (const line of commands.split(/\r?\n/)) {
            const h = line.match(/^\s*\[([^\]]+)\]/);
            if (h) {
                section = h[1];
                continue
            }
            const m = line.match(/^\s*CC\s*<=\s*(\d+)\s+(.+?)\s*$/i);
            if (!m)
                continue;
            const label = m[2].trim().replace(/[：:]$/, '').trim();
            const canonical = canonicalCocAttributeLabel(label);
            if (attrNames.has(canonical) || /屬性/.test(section))
                result[canonical] = Number(m[1]);
        }
        return result;
    }

    // 依角色卡規則：STR／CON／DEX／APP／INT／EDU／Luck 上限 99（SIZ、POW 不設上限）。
    const CAP99_LABELS = ['力量', '體質', '敏捷', '外貌', '智力', '教育', '幸運'];
    function capAttributes(attrs) {
        for (const k of CAP99_LABELS) {
            const n = Number(attrs?.[k]);
            if (Number.isFinite(n) && n > 99)
                attrs[k] = 99
        }
        return attrs;
    }
    // 隨身物品：換行或原本的分隔符號一律改成「、」（括號內的符號不拆）。
    function joinItems(v) {
        const t = toText(v);
        if (!t)
            return '';
        const parts = [];
        let cur = '',
        depth = 0;
        for (const ch of t) {
            if ('（('.includes(ch))
                depth++;
            else
                if ('）)'.includes(ch))
                    depth = Math.max(0, depth - 1);
            if (ch === '\n' || ch === '\r' || (depth === 0 && '、，,；;｜\t'.includes(ch))) {
                parts.push(cur);
                cur = ''
            } else
                if (depth === 0 && /[ \u3000]/.test(ch) && /[\u3400-\u9fff）)】」]\s*$/.test(cur)) {
                    parts.push(cur);
                    cur = ''
                } // 中文後面的空格也當分隔，英文名稱裡的空格保留
                else
                    cur += ch;
        }
        parts.push(cur);
        return parts.map(x => x.replace(/^\s*(?:[-•・·*]|\d+[.、)）])\s*/, '').trim()).filter(Boolean).join('、');
    }
    // 隨身物品是好幾個小格被公式直接接起來時：拿表格裡的各個小格回頭比對，在格子交界處補「、」。
    function splitGlued(text, response) {
        if (!text || /[、，,；;\n]/.test(text))
            return text;
        const all = new Set(
            (response?.table?.rows || []).flatMap(r => (r?.c || []).map(c => cellText(c))).filter(v => v.length > 1 && v !== text && text.includes(v))
        );
        // 排除「本身就是其他幾格接起來」的合併格
        const joined = v => {
            const ok = [true];
            for (let i = 1; i <= v.length; i++)
                for (let j = 0; j < i; j++) {
                    const w = v.slice(j, i);
                    if (ok[j] && w !== v && all.has(w)) {
                        ok[i] = true;
                        break
                    }
                }
            return !!ok[v.length]
        };
        const words = [...all].filter(v => !joined(v));
        // best[i]：前 i 個字的最佳切法，先求對不到格子的字最少，再求段數最少
        const best = [{
            miss: 0,
            n: 0,
            parts:[]
        }];
        for (let i = 1; i <= text.length; i++) {
            const p = best[i - 1],
            last = p.parts[p.parts.length - 1],
            gap = last && last.gap;
            let b = {
                miss: p.miss + 1,
                n: p.n + (gap ? 0 : 1),
                parts: gap ? [...p.parts.slice(0, -1), {
                    t: last.t + text[i - 1],
                    gap: true
                }] : [...p.parts, {
                    t: text[i - 1],
                    gap: true
                }]
            };
            for (const w of words) {
                if (!text.slice(0, i).endsWith(w))
                    continue;
                const q = best[i - w.length],
                c = {
                    miss: q.miss,
                    n: q.n + 1,
                    parts:[...q.parts, {
                        t: w
                    }]
                };
                if (c.miss < b.miss || (c.miss === b.miss && c.n < b.n))
                    b = c
            }
            best[i] = b
        }
        const r = best[text.length];
        return r.parts.length > 1 && r.miss <= text.length * 0.3 ? r.parts.map(x => x.t).join('、') : text;
    }
    // 隨身物品：直接逐格讀「隨身物品」標題到下一個區塊標題之間的所有小格，往下新增幾列都讀得到。
    async function readItemCells(info) {
        const texts = r => (r?.c || []).map(c => cellText(c));
        const query = async range => {
            for (const u of buildRangeUrls(info, range)) {
                try {
                    const r = await querySheetJsonp(u);
                    if (r?.table?.rows?.length)
                        return r.table.rows
                } catch (e) {}
            }
            return []
        };
        const locate = rows => {
            const h = rows.findIndex(r => texts(r).some(t => t.replace(/\s/g, '') === '隨身物品'));
            if (h < 0)
                return null;
            const e = rows.findIndex((r, i) => i > h && texts(r).some(t => /超自然事物|同伴及(?:關係|关系)人|^劇本名稱$/.test(t)));
            return e < 0 ? null : {
                h,
                e
            }
        };
        let rows = await query('A113:Z300'),
        at = locate(rows);
        if (!at) {
            rows = await query('A80:Z300');
            at = locate(rows)
        } // 版面有移動時，放寬範圍再找一次
        else
            if (at.h === 0 && at.e > 1) {
                // 只查物品那幾列：避免同一欄下方的日期讓 Google 把文字格當成空白
                const only = await query('A114:Z' + (113 + at.e - 1));
                if (only.length) {
                    rows = only;
                    at = {
                        h: -1,
                        e: only.length
                    }
                }
            }
        return at ? rows.slice(at.h + 1, at.e).flatMap(texts).map(t => t.trim()).filter(t => t && !/^(?:none|無)$/i.test(t)) : [];
    }
    function buildRangeUrls(info, range) {
        const base = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(info.id) + '/gviz/tq?tqx=out:json';
        const common = '&range=' + encodeURIComponent(range) + '&headers=0&_cr=' + Date.now();
        const urls = [];
        if (info.gid)
            urls.push(base + '&gid=' + encodeURIComponent(info.gid) + common);
        urls.push(base + '&sheet=' + encodeURIComponent('人物卡') + common);
        urls.push(base + common);
        return [...new Set(urls)];
    }
    function numericSheetCell(cell) {
        if (!cell)
            return null;
        const raw = cell.v !== undefined && cell.v !== null ? cell.v : (cell.f !== undefined ? cell.f : '');
        const text = String(raw ?? '').trim().replace(/[,，]/g, '');
        if (!text || !/^[-+]?\d+(?:\.\d+)?$/.test(text))
            return null;
        const n = Number(text);
        return Number.isFinite(n) ? Math.floor(n) : null;
    }
    // 人物卡數值：完全照 googleSheets.js 的 readBaseAttributes。
    // 查詢整個分頁（不指定範圍）時，Google 會把第 5 列當成表頭，所以 rows[0] 對應試算表第 6 列；欄 S=18、Q=16、Y=24、Z=25（從 0 起算）。
    //   力量 S6、敏捷 S7、意志 S8、體質 S9、外貌 S10、體型 S12、幸運 Q14
    //   靈感 Y9（同時就是「智力」）、知識 Y10（同時就是「教育」）；Y 欄讀不到時退而讀 Z 欄。
    const FIXED_ATTRIBUTE_LABELS = ['力量', '敏捷', '意志', '體質', '外貌', '教育', '體型', '智力', '靈感', '知識', '幸運'];
    function readBaseAttributes(response) {
        const rows = Array.isArray(response?.table?.rows) ? response.table.rows : [];
        const valueAt = (rowIndex, colIndex) => numericSheetCell(rows[rowIndex]?.c?.[colIndex]);
        const values = {};
        const fixed = {
            力量:[0, 18],
            敏捷:[1, 18],
            意志:[2, 18],
            體質:[3, 18],
            外貌:[4, 18],
            教育:[5, 18],
            體型:[6, 18],
            智力:[7, 18],
            幸運:[8, 16]
        };
        for (const[label, [row, col]]of Object.entries(fixed)) {
            const n = valueAt(row, col);
            if (n !== null)
                values[label] = n
        }
        let inspiration = valueAt(3, 24);
        if (inspiration === null)
            inspiration = valueAt(3, 25); // Y9 靈感
        if (inspiration !== null) {
            values['靈感'] = inspiration;
            values['智力'] = inspiration
        } // 智力 = 靈感
        let knowledge = valueAt(4, 24);
        if (knowledge === null)
            knowledge = valueAt(4, 25); // Y10 知識
        if (knowledge !== null) {
            values['知識'] = knowledge;
            values['教育'] = knowledge
        } // 教育 = 知識
        return values;
    }
    async function readFixedFinalAttributes(info) {
        const base = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(info.id) + '/gviz/tq?tqx=out:json',
        bust = '&_gs_sync=' + Date.now();
        const urls = [];
        if (info.gid)
            urls.push(base + '&gid=' + encodeURIComponent(info.gid) + bust);
        urls.push(base + '&sheet=' + encodeURIComponent('人物卡') + bust);
        const core = ['力量', '敏捷', '意志', '體質', '外貌', '體型'];
        const pending = urls.map(u => {
            const r = querySheetJsonp(u);
            r.catch(() => {});
            return r
        });
        let fallback = null,
        lastError = null;
        for (const request of pending) {
            try {
                const response = await request,
                values = readBaseAttributes(response);
                if (!core.every(k => values[k] !== undefined))
                    continue;
                if (findFullJson(response))
                    return values; // 找到角色 JSON 的那個分頁才是正確的人物卡
                if (!fallback)
                    fallback = values;
            } catch (error) {
                lastError = error
            }
        }
        if (fallback)
            return fallback;
        throw lastError || new Error('讀不到人物卡的數值儲存格，請稍後再按一次重新比對。');
    }
    async function readScenarioAndRelations(info) {
        let response = null,
        lastError = null;
        for (const url of buildRangeUrls(info, 'A119:X1000')) {
            try {
                response = await querySheetJsonp(url);
                if (response?.table?.rows?.length)
                    break;
            } catch (error) {
                lastError = error;
            }
        }
        if (!response?.table?.rows?.length) {
            if (lastError)
                console.warn('[SheetReader] 劇本區域讀取失敗：', lastError.message);
            return {
                scenarioHistory:[],
                relatedPeople:[]
            };
        }
        const rows = response.table.rows;
        const val = (row, colLetter) => {
            const cell = row?.c?.[colLetter.charCodeAt(0) - 65];
            if (!cell)
                return '';
            const raw = cell.v !== undefined && cell.v !== null ? cell.v : cell.f;
            return String(raw ?? '').trim();
        };
        const rowTexts = row => (row?.c || []).map(
            cell => {
                if (!cell)
                    return '';
                const raw = cell.v !== undefined && cell.v !== null ? cell.v : cell.f;
                return String(raw ?? '').trim()
            }
        );
        const isBlank = v => !String(v ?? '').trim() || /^(?:none|null|undefined|未命名劇本|玩家名稱|未設定|無)$/i.test(String(v).trim());
        const isExample = v => /^例\s*[:：]/.test(String(v || '').trim());
        // Google 會略過範圍最上面的空白列、再把第一個有內容的列當成表頭，所以「列號 − 120」會漂移。
        // 改用內容當界線：範例列（例：…）之後、「調查員同伴及關係人」標題之前，才是劇本紀錄（不限筆數，往下新增多少行都會讀）；
        // 關係人那一段（標題、名稱／玩家欄位列、關係人）完全不讀。
        let end = rows.findIndex(row => rowTexts(row).some(t => /同伴及(?:關係|关系)人/.test(t)));
        if (end < 0)
            end = rows.length;
        let start = 0;
        for (let i = 0; i < end; i++) {
            if (isExample(val(rows[i], 'C')) || isExample(val(rows[i], 'A'))) {
                start = i + 1;
                break
            }
        }
        const scenarioHistory = [];
        for (const row of rows.slice(start, end)) {
            const entry = {
                date: val(row, 'A'),
                name: val(row, 'C'),
                kp: val(row, 'H'),
                reward: val(row, 'K'),
                description: val(row, 'N')
            };
            if (isBlank(entry.name) || isExample(entry.name))
                continue;
            if (/^(?:名稱|名称|玩家|PL|日期|劇本|劇本名稱)$/i.test(entry.name) || /^(?:名稱|名称|日期)$/.test(entry.date))
                continue; // 欄位標題不是劇本
            if (![entry.date, entry.kp, entry.reward, entry.description].some(v => !isBlank(v)))
                continue;
            scenarioHistory.push(entry);
        }
        return {
            scenarioHistory,
            relatedPeople:[]
        };
    }

    function mapCocSheetCharacter(url, response) {
        const f = extractCocKeyValueFields(response);
        if (!f.character_name && !f.player && !f.occupation && !f.str)
            return null;
        const attrs = {};
        for (const[key, label]of Object.entries(COC_FIELD_LABELS)) {
            if ([
                'str',
                'dex',
                'pow',
                'con',
                'app',
                'edu',
                'know',
                'knowledge',
                'siz',
                'int',
                'idea',
                'inspiration',
                'luck',
                'hp',
                'mp',
                'san',
                'armor'
            ].includes(key) && !emptyCoc(f[key]))
                attrs[label] = f[key];
        }
        const skills = {};
        for (const[key, label]of Object.entries(COC_FIELD_LABELS)) {
            const isAttr = [
                'str',
                'dex',
                'pow',
                'con',
                'app',
                'edu',
                'know',
                'knowledge',
                'siz',
                'int',
                'idea',
                'inspiration',
                'luck',
                'hp',
                'mp',
                'san',
                'armor',
                'character_name',
                'player',
                'occupation',
                'sex',
                'age',
                'birthplace',
                'residence',
                'personal_description',
                'ideaology_beliefs',
                'significant_people',
                'meaningful_locations',
                'meaningful_location',
                'important_places',
                'importantplaces',
                'important_places_and_reasons',
                'treasured_posessions',
                'traits',
                'phobias_manias',
                'injuries_scars',
                'other_back_story',
                'investigators_notes',
                'gear_and_posessions',
                'spending_level',
                'cash',
                'assets',
                'san_start'
            ].includes(key);
            if (!isAttr && !emptyCoc(f[key]))
                skills[label] = f[key];
        }
        // 把角色卡上的自訂技能、額外語言、武器及其他技能也保留下來。
        for (const[key, value]of Object.entries(f)) {
            if (emptyCoc(value))
                continue;
            let m = key.match(/^(?:otherskill|drive_other|language_other)(\d+)_name$/);
            if (m) {
                const prefix = key.startsWith('otherskill') ? 'otherskill' : key.startsWith('drive_other') ? 'drive_other' : 'language_other';
                const valKey = prefix + m[1];
                if (!emptyCoc(f[valKey]))
                    skills[String(value)] = f[valKey];
            }
        }
        const name = f.character_name || '未命名角色';
        const desc = f.personal_description || '';
        const backstory = f.other_back_story || '';
        const notes = [
            f.investigators_notes ? `調查員備註：${f.investigators_notes}` : '',
            f.charchest_traits ? `角色特徵：${f.charchest_traits}` : '',
            f.charchest_exp ? `經驗包：${f.charchest_exp}` : '', f.tomes_spells_artifacts ? `典籍／法術／神器：${f.tomes_spells_artifacts}` : '',
        ].filter(Boolean).join('\n');
        return {
            id: 'CHR-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            name,
            alias: '',
            work: '',
            type: 'COC 7版／Google 試算表匯入',
            system: 'COC 克蘇魯神話 7版',
            occupation: f.occupation || '',
            age: f.age || '',
            gender: f.sex || '',
            player: f.player || '',
            nationality: f.nationality || '',
            birthplace: f.birthplace || '',
            residence: f.residence || '',
            portraitUrl: '',
            originalImageUrl: '',
            images:[],
            description: desc,
            backstory: backstory,
            personality: f.traits || '',
            beliefs: f.ideaology_beliefs || '',
            injuries: f.injuries_scars || '',
            importantPeople: first(f.significant_people, f.important_people, f.significantPeople, ''),
            importantPlaces: first(
                f.meaningful_locations,
                f.meaningful_location,
                f.important_places,
                f.importantPlaces,
                f.important_places_and_reasons,
                f.meaningful_locations_description,
                ''
            ),
            possessions: f.treasured_posessions || '',
            items: f.gear_and_posessions || '',
            weapons: f.weapon1_name && f.weapon1_name !== 'None' ? [{
                name: f.weapon1_name,
                damage: f.weapon1_damage || '',
                range: f.weapon1_range || ''
            }] : [],
            phobias: f.phobias_manias || '',
            notes,
            tags:[],
            favorite: false,
            status: 'active',
            attributes: orderCocAttributes(attrs),
            skills,
            rawCharacter: null,

            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    }
    function emptyCoc(v) {
        return v === undefined || v === null || String(v).trim() === '' || String(v).trim().toLowerCase() === 'none';
    }

    function normalizeLabel(value) {
        return String(value || '').replace(/[：:]$/, '').replace(/[\s　]/g, '').toLowerCase()
    }
    function extractVisibleFields(response) {
        const rows = response?.table?.rows || [];
        const aliases = {
            '角色':['角色', '角色名稱', '角色名', '姓名', '名稱', 'character name', 'name'],
            '玩家':['玩家', '玩家名稱', '玩家名', 'player', 'player name'],
            '性別':['性別', 'gender', 'sex'],
            '年齡':['年齡', '年龄', '年齢', 'age'],
            '職位':['職位', '職業', '職業／身份', '身份', 'occupation', 'job'],
            '出生地':['出生地', '出身', 'birthplace'],
            '國籍':['國籍', '国籍', 'nationality'],
            '居住地':['居住地', '所在地', 'residence'],
            '隨身物品':['隨身物品', '裝備與持有物', 'gear_and_posessions', 'inventory', 'items'],
            '學歷':['學歷', '学历', '教育', 'education'],
            '簡介':['簡介', '介紹', '角色簡介', '形象描述', 'description', 'introduction'],
            '傷勢':['傷勢及傷痕', '傷勢', '傷痕', 'injuries_scars', 'injuries', 'scars'],
            '思想信念':['思想/信念', '思想／信念', '思想', '信念', 'beliefs'],
            '重要之人':['重要之人及理由', '重要之人', '重要人物', 'significant_people'],
            '意義非凡之地':[
                '意義非凡之地',
                '異於常人的力量',
                '重要地點',
                'meaningful_locations',
                'meaningful_location',
                'important_places',
                'important_places_and_reasons'
            ],
            '性格特徵':['性格特徵', '性格', '個性', 'traits', 'personality'],
            '恐懼症':['恐懼症及狂躁症', '恐懼症', '狂躁症', 'phobias_manias'],
            '寶貴之物':['寶貴之物', '珍愛物品', 'treasured_posessions', 'treasuredPossessions'],
            '背景':['背景', '背景資料', '背景故事', '人物背景', '角色背景', '人物設定', '角色設定', '生平', 'backstory', 'background'],
            '職業備忘':['職業備忘', '職業補充', '職業描述'],
            '力量':['力量', 'str', 'strength'],
            '敏捷':['敏捷', 'dex', 'dexterity'],
            '意志':['意志', 'pow', 'power'],
            '體質':['體質', 'con', 'constitution'],
            '外貌':['外貌', 'app', 'appearance'],
            '教育':['教育', 'edu'],
            '體型':['體型', 'siz', 'size'],
            '智力':['智力', 'int', 'intelligence'],
            '靈感':['靈感', 'idea', 'inspiration'],
            '知識':['知識', 'know', 'knowledge'],
            '幸運':['幸運', 'luck'],
            'HP':['hp', '生命值'],
            'MP':['mp', '魔力'],
            'SAN':['san', '理智值']
        };
        const known = new Map();
        Object.entries(aliases).forEach(([canonical,
        names]) => names.forEach(n => known.set(normalizeLabel(n),
        canonical)));
        const out = {};
        for (const row of rows) {
            const cells = row?.c || [];
            const vals = cells.map(cellText);
            for (let i = 0; i < vals.length; i++) {
                const key = known.get(normalizeLabel(vals[i]));
                if (!key)
                    continue;
                    // 依照「左邊是標籤、右邊是資料」的常見角色卡排版，往右搜尋最近的非空值。
                for (let j = i + 1;
                j < Math.min(vals.length, i + 9);
                j++) {
                    if (!vals[j])
                        continue;
                    if (known.has(normalizeLabel(vals[j])))
                        break;
                    if (!out[key])
                        out[key] = vals[j];
                    break;
                }
            }
        }
        return out;
    }
    function mapVisibleFallback(url, response) {
        const v = extractVisibleFields(response);
        const attrNames = ['力量', '敏捷', '意志', '體質', '外貌', '教育', '知識', '體型', '智力', '靈感', '幸運', 'HP', 'MP', 'SAN'];
        const attributes = {};
        attrNames.forEach(k => {
            if (v[k] !== undefined && v[k] !== '')
                attributes[k] = v[k]
        });
        const name = first(v['角色'], v['姓名'], v['角色名稱'], '未命名角色');
        const occupation = first(v['職位'], v['職業'], '');
        const description = first(v['簡介'], '');
        const backstory = first(v['背景'], '');
        return {
            id: 'CHR-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            name: String(name),
            alias: '',
            work: '',
            type: '自訂角色／試算表匯入',
            system: '',
            occupation: String(occupation),
            age: String(v['年齡'] || ''),
            gender: String(v['性別'] || ''),
            player: String(v['玩家'] || ''),
            nationality: String(v['國籍'] || ''),
            birthplace: String(v['出生地'] || ''),
            residence: String(v['居住地'] || ''),
            portraitUrl: '',
            originalImageUrl: '',
            images:[],
            description: String(description),
            backstory: String(backstory),
            personality: String(v['性格特徵'] || ''),
            beliefs: String(v['思想信念'] || ''),
            importantPeople: String(v['重要之人'] || ''),
            importantPlaces: String(v['意義非凡之地'] || ''),
            injuries: String(v['傷勢'] || ''),
            possessions: String(v['寶貴之物'] || ''),
            items: String(v['隨身物品'] || ''),
            phobias: String(v['恐懼症'] || ''),
            notes: '',
            tags:[],
            favorite: false,
            status: 'active',
            attributes: orderCocAttributes(attributes),
            skills: {},
            rawCharacter: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
    }
    function mapCompleteCharacter(raw, url, response) {
        const d = unwrapRaw(raw) || {};
        const info = d.infos || d.info || d.information || {};
        const attrs = d.attribs || d.attributes || d.characteristics || {};
        const statusArr = Array.isArray(d.status) ? d.status : [];
        const paramArr = Array.isArray(d.params) ? d.params : [];
        const visible = extractVisibleFields(response);
        const attrFlat = {};
        for (const[k, v]of Object.entries(attrs)) {
            const label = canonicalCocAttributeLabel(v && typeof v === 'object' ? (v.label || v.name || v.short || k) : k);
            attrFlat[label] = v && typeof v === 'object' ? (v.value ?? v.current ?? v.score ?? v.total ?? v) : v;
        }
        for (const x of [...statusArr, ...paramArr])
            if (x && typeof x === 'object') {
                const rawLabel = x.label || x.name || x.title;
                if (!rawLabel)
                    continue;
                const label = canonicalCocAttributeLabel(rawLabel);
                attrFlat[label] = x.value ?? x.current ?? x.max ?? x.score ?? '';
            }
        const rawSkills = {};
        if (Array.isArray(d.skills))
            for (const x of d.skills)
                if (x && (x.name || x.label || x.title))
                    rawSkills[String(x.name || x.label || x.title).replace(/[：:]$/, '').trim()] = x.value ?? x.score ?? x.total ?? x.base ?? x;
        if (d.skills && typeof d.skills === 'object' && !Array.isArray(d.skills))
            for (const[k, v]of Object.entries(d.skills))
                rawSkills[String(v && typeof v === 'object' ? (v.label || v.name || k) : k).replace(/[：:]$/, '').trim()] = v && typeof v === 'object' ? (v.value ?? v.total ?? v.base ?? v.score ?? JSON.stringify(v)) : v;
        const commands = typeof d.commands === 'string' ? d.commands : '';
        const explicitSkillSection = /\[(?:技能列表|技能清單|戰鬥列表|戰鬥技能列表)\]/i.test(commands);
        const commandSkills = {};
        let section = '';
        const attrNames = new Set(
            [
                '力量',
                '敏捷',
                '意志',
                '體質',
                '外貌',
                '教育',
                '知識',
                '體型',
                '智力',
                '靈感',
                '幸運',
                'HP',
                'MP',
                'SAN',
                'MOV',
                'DB',
                'Build'
            ]
        );
        for (const line of commands.split(/\r?\n/)) {
            const h = line.match(/^\s*\[([^\]]+)\]/);
            if (h) {
                section = h[1];
                continue
            }
            const m = line.match(/^\s*CC\s*<=\s*(\d+)\s+(.+?)\s*$/i);
            if (!m)
                continue;
            const label = m[2].trim().replace(/[：:]$/, '').trim();
            const value = Number(m[1]);
            const canonical = canonicalCocAttributeLabel(label);
            if (attrNames.has(canonical) || /屬性/.test(section)) {
                // CC<= 命令中的數字是可直接用於檢定的最終值，優先於原始 attribs 數值。
                attrFlat[canonical] = value;
            } else
                if (!/^(?:SAN|幸運)$/i.test(label)) {
                    commandSkills[label] = value;
                }
        }
        const skills = explicitSkillSection ? commandSkills : {
            ...rawSkills,
            ...commandSkills
        };
        const name = first(
            d.name,
            info.name,
            deepFind(d, ['characterName',
            'character_name',
            '角色名稱',
            '姓名',
            'name']),
            visible['角色'],
            visible['角色名稱'],
            visible['姓名'],
            '未命名角色'
        );
        const jobs = [
            visible['職位'],
            visible['職業'],
            info.occupation,
            info.job,
            d.occupation,
            d.job,
            deepFind(d, ['occupation',
            'job',
            '職業',
            '職業／身份',
            '職位'])
        ].filter(Boolean).map(String);
        const occupation = [...new Set(jobs)].join('／');
        const age = first(info.age, info.年齡, deepFind(d, ['age',
        '年齡',
        '年齢']), visible['年齡']);
        const gender = first(info.sex, info.gender, info.性別, deepFind(d, ['gender',
        'sex',
        '性別']), visible['性別']);
        const player = first(info.playername, info.player, deepFind(d, ['player',
        'playername',
        '玩家',
        '玩家名稱']), visible['玩家']);
        const birthplace = first(info.birthplace, deepFind(d, ['birthplace',
        '出生地',
        '出身']), visible['出生地']);
        const residence = first(info.residence, deepFind(d, ['residence',
        '居住地',
        '所在地']), visible['居住地']);
        const nationality = first(info.nationality, deepFind(d, ['nationality',
        '國籍']), visible['國籍']);
        const bio = first(deepFind(d, ['description',
        'memo',
        'introduction',
        '簡介',
        '形象描述',
        '外貌']), visible['簡介']);
        const backstory = first(deepFind(d, ['backstory',
        'background',
        '生平',
        '背景資料',
        '背景故事',
        '背景']), visible['背景']);
        const injuries = first(deepFind(d, ['injuries',
        'injuries_scars',
        'scars',
        '傷勢及傷痕',
        '傷勢',
        '傷痕']));
        const beliefs = first(deepFind(d, ['beliefs',
        'belief',
        '思想',
        '信念']));
        const importantPeople = first(deepFind(d, ['importantPeople',
        'significantPeople',
        '重要之人',
        '重要人物']));
        const importantPlaces = first(
            deepFind(
                d,
                [
                    'importantPlaces',
                    'meaningfulLocations',
                    'meaningfulLocation',
                    'meaningful_locations',
                    'meaningful_location',
                    'important_places',
                    'important_places_and_reasons',
                    '異於常人的力量',
                    '意義非凡之地',
                    '重要地點'
                ]
            )
        );
        const possessions = first(deepFind(d, ['treasuredPossessions',
        'treasured_posessions',
        '珍愛物品',
        '寶貴之物']));
        const items = first(
            deepFind(d, ['gear_and_posessions',
            'gearAndPossessions',
            'inventory',
            'carriedItems',
            '隨身物品',
            '裝備與持有物'])
        );
        const phobias = first(deepFind(d, ['phobias',
        'manias',
        '恐懼',
        '恐懼症',
        '癖好']));
        const personality = first(deepFind(d, ['personality',
        'traits',
        '特質',
        '個性']));
        return {
            id: 'CHR-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            name: String(name),
            alias: '',
            work: '',
            type: 'COC／CCFOLIA 角色卡',
            system: first(d.system, d.ruleset, deepFind(d,
            ['system', 'ruleset', '系統']), 'COC 克蘇魯神話 7版'),
            occupation: toText(occupation),
            age: toText(age),
            gender: toText(gender),
            player: toText(player),
            nationality: toText(nationality),
            birthplace: toText(birthplace),
            residence: toText(residence),
            portraitUrl: '',
            originalImageUrl: '',
            images:[],
            description: toText(bio),
            backstory: toText(backstory),
            personality: toText(personality),
            beliefs: toText(beliefs),
            injuries: toText(injuries),
            importantPeople: toText(importantPeople),
            importantPlaces: toText(importantPlaces),
            possessions: toText(possessions),
            items: toText(items),
            phobias: toText(phobias),
            notes: '',
            tags:[],
            favorite: false,
            status: 'active',
            attributes: orderCocAttributes(attrFlat),
            skills,
            rawCharacter: raw,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        }
    }
    // 超連結：gviz 只回傳顯示文字，網址要靠 Google Sheets API v4 讀。金鑰來自 keys.js（window.APP_KEYS.google）。
    async function readHyperlinks(info) {
        const key = (window.APP_KEYS && window.APP_KEYS.google) || '';
        if (!key)
            return [];
        const fields = 'sheets(properties(sheetId,title),data(rowData(values(formattedValue,hyperlink,textFormatRuns(startIndex,format(link))))))';
        const res = await fetch(
            'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(info.id) + '?includeGridData=true&fields=' + encodeURIComponent(fields) + '&key=' + encodeURIComponent(key)
        );
        if (!res.ok) {
            console.warn('[SheetReader] Sheets API 回應 ' + res.status, await res.text().catch(() => ''));
            return []
        }
        const sheets = (await res.json()).sheets || [];
        const sh = sheets.find(s => String(s.properties.sheetId) === String(info.gid)) || sheets.find(s => s.properties.title === '人物卡') || sheets[0];
        const out = [];
        for (const row of sh?.data?.[0]?.rowData || [])
            for (const c of row.values || []) {
                const text = c.formattedValue || '',
                runs = c.textFormatRuns || [];
                const linked = runs.map((r,
                i) => ({
                    r,
                    end: i + 1 < runs.length ? runs[i + 1].startIndex : text.length
                })).filter(x => x.r.format?.link?.uri);
                if (linked.length)
                    for (const x of linked)
                        out.push({
                            url: x.r.format.link.uri,
                            name: text.slice(x.r.startIndex || 0, x.end).trim()
                        });
                else
                    if (c.hyperlink)
                        out.push({
                            url: c.hyperlink,
                            name: text.trim()
                        });
            }
        return out;
    }
    // Google 會依「整欄多數的類型」判斷格子，少數類型（例如數字欄裡的文字片段）會被丟掉，
    // 造成 JSON 缺字、commands 的 [技能列表] 不見。只讀 JSON 那一列（一欄只有一格）就不會被丟。
    // 做法同 googleSheets.js 的 completeCharacter。
    async function rereadJsonRow(info) {
        const cellStr = cell => String(cell ? (cell.v ?? cell.f ?? '') : '').trim();
        for (const whole of buildRangeUrls(info, 'A1:ZZ400')) {
            let rows;
            try {
                rows = (await querySheetJsonp(whole)).table.rows || []
            } catch (e) {
                continue
            }
            let idx = rows.findIndex(r => (r?.c || []).some(c => /^\{[\s\S]*"kind"/.test(cellStr(c))));
            if (idx < 0)
                idx = rows.findIndex(r => (r?.c || []).some(c => /"(?:commands|initiative)"\s*:/.test(cellStr(c))));
            if (idx < 0)
                continue;
            for (const one of buildRangeUrls(info, 'A' + (idx + 1) + ':ZZ' + (idx + 1))) {
                try {
                    const found = findFullJson(await querySheetJsonp(one));
                    if (found)
                        return found
                } catch (e) {}
            }
            return null
        }
        return null
    }
    async function read(url) {
        const info = spreadsheetInfo(url);
        if (!info)
            throw new Error('請貼上 Google 試算表網址');
        const base = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(info.id) + '/gviz/tq?tqx=out:json';
        const urls = [];
        if (info.gid)
            urls.push(base + '&gid=' + encodeURIComponent(info.gid) + '&_cg=' + Date.now());
        urls.push(base + '&sheet=' + encodeURIComponent('人物卡') + '&_cg=' + Date.now());
        urls.push(base + '&_cg=' + Date.now());
        let raw = null,
        lastErr = null,
        usedResponse = null;
        // 只有找得到角色名稱的分頁才算人物卡。「使用說明」分頁也有「力量」等標籤，不能讓它蓋掉人物卡。
        const hasName = res => {
            const v = extractVisibleFields(res);
            return !!(extractCocKeyValueFields(res).character_name || v['角色'] || v['姓名'] || v['角色名稱'])
        };
        let named = false;
        for (const u of [...new Set(urls)]) {
            try {
                const res = await querySheetJsonp(u);
                const found = findFullJson(res);
                if (found) {
                    raw = found;
                    usedResponse = res;
                    break
                }
                if (!named && (named = hasName(res)) || !usedResponse)
                    usedResponse = res;
                lastErr = new Error('已讀到表格，正在嘗試辨識標籤與右側內容。')
            } catch (e) {
                lastErr = e
            }
        }
        // 還是找不到名字：Google 可能把最上面幾列當成表頭吃掉了，關掉表頭判斷再讀一次
        if (!raw && !named) {
            for (const u of [...new Set(urls)]) {
                try {
                    const res = await querySheetJsonp(u + '&headers=0');
                    if (hasName(res)) {
                        usedResponse = res;
                        break
                    }
                } catch (e) {
                    lastErr = e
                }
            }
        }
        // JSON 缺字（沒有 [技能列表]、名字或行動值空白）時，改用「只讀 JSON 那一列」的結果。
        const rawBefore = raw;
        try {
            const d0 = raw ? unwrapRaw(raw) : null;
            const needReread = !raw || !hasExplicitSkillCommandSections(raw) || !String(d0?.name ?? '').trim();
            if (needReread) {
                const rowRaw = await rereadJsonRow(info);
                if (rowRaw && (!raw || candidateScore(rowRaw) > candidateScore(raw)))
                    raw = rowRaw
            }
        } catch (e) {}
        console.info('[SheetReader] JSON 來源', {
            foundJson: !!raw,
            rereadRow: !!raw && raw !== rawBefore,
            explicitSkillList: raw ? hasExplicitSkillCommandSections(raw) : false,
            commandsLength: raw ? String(unwrapRaw(raw)?.commands || '').length : 0
        });
        let imported;
        // 優先使用這份 COC 7 版人物卡的欄位索引（AM:AO），避免把試算表中的 JSON 片段誤認為完整 JSON。
        imported = usedResponse ? mapCocSheetCharacter(url, usedResponse) : null;
        if (raw) {
            const fromRaw = mapCompleteCharacter(raw, url, usedResponse);
            if (imported) {
                // AM:AO 的有值技能欄位先作為備援；若原始角色 JSON 有明確技能清單，就只顯示清單列出的技能。
                imported.attributes = orderCocAttributes({
                    ...fromRaw.attributes,
                    ...imported.attributes,
                    ...extractFinalCocAttributeCommands(raw)
                });
                if (hasExplicitSkillCommandSections(raw))
                    imported.skills = fromRaw.skills;
                else
                    if (!Object.keys(imported.skills || {}).length)
                        imported.skills = fromRaw.skills;
                imported.rawCharacter = raw;
            } else
                imported = fromRaw;
            if (!imported.name || imported.name === '未命名角色')
                imported = null;
        }
        if (!imported) {
            let fields = usedResponse ? extractVisibleFields(usedResponse) : {};
            if (!Object.keys(fields).length) {
                for (const u of [...new Set(urls)]) {
                    try {
                        const res = await querySheetJsonp(u);
                        const candidate = extractVisibleFields(res);
                        if (Object.keys(candidate).length) {
                            usedResponse = res;
                            fields = candidate;
                            break
                        }
                    } catch (e) {
                        lastErr = e
                    }
                }
            }
            if (!Object.keys(fields).length)
                throw new Error((lastErr?.message || '找不到角色 JSON 或可辨識的標籤／右側資料') + '。請確認試算表可檢視，並且標籤與內容位於同一列、內容在標籤右側。');
            imported = mapVisibleFallback(url, usedResponse);
            if (!imported.name || imported.name === '未命名角色')
                throw new Error('有讀到試算表，但找不到角色名稱標籤及其右側的值。');
        }
        // 最終值必須以固定儲存格為準：S6:S13、Y9:Y12、Q14、X13。
        // 不讓 AM:AO 的 JSON、CCFOLIA commands 或初始值覆蓋這些絕對位置的結果。
        const fixedFinalValues = await readFixedFinalAttributes(info);
        const otherAttributes = orderCocAttributes(imported.attributes || {});
        for (const label of FIXED_ATTRIBUTE_LABELS)
            delete otherAttributes[label]; // 這些數值只認固定儲存格
        imported.attributes = orderCocAttributes({
            ...otherAttributes,
            ...fixedFinalValues
        });
        capAttributes(imported.attributes);
        const itemCells = await readItemCells(info);
        imported.items = itemCells.length ? itemCells.join('、') : joinItems(splitGlued(toText(imported.items).trim(), usedResponse));
        const supplemental = await readScenarioAndRelations(info);
        imported.scenarioHistory = supplemental.scenarioHistory;
        imported.relatedPeople = supplemental.relatedPeople;
        // 背景欄位若貼的是 Word／Google 文件連結：轉成角色卡連結，不當背景文字。
        // 同一份文件只留一筆（以文件 ID 判斷，不比對整串網址，避免結尾符號不同而重複）。
        const DOC_RE = /https?:\/\/(?:docs\.google\.com\/document\/d\/|drive\.google\.com\/file\/d\/)([\w-]+)[^\s"'<>\\]*/ig;
        const docUrls = [];
        const tidyName = s => String(s || '').replace(/^[\s\u3000]+|[\s\u3000:：|｜\-–—>＞→（(]+$/g, '').slice(0, 60);
        const addDoc = (rawUrl, id, name, fallback) => {
            const old = docUrls.find(d => d.id === id);
            if (old) {
                if (!old.name && name)
                    old.name = name;
                return
            }
            docUrls.push({
                id,
                url: rawUrl.replace(/[),.;，。、）]+$/, ''),
                name: name || '',
                fallback
            });
        };
        const scanDocs = (text, fallback) => {
            for (const m of String(text || '').matchAll(DOC_RE))
                addDoc(m[0], m[1], '', fallback);
        };
        const bs = String(imported.backstory || '');
        if (DOC_RE.test(bs)) {
            DOC_RE.lastIndex = 0;
            scanDocs(bs, 'Word 文件');
            const left = bs.replace(DOC_RE, '').replace(/[ \t]+\n/g, '\n').trim();
            // 剩下的只是「標題＋網址」這種短短一行時，一併視為連結名稱，不留在背景文字裡
            imported.backstory = (/[\p{L}\p{N}]/u.test(left) && (left.length > 40 || left.includes('\n'))) ? left : '';
        }
        DOC_RE.lastIndex = 0;
        for (const row of (usedResponse?.table?.rows || []))
            for (const cell of (row?.c || []))
                scanDocs(String(cell?.v ?? cell?.f ?? ''), 'Word 文件');
        try {
            const links = await readHyperlinks(info);
            const bsText = String(imported.backstory || '');
            let bsLeft = bsText,
            bsHit = false;
            for (const l of links) {
                const raw = String(l.name || '').trim(),
                nm = /^https?:/i.test(raw) ? '' : tidyName(raw);
                const inBackstory = !!raw && bsText.includes(raw);
                const isDoc = /docs\.google\.com\/document|drive\.google\.com\/file/.test(l.url);
                if (!isDoc && !inBackstory)
                    continue; // 背景故事裡的連結不限網站；其他位置只收 Google 文件／Drive
                const id = (/\/d\/([\w-]+)/.exec(l.url) || [])[1] || l.url;
                const old = docUrls.find(d => d.id === id);
                if (old) {
                    if (nm)
                        old.name = nm
                } else
                    addDoc(l.url,
                    id,
                    nm,
                    'Word 文件');
                if (inBackstory) {
                    bsHit = true;
                    bsLeft = bsLeft.split(raw).join('')
                }
            }
            // 背景故事整格只是連結文字時，不再當背景文字顯示（和貼網址的處理一致）；還有其他長文字就保留原文
            if (bsHit) {
                const left = bsLeft.replace(/[ \t]+\n/g,
                '\n').trim();
                if (!(/[\p{L}\p{N}]/u.test(left) && (left.length > 40 || left.includes('\n'))))
                    imported.backstory = ''
            }
        } catch (e) {
            console.warn('[SheetReader] 超連結讀取失敗', e)
        }
        // 只有純連結、抓不到名稱的 Google 文件：用 Drive API 補標題（文件需為「知道連結的人可檢視」，查不到就維持原樣）
        const gkey = (window.APP_KEYS && window.APP_KEYS.google) || '';
        if (gkey) {
            await Promise.all(
                docUrls.filter(d => !d.name && /^[\w-]+$/.test(d.id)).map(
                    async d => {
                        try {
                            const r = await fetch(
                                'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(d.id) + '?fields=name&supportsAllDrives=true&key=' + encodeURIComponent(gkey)
                            );
                            if (!r.ok)
                                return;
                            const n = tidyName(String((await r.json()).name || '').replace(/\.(docx?|pdf|txt|rtf|odt)$/i, ''));
                            if (n)
                                d.name = n;
                        } catch (e) {}
                    }
                )
            );
        }
        const docs = docUrls.map(d => ({
            url: d.url,
            name: d.name || d.fallback
        }));
        imported.documentLinks = docs;
        return imported
    }
    window.readCharacterSheet = read;
    window.isSheetUrl = u => !!spreadsheetInfo(u);
})();