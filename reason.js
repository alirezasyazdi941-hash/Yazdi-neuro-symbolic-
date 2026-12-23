/* «و» ، «یا» و بررسی حالت‌ها: همه‌ی حالت‌های درست/نادرست بررسی می‌شوند */
(function (root) {
  const norm = s => String(s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا').replace(/[\u064B-\u065F]/g, '').replace(/\u200c/g, ' ').replace(/(^|\s)(ن?می)\s+/g, '$1$2').replace(/\s+/g, ' ').trim();
  const not = x => ['!', x], all = xs => xs.length > 1 ? ['&', ...xs] : xs[0], any = xs => xs.length > 1 ? ['|', ...xs] : xs[0];
  /* ---- حل‌کننده‌ی صدق‌پذیری (Tseitin + DPLL) ---- */
  function solver(cons) {
    const id = new Map(), cl = []; let n = 0;
    const v = k => id.get(k) || (id.set(k, ++n), n);
    const enc = e => {
      if (typeof e === 'string') return v(e);
      if (e[0] === '!') return -enc(e[1]);
      if (e[0] === '>') return enc(['|', ['!', e[1]], e[2]]);
      const x = e.slice(1).map(enc), o = ++n;
      if (e[0] === '&') { x.forEach(l => cl.push([-o, l])); cl.push([o, ...x.map(l => -l)]); }
      else if (e[0] === '|') { x.forEach(l => cl.push([o, -l])); cl.push([-o, ...x]); }
      else { const [p, q] = x; cl.push([-o, -p, q], [-o, p, -q], [o, p, q], [o, -p, -q]); } // '='
      return o;
    };
    cons.forEach(c => cl.push([enc(c)]));
    let steps = 0;
    function dpll(as) {
      if (++steps > 200000) throw Error('limit');
      for (let changed = true; changed;) {
        changed = false;
        for (const c of cl) {
          let free = 0, cnt = 0, sat = false;
          for (const l of c) { const a = as[Math.abs(l)]; if (a === undefined) free = l, cnt++; else if (a === l > 0) { sat = true; break; } }
          if (sat) continue; if (!cnt) return null;
          if (cnt === 1) as[Math.abs(free)] = free > 0, changed = true;
        }
      }
      let p = 1; while (p <= n && as[p] !== undefined) p++;
      if (p > n) return as;
      for (const t of [true, false]) { const c = as.slice(); c[p] = t; const r = dpll(c); if (r) return r; }
      return null;
    }
    const r = dpll([]);
    return r && Object.fromEntries([...id].map(([k, i]) => [k, r[i]]));
  }
  // همه‌ی مدل‌ها روی متغیرهای خواسته‌شده (برای معما)
  function models(vars, cons) {
    const out = [], block = [];
    for (let m; out.length < 32 && (m = solver([...cons, ...vars.map(x => ['|', x, ['!', x]]), ...block]));) {
      out.push(m); block.push(['|', ...vars.map(x => m[x] ? ['!', x] : x)]);
    }
    return out;
  }

  /* ---- جمله‌ی ساده ← گزاره ---- */
  function atom(s) {
    let w = s.trim().split(' '), neg = false, cop = false;
    const last = () => w[w.length - 1];
    if (/^(نیست|نیستند|نباشد|نباشند)$/.test(last())) { neg = true; cop = true; w.pop(); }
    else if (/^(است|هست|هستند|باشد|باشند)$/.test(last())) { cop = true; w.pop(); }
    if (!w.length) return null;
    if (!cop) { let v = last(); if (/^نمی/.test(v)) { neg = true; v = v.slice(4); } else if (/^می/.test(v)) v = v.slice(2); else if (/^ب.{2,}(د|ند)$/.test(v)) v = v.slice(1); w[w.length - 1] = v; }
    const k = w.join(' ');
    return neg ? not(k) : k;
  }
  // «علی یا رضا مقصر است» ← «علی مقصر» یا «رضا مقصر»
  function expr(s) {
    const parts = sep => { const p = s.split(sep).map(x => x.trim()); for (let i = p.length - 2; i >= 0; i--) if (!p[i].includes(' ') && p[i + 1].includes(' ')) p[i] += p[i + 1].slice(p[i + 1].indexOf(' ')); return p; };
    for (const [sep, join] of [[' یا ', any], [' و ', all]]) if (s.includes(sep)) { const xs = parts(sep).map(expr); return xs.includes(null) ? null : join(xs); }
    return atom(s);
  }
  const fa = e => typeof e === 'string' ? e : e[0] === '!' ? 'نه(' + fa(e[1]) + ')' : e.slice(1).map(fa).join(e[0] === '&' ? ' و ' : ' یا ');

  /* ---- راستگو و دروغگو ---- */
  function knights(t) {
    const says = [...t.matchAll(/(\S+) (?:میگوید|گفت) ?(?:که )?:? ?(?:[«"“](.+?)[»"”]|([^.؟?\n«"]+))/g)];
    if (!says.length || !/راستگو|دروغگو/.test(t)) return null;
    says.forEach(m => m[2] = m[2] || m[3]);
    const names = new Set(says.map(m => m[1]));
    for (const m of says) for (const x of m[2].matchAll(/(?:^| )(\S+) (?:راستگو|دروغگو)/g)) if (!['دو', 'من', 'ما', 'هر', 'یکی', 'همه', 'و', 'یا'].includes(x[1])) names.add(x[1]);
    const q = /(\S+) و (\S+) (?:چه|کدام)/.exec(t); if (q) names.add(q[1]), names.add(q[2]);
    const N = [...names];
    function claim(s, me) {
      s = s.replace(/[.!]+$/, '').trim();
      const kind = x => /دروغگو/.test(s) ? not(x) : x, us = N.length > 1 ? N : [me];
      if (/^(ما )?(هر دو|همه)( ما)? (راستگو|دروغگو)(ییم| هستیم)$/.test(s)) return all(us.map(kind));
      if (/^(حداقل |دست کم )?یکی از ما (راستگو|دروغگو) ?(است)?$/.test(s)) return any(us.map(kind));
      if (/^ما (از )?(یک|هم) نوع(یم| هستیم)$/.test(s) && us.length === 2) return ['=', us[0], us[1]];
      let m;
      if ((m = /^اگر (.+?) (?:باشد|باشم) ?،? (?:انگاه )?(.+)$/.exec(s))) { const a = claim(m[1], me), b = claim(m[2], me); return a === null || b === null ? null : ['>', a, b]; }
      if ((m = /^(?:دقیقا|فقط) یکی از ما (راستگو|دروغگو) ?(است)?$/.exec(s))) { const xs = us.map(kind); return all([any(xs), ...xs.flatMap((x, i) => xs.slice(i + 1).map(y => not(all([x, y]))))]); }
      if ((m = /^من و (\S+)( هر دو)? (راستگو|دروغگو)(ییم| هستیم)$/.exec(s))) return all([me, m[1]].map(kind));
      for (const [sep, join] of [[' یا ', any], [' و ', all]]) if (s.includes(sep)) { const xs = s.split(sep).map(x => claim(x, me)); return xs.includes(null) ? null : join(xs); }
      if ((m = /^(\S+) (راستگو|دروغگو)(م|یم| است| هستم| نیست| نیستم)?$/.exec(s))) { const who = m[1] === 'من' ? me : m[1]; if (!N.includes(who)) return null; const x = kind(who); return /نیست/.test(m[3] || '') ? not(x) : x; }
      return null;
    }
    const cons = [], steps = [];
    for (const m of says) { const c = claim(m[2], m[1]); if (c === null) return { text: `این حرف را نفهمیدم: «${m[2]}»`, steps: ['تحلیل گفته‌ها'], src: 'بررسی حالت' }; cons.push(['=', m[1], c]); steps.push(`اگر ${m[1]} راستگو باشد حرفش درست است، وگرنه نادرست`); }
    const ms = models(N, cons), name = (m, n) => `${n}: ${m[n] ? 'راستگو' : 'دروغگو'}`;
    steps.push(`بررسی حالت‌ها؛ ${ms.length} حالت سازگار`);
    if (!ms.length) return { text: 'هیچ حالتی سازگار نیست؛ این گفته‌ها با هم **تناقض** دارند.', steps, src: 'بررسی حالت' };
    if (ms.length === 1) return { text: '**' + N.map(n => name(ms[0], n)).join('، ') + '**', steps, src: 'بررسی حالت' };
    const sure = N.filter(n => ms.every(m => m[n] === ms[0][n]));
    return { text: 'جواب یکتا نیست. حالت‌های ممکن:\n' + ms.map(m => N.map(n => name(m, n)).join('، ')).join('\n') + (sure.length ? '\nقطعی: ' + sure.map(n => name(ms[0], n)).join('، ') : ''), steps, src: 'بررسی حالت' };
  }

  /* ---- سور، مقایسه، فاعل مشترک ---- */
  const OPP = { 'کوچکتر': 'بزرگتر', 'کوتاهتر': 'بلندتر', 'کندتر': 'سریعتر', 'سردتر': 'گرمتر', 'سبکتر': 'سنگینتر', 'جوانتر': 'پیرتر', 'ارزانتر': 'گرانتر', 'ضعیفتر': 'قویتر' };
  const sing = w => w.replace(/گان$/, 'ه').replace(/ ?ها(ی|یی)?$/, '').replace(/ ای$/, '');
  const verb = w => w.replace(/^ن(?=(کند|شود|خواند|رود|اید|کرد|شد)$)/, '');
  const show = e => typeof e === 'string' ? (e[0] === '>' ? e.slice(1).replace(/\|(.*)\|(.*)/, (_, a, c) => `: ${a} > ${c}`) : e.replace('|', ' ')) : e[0] === '!' ? 'نه(' + show(e[1]) + ')' : e[0] === '>' ? `اگر ${show(e[1])} آنگاه ${show(e[2])}` : e.slice(1).map(show).join(e[0] === '&' ? ' و ' : e[0] === '|' ? ' یا ' : ' ⇔ ');

  function logic(t) {
    t = t.replace(/(بزرگ|کوچک|بلند|کوتاه|سریع|کند|سرد|گرم|سبک|سنگین|جوان|پیر|ارزان|گران|ضعیف|قوی) تر/g, '$1تر');
    t = t.replace(/ (ها|های|ای)(?=$| |[.،؟?])/g, '').replace(/گان(?= )/g, 'ه');
    const sents = t.split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);
    const last = (sents.pop() || '').replace(/[؟?]/g, '').trim();
    if (!/^ایا /.test(last) || !sents.length) return null;
    if (!/ (و|یا) |(^| )(هر|همه|هیچ|بعضی|برخی) |تر( |$)/.test(t)) return null;
    const QU = /^(هر|همه|هیچ|بعضی|برخی) (\S+) (.+)$/;
    const noun = c => c.endsWith('ی') && (' ' + t.replace(/[.،؟?]/g, ' ') + ' ').includes(' ' + c.slice(0, -1) + ' ') ? c.slice(0, -1) : c;
    const subjects = new Set(), preds = new Set();
    for (const s of sents) for (const c of s.replace(/^اگر /, '').split(/[،,]/)) { const w = c.trim().split(' '); if (w.length > 1 && !QU.test(c) && !/ (و|یا) /.test(c)) { subjects.add(w[0]); const a = atom(c); if (a) preds.add((typeof a === 'string' ? a : a[1]).split(' ').slice(1).join(' ')); } }
    const things = {}; // رابطه ← اعضا
    const domain = new Set();

    function clause(s, subj) {
      s = s.trim();
      let m = /^(\S+) از (.+?) (\S+تر)( نیست| است| هست| باشد| نباشد)?$/.exec(s) || /^(\S+) (\S+تر) از (.+?)( نیست| است| هست| باشد| نباشد)?$/.exec(s);
      if (m) {
        let [, a, b, r] = m; if (b.endsWith('تر') && !r.endsWith('تر')) [b, r] = [r, b];
        const flip = !!OPP[r]; r = OPP[r] || r;
        const join = / یا /.test(b) ? any : all;
        const xs = b.split(/ (?:و|یا) (?:از )?/).map(y => { const [p, q] = flip ? [y, a] : [a, y]; (things[r] = things[r] || new Set()).add(p).add(q); return `>${r}|${p}|${q}`; });
        const e = join(xs); return /^ ?ن/.test((m[4] || '').trim()) ? not(e) : e;
      }
      const x = atom(s); if (x === null) return null;
      const neg = typeof x !== 'string', body = neg ? x[1] : x, w = body.split(' ');
      w[w.length - 1] = verb(w[w.length - 1]);
      let who = w[0], p = w.slice(1).join(' ');
      if (subj && (!p || preds.has(w.join(' ')) || (!subjects.has(who) && !/(است|هست|هستند|باشد|باشند|نیست|نباشد)$/.test(s)))) p = w.join(' '), who = subj;
      if (!p) p = who, who = '';
      const key = who + '|' + sing(p); if (who) domain.add(who);
      return neg ? not(key) : key;
    }
    function compound(s) {
      let m;
      if ((m = /^(.+?) (?:ولی|اما) نه هر ?دو(?: (.+))?$/.exec(s))) { const e = compound(m[1] + (m[2] ? ' ' + m[2] : '')); return e && e[0] === '|' ? ['&', e, ['!', ['&', ...e.slice(1)]]] : null; }
      if ((m = /^(?:یا )(.+?) یا (.+)$/.exec(s))) { const e = compound(m[1] + ' یا ' + m[2]); return e && e[0] === '|' ? ['&', e, ['!', ['&', ...e.slice(1)]]] : null; }
      if (/تر( |$)/.test(s) && / از /.test(s)) { const p = s.split(/ و (?=\S+ (?:از \S+ \S+تر|\S+تر از))/); const xs = p.map(c => clause(c)); return xs.includes(null) ? null : all(xs); }
      for (const [sep, join] of [[' یا ', any], [' و ', all]]) if (s.includes(sep)) {
        const p = s.split(sep).map(x => x.trim()), grown = new Set();
        for (let i = p.length - 2; i >= 0; i--) if (!p[i].includes(' ') && p[i + 1].includes(' ')) p[i] += p[i + 1].slice(p[i + 1].indexOf(' ')), grown.add(i), grown.add(i + 1);
        const first = p[0].split(' ')[0];
        const xs = p.map((c, i) => c.includes(' یا ') || c.includes(' و ') ? compound(c) : clause(c, i && !grown.has(i) ? first : null));
        return xs.includes(null) ? null : join(xs);
      }
      return clause(s);
    }
    const facts = [], rules = [];
    for (let s of sents) {
      let m;
      if ((m = QU.exec(s))) { rules.push({ q: m[1], cls: sing(noun(m[2])), rest: m[3] }); continue; }
      if (/^اگر /.test(s)) {
        m = /^اگر (.+?) ?(?:،|,| انگاه | ان گاه )(?: ?انگاه )?(.+)$/.exec(s) || /^اگر (.+? (?:باشد|باشند|نباشد|نباشند)) (.+)$/.exec(s);
        if (!m) return null;
        const a = compound(m[1]), b = compound(m[2].trim()); if (a === null || b === null) return null; facts.push(['>', a, b]);
      } else for (const part of s.split(/[،,]/)) { const e = compound(part.trim()); if (e === null) return null; facts.push(e); }
    }
    const body = last.replace(/^ایا (حتما )?/, ''), gm = QU.exec(body);
    let goal = gm ? null : compound(body); if (!gm && goal === null) return null;

    // سورها روی اعضای شناخته‌شده + شاهدها باز می‌شوند
    const pred = (who, rest) => {
      for (const [sep, join] of [['یا', any], ['و', all]]) {
        const p = rest.replace(/^(یا|و) /, '').split(new RegExp(' ' + sep + ' '));
        if (p.length > 1) { const xs = p.map(x => pred(who, x.replace(/ ?(است|هست|هستند)$/, '') + ' است')); return xs.includes(null) ? null : join(xs); }
      }
      const neg = /(نیست|نیستند)$/.test(rest), cop = /(است|هست|هستند|باشد|نیست|نیستند)$/.test(rest);
      const p = rest.replace(/ ?(است|هست|هستند|نیست|نیستند|باشد)$/, '');
      if (cop) return p.includes(' ') ? null : neg ? not(who + '|' + sing(p)) : who + '|' + sing(p);
      const a = atom(who + ' ' + rest); if (a === null) return null;
      const k = who + '|' + (typeof a === 'string' ? a : a[1]).split(' ').slice(1).join(' ');
      return typeof a === 'string' ? k : not(k);
    };
    rules.forEach((r, i) => { if (/بعضی|برخی/.test(r.q)) r.w = 'نمونه' + (i + 1), domain.add(r.w); });
    if (gm) domain.add('دلخواه');
    for (const r of rules) {
      if (r.w) { const p = pred(r.w, r.rest); if (p === null) return null; facts.push(['&', r.w + '|' + r.cls, p]); continue; }
      for (const d of domain) { const p = pred(d, r.rest); if (p === null) return null; facts.push(['>', d + '|' + r.cls, r.q === 'هیچ' ? not(typeof p === 'string' ? p : p[1]) : p]); }
    }
    if (gm) {
      const [, q, c, rest] = gm, cls = sing(noun(c));
      const at = d => { const p = pred(d, rest); return q === 'هیچ' && p !== null ? not(typeof p === 'string' ? p : p[1]) : p; };
      if (at('دلخواه') === null) return null;
      goal = /بعضی|برخی/.test(q) ? ['|', ...[...domain].map(d => ['&', d + '|' + cls, at(d)])] : ['>', 'دلخواه|' + cls, at('دلخواه')];
    }
    // مقایسه: نامتقارن و متعدی
    const order = [];
    for (const [r, set] of Object.entries(things)) {
      const E = [...set], k = (a, b) => `>${r}|${a}|${b}`;
      if (E.length > 12) return null;
      for (const a of E) { order.push(not(k(a, a))); for (const b of E) if (a !== b) { order.push(not(['&', k(a, b), k(b, a)])); for (const c of E) if (c !== a && c !== b) order.push(['>', ['&', k(a, b), k(b, c)], k(a, c)]); } }
    }
    const base = [...facts, ...order];
    const steps = [...facts.slice(0, 12).map(f => 'مقدمه: ' + show(f)), 'اثبات با برهان خلف: درستی و نادرستی نتیجه جدا بررسی شد'];
    const src = 'بررسی حالت', out = text => ({ text, steps, src });
    if (!solver(base)) return out('مقدمه‌ها با هم **تناقض** دارند.');
    if (!solver([...base, not(goal)])) return out('**بله.** در همه‌ی حالت‌های ممکن درست است.');
    if (!solver([...base, goal])) return out('**نه.** در هیچ حالت ممکنی درست نیست.');
    return out('**نمی‌شود نتیجه گرفت.** در بعضی حالت‌ها درست و در بعضی نادرست است.');
  }
  function solve(q) {
    try { const t = norm(q); return knights(t) || logic(t); } catch { return null; }
  }
  const api = { solve, solver };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.REASON = api;
})(typeof window !== 'undefined' ? window : globalThis);
