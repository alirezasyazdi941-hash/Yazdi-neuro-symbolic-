/* ماژول ۳: نقش‌ها ← منطق مرتبه اول ← اثبات (برهان خلف با حل‌کننده‌ی reason.js) */
(function (root) {
  const L = root.FaLex || require('./fa-lex.js'), P = root.FaParse || require('./fa-parse.js'), R = root.REASON || require('./reason.js');
  const canon = w => root.HYB ? root.HYB.canon(w) : w;
  const atom = (p, ...a) => ({ p: canon(p), a }), not = x => ({ op: '!', x: [x] }), op = (o, x) => x.length === 1 && o !== '>' ? x[0] : { op: o, x };

  function clauseLogic(c, ctx, v) {          // v: متغیرِ سور (به‌جای نهاد)
    const one = s => {
      const me = v || s.ref, out = s.facts.map(([f, of]) => atom(f, of || me));
      let body;
      if (c.compare) body = atom('>' + c.compare, v && c.a === s.ref ? v : c.a, c.b);
      else if (c.pred.copula) {
        const tail = c.comps.map(([pr, n]) => atom((c.attr ? c.attr.ref + ' ' : '') + pr, me, n.ref));
        body = tail.length ? op('&', tail) : atom(c.attr.ref, me);
        if (c.attr && c.attr.head && c.attr.ref !== c.attr.head) body = op('&', [body, atom(c.attr.head, me)]);   // دانشجوی زرنگ ← دانشجو
      } else {
        const args = [me], tags = [];
        if (c.object) args.push(c.object.ref), tags.push('را');
        for (const [pr, n] of c.comps) args.push(n.ref), tags.push(pr);
        body = atom([c.pred.lemma, ...tags].join(' '), ...args);
        if (tags.length) ctx.weaken.add(JSON.stringify([body.p, c.pred.lemma]));  // خریدنِ چیزی ← خریدن
      }
      return { facts: out, body: c.neg ? not(body) : body };
    };
    const parts = c.subjects.map(one);
    return { facts: parts.flatMap(x => x.facts), body: op(c.join === 'یا' ? '|' : '&', parts.map(x => x.body)) };
  }

  // عبارت مرکب: چند بند با «و / یا»
  function compound(text, ctx, v) {
    for (const [sep, o] of [[' یا ', '|'], [' و ', '&']]) {
      const parts = text.split(sep);
      if (parts.length > 1 && P.predicate(parts[0].split(' '))) {
        const xs = parts.map(x => compound(x, ctx, v)); return xs.includes(null) ? null : op(o, xs);
      }
    }
    const keep = ctx.last; if (v) ctx.last = v;              // نهاد حذف‌شده در جمله‌ی سوری = متغیر
    const c = P.clause(text, ctx); if (v) ctx.last = keep;
    if (!c) return null;
    const r = clauseLogic(c, ctx, v);
    ctx.parsed.push(c); if (!c.subjects[0].implied && !v) ctx.last = c.subjects[0].ref;
    for (const s of c.subjects) if (!s.det) ctx.names.add(s.ref);
    for (const s of [c.object, ...(c.comps || []).map(x => x[1])]) if (s) ctx.names.add(s.ref);
    return op('&', [...r.facts, r.body]);
  }

  // جمله: شرط، سور، «که»
  function sentence(s, ctx) {
    let m;
    if ((m = /^اگر (.+?)(?:،| انگاه| ,) ?(.+)$/.exec(s))) { const a = compound(m[1], ctx), b = a && compound(m[2], ctx); return b && op('>', [a, b]); }
    if ((m = /^(?:هر ?کسی?|کسی) که (.+?)(?:،| انگاه) ?(.+)$/.exec(s))) { const a = compound(m[1], ctx, 'x'), b = a && compound(m[2], ctx, 'x'); return b && { all: op('>', [a, b]) }; }
    const w = s.split(' '), q = L.ALL.has(w[0]) ? 'all' : L.SOME.has(w[0]) ? 'some' : L.NO.has(w[0]) ? 'no' : null;
    if (!q) return compound(s, ctx);
    const cls = w[1].replace(/(.{3,}?)ی$/, (m0, a) => /(ماه|صندل|کشت)$/.test(a) ? m0 : a);
    let rest = w.slice(2).join(' '), rel = null;
    if ((m = /^که (.+?)،? (\S+(?: \S+)?)$/.exec(rest))) { rel = compound(m[1], ctx, 'x'); rest = m[2]; if (!rel) return null; }
    const body = compound(cls + ' ' + rest, ctx, 'x'); if (!body) return null;
    const is = rel ? op('&', [atom(cls, 'x'), rel]) : atom(cls, 'x');
    if (q === 'some') return { some: op('&', [is, body]) };
    return { all: op('>', [is, q === 'no' && body.op !== '!' ? not(body) : body]) };
  }

  const bind = (f, d) => f.p ? { p: f.p, a: f.a.map(x => x === 'x' ? d : x) } : { op: f.op, x: f.x.map(y => bind(y, d)) };
  const key = f => f.p + '(' + f.a.join('،') + ')';
  const lower = f => f.p ? key(f) : [f.op, ...f.x.map(lower)];
  const show = f => f.all ? '∀x: ' + show(f.all) : f.some ? '∃x: ' + show(f.some) : f.p ? (f.p[0] === '>' ? `${f.a[0]} > ${f.a[1]} (${f.p.slice(1)})` : key(f)) : f.op === '!' ? '¬' + show(f.x[0]) : '(' + f.x.map(show).join({ '&': ' ∧ ', '|': ' ∨ ', '>': ' → ' }[f.op]) + ')';

  function parse(text) {
    const ctx = { last: null, names: new Set(), weaken: new Set(), parsed: [] };
    const out = L.norm(text).split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean).map(s => {
      const ask = /[؟?]$/.test(s) || /^ایا /.test(s), clean = s.replace(/[؟?]/g, '').replace(/^ایا /, '').trim();
      const who = ask && /^(چه کسی|چه کسانی|کی) /.exec(clean);
      const before = new Set(ctx.names), f = sentence(who ? clean.replace(who[0], 'علی ') : clean, ctx);
      if (who) ctx.names = before;
      return { s, ask, who: !!who, f };
    });
    return { items: out, ctx };
  }

  function axioms(atoms, ctx) {
    const out = [], rel = new Map();
    for (const k of atoms.values()) {
      for (const w of ctx.weaken) { const [full, bare] = JSON.parse(w); if (k.p === canon(full)) out.push(['>', key(k), key(atom(bare, k.a[0]))]); }
      if (k.p[0] === '>') (rel.get(k.p) || rel.set(k.p, new Set()).get(k.p)).add(k.a[0]).add(k.a[1]);
      const anti = root.HYB ? root.HYB.antonyms(k.p).list.map(x => canon(x[0])) : [];
      for (const q of anti) out.push(['>', key(k), ['!', key({ p: q, a: k.a })]]);
    }
    for (const [p, set] of rel) {                    // ترتیب: نامتقارن و متعدی
      const E = [...set].slice(0, 10), k = (a, b) => key({ p, a: [a, b] });
      for (const a of E) for (const b of E) { out.push(['!', ['&', k(a, b), k(b, a)]]); for (const c of E) out.push(['>', ['&', k(a, b), k(b, c)], k(a, c)]); }
    }
    return out;
  }

  function prove(premises, goal, ctx) {
    const domain = new Set([...ctx.names, 'دلخواه']), ground = f => f.all ? ['&', ...[...domain].map(d => lower(bind(f.all, d)))] : f.some ? ['|', ...[...domain].map(d => lower(bind(f.some, d)))] : lower(f);
    premises.forEach((f, i) => { if (f.some) domain.add('نمونه' + i); });
    const cons = premises.map((f, i) => f.some ? lower(bind(f.some, 'نمونه' + i)) : ground(f));
    const g = goal.all ? lower(bind(goal.all, 'دلخواه')) : ground(goal);
    const atoms = new Map(), collect = f => f.p ? atoms.set(key(f), f) : f.x.forEach(collect);
    for (const f of [...premises, goal]) for (const d of domain) collect(f.p || f.op ? f : bind(f.all || f.some, d));
    const base = [...cons, ...axioms(atoms, ctx)];
    if (!R.solver(base)) return 'contradiction';
    return !R.solver([...base, ['!', g]]) ? 'yes' : !R.solver([...base, g]) ? 'no' : 'unknown';
  }

  const TEXT = { yes: '**بله.** از مقدمه‌ها نتیجه می‌شود.', no: '**نه.** خلافش از مقدمه‌ها نتیجه می‌شود.', unknown: '**نمی‌دانم.** از این مقدمه‌ها نتیجه نمی‌شود.', contradiction: 'مقدمه‌ها **تناقض** دارند.' };
  function solve(q) {
    try {
      const { items, ctx } = parse(q), goal = items[items.length - 1];
      if (!goal || !goal.ask || items.length < 2 || items.some(x => !x.f)) return null;
      const premises = items.slice(0, -1).map(x => x.f), steps = items.map(x => (x.ask ? 'پرسش: ' : 'فهمیدم: ') + show(x.f)), src = 'تجزیه و منطق';
      if (goal.who) {
        const sub = (f, n) => f.p ? { p: f.p, a: f.a.map(x => x === 'علی' ? n : x) } : { op: f.op, x: f.x.map(y => sub(y, n)) };
        const found = [...ctx.names].filter(n => prove(premises, sub(goal.f, n), ctx) === 'yes');
        return { text: found.length ? '**' + found.join('، ') + '**' : TEXT.unknown, steps, src };
      }
      return { text: TEXT[prove(premises, goal.f, ctx)], steps, src };
    } catch { return null; }
  }
  // «تجزیه: …» ← نمایش نقش‌ها و فرمول
  function explain(text) {
    const { items, ctx } = parse(text);
    const roles = c => c.compare ? `مقایسه: ${c.a} > ${c.b} (${c.compare})` : [`نهاد: ${c.subjects.map(s => s.ref).join(' ، ')}${c.subjects[0].implied ? ' (از قبل)' : ''}`,
      c.object && 'مفعول: ' + c.object.ref, ...c.comps.map(([p, n]) => `متمم: ${p} ${n.ref}`), c.attr && 'مسند: ' + c.attr.ref, `فعل: ${c.pred.copula ? 'ربطی' : c.pred.lemma}${c.neg ? ' (منفی)' : ''}`].filter(Boolean).join('\n');
    const body = ctx.parsed.map(roles).join('\n\n'), forms = items.map(x => x.f ? show(x.f) : '⚠️ نفهمیدم: ' + x.s).join('\n');
    return { text: (body ? body + '\n\n' : '') + 'منطق:\n' + forms, steps: ['نرمال‌سازی و صرف فعل', 'تعیین نقش‌ها', 'تبدیل به منطق'], src: 'تجزیه و منطق' };
  }
  function chat(q) {
    const m = /^\s*(تجزیه(?: کن)?|منطق)\s*:\s*([\s\S]+)$/.exec(q);
    if (!m) return null;
    return m[1] === 'منطق' ? solve(m[2]) || explain(m[2]) : explain(m[2]);
  }
  const api = { parse, solve, explain, chat, show };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
