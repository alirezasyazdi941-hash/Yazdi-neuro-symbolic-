/* «و» ، «یا» و بررسی حالت‌ها: همه‌ی حالت‌های درست/نادرست بررسی می‌شوند */
(function (root) {
  const norm = s => String(s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا').replace(/[\u064B-\u065F]/g, '').replace(/\u200c/g, ' ').replace(/(^|\s)(ن?می)\s+/g, '$1$2').replace(/\s+/g, ' ').trim();
  const not = x => ['!', x], all = xs => xs.length > 1 ? ['&', ...xs] : xs[0], any = xs => xs.length > 1 ? ['|', ...xs] : xs[0];
  const val = (e, m) => typeof e === 'string' ? m[e] : e[0] === '!' ? !val(e[1], m) : e[0] === '&' ? e.slice(1).every(x => val(x, m)) : e[0] === '|' ? e.slice(1).some(x => val(x, m)) : e[0] === '>' ? !val(e[1], m) || val(e[2], m) : val(e[1], m) === val(e[2], m);
  function models(vars, cons) {
    const out = [];
    for (let i = 0; i < 2 ** vars.length; i++) { const m = {}; vars.forEach((v, k) => m[v] = !!(i >> k & 1)); if (cons.every(c => val(c, m))) out.push(m); }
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
    const says = [...t.matchAll(/(\S+) میگوید ?:? ?[«"“](.+?)[»"”]/g)];
    if (!says.length || !/راستگو|دروغگو/.test(t)) return null;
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
      if ((m = /^من و (\S+)( هر دو)? (راستگو|دروغگو)(ییم| هستیم)$/.exec(s))) return all([me, m[1]].map(kind));
      for (const [sep, join] of [[' یا ', any], [' و ', all]]) if (s.includes(sep)) { const xs = s.split(sep).map(x => claim(x, me)); return xs.includes(null) ? null : join(xs); }
      if ((m = /^(\S+) (راستگو|دروغگو)(م|یم| است| هستم| نیست| نیستم)?$/.exec(s))) { const who = m[1] === 'من' ? me : m[1]; if (!N.includes(who)) return null; const x = kind(who); return /نیست/.test(m[3] || '') ? not(x) : x; }
      return null;
    }
    const cons = [], steps = [];
    for (const m of says) { const c = claim(m[2], m[1]); if (c === null) return { text: `این حرف را نفهمیدم: «${m[2]}»`, steps: ['تحلیل گفته‌ها'], src: 'بررسی حالت' }; cons.push(['=', m[1], c]); steps.push(`اگر ${m[1]} راستگو باشد حرفش درست است، وگرنه نادرست`); }
    const ms = models(N, cons), name = (m, n) => `${n}: ${m[n] ? 'راستگو' : 'دروغگو'}`;
    steps.push(`بررسی ${2 ** N.length} حالت؛ ${ms.length} حالت سازگار`);
    if (!ms.length) return { text: 'هیچ حالتی سازگار نیست؛ این گفته‌ها با هم **تناقض** دارند.', steps, src: 'بررسی حالت' };
    if (ms.length === 1) return { text: '**' + N.map(n => name(ms[0], n)).join('، ') + '**', steps, src: 'بررسی حالت' };
    const sure = N.filter(n => ms.every(m => m[n] === ms[0][n]));
    return { text: 'جواب یکتا نیست. حالت‌های ممکن:\n' + ms.map(m => N.map(n => name(m, n)).join('، ')).join('\n') + (sure.length ? '\nقطعی: ' + sure.map(n => name(ms[0], n)).join('، ') : ''), steps, src: 'بررسی حالت' };
  }

  function solve(q) {
    const t = norm(q), k = knights(t); if (k) return k;
    const sents = t.split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);
    const last = sents.pop() || '';
    if (!/^ایا /.test(last) || !sents.length || !sents.some(s => / (و|یا) /.test(s))) return null;
    if (/(^| )(هر|همه|هیچ|بعضی|برخی)( |$)|تر از/.test(t)) return null; // سور و مقایسه: کار موتورهای دیگر
    const cons = [];
    for (let s of sents) {
      if (/^اگر /.test(s)) {
        const m = /^اگر (.+?) ?(?:،|,| انگاه | ان گاه )(?: ?انگاه )?(.+)$/.exec(s) || /^اگر (.+? (?:باشد|باشند|نباشد|نباشند)) (.+)$/.exec(s);
        if (!m) return null;
        const a = expr(m[1]), b = expr(m[2].trim()); if (a === null || b === null) return null; cons.push(['>', a, b]);
      } else for (const part of s.split(/[،,]/)) { const e = expr(part.trim()); if (e === null) return null; cons.push(e); }
    }
    const goal = expr(last.replace(/^ایا (حتما )?/, '').replace(/[؟?]/g, '').trim()); if (goal === null) return null;
    const vars = new Set(), collect = e => typeof e === 'string' ? vars.add(e) : e.slice(1).forEach(collect);
    [...cons, goal].forEach(collect);
    if (vars.size > 16) return null;
    const V = [...vars], ms = models(V, cons), yes = ms.filter(m => val(goal, m)).length;
    const steps = cons.map(c => 'مقدمه: ' + (c[0] === '>' ? `اگر ${fa(c[1])} آنگاه ${fa(c[2])}` : fa(c)));
    steps.push(`بررسی ${2 ** V.length} حالت؛ ${ms.length} حالت با مقدمه‌ها سازگار؛ نتیجه در ${yes} تا درست`);
    const text = !ms.length ? 'مقدمه‌ها با هم **تناقض** دارند.' : yes === ms.length ? '**بله.** در همه‌ی حالت‌های ممکن درست است.' : !yes ? '**نه.** در هیچ حالت ممکنی درست نیست.' : '**نمی‌شود نتیجه گرفت.** در بعضی حالت‌ها درست و در بعضی نادرست است.';
    return { text, steps, src: 'بررسی حالت' };
  }
  const api = { solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.REASON = api;
})(typeof window !== 'undefined' ? window : globalThis);
