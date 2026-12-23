/* ماژول ۲: جمله ← نقش‌ها (نهاد، مفعول، متمم، گزاره) */
(function (root) {
  const L = root.FaLex || require('./fa-lex.js');
  const stem = w => w.replace(/گان$/, 'ه').replace(/(.{2,}?)(ها|هایی|ان)$/, (m, a, s) => s === 'ان' && !/^(دانشجوی|دانشجوی)/.test(a) ? m : a).replace(/(ا|و)یی?$/, '$1').replace(/ه ای$/, 'ه');
  const word = w => stem(w.replace(/^(دانشجو|اقا)ی$/, '$1'));

  // فعل انتهای بند (ساده، مرکب، اسنادی)
  function predicate(t) {
    const n = t.length, last = t[n - 1];
    if (L.COPULA.has(last) || L.NCOPULA.has(last)) return { copula: true, neg: L.NCOPULA.has(last), used: 1 };
    let v = n > 1 && L.VERBS.get(t[n - 2] + ' ' + last), used = 2;
    if (!v) v = L.VERBS.get(last), used = 1;
    if (!v) return null;
    let lemma = v.lemma;
    if (L.LIGHT.has(lemma) && L.NONVERBAL.has(t[n - used - 1])) lemma = t[n - used - 1] + ' ' + lemma, used++;
    return { lemma, neg: v.neg, person: v.person, used };
  }

  // گروه اسمی: [سور] هسته (صفت/عدد)* (مضاف‌الیه یا نام)
  function nounPhrase(t, i, ctx) {
    const start = i; let det = null;
    if (L.ALL.has(t[i])) det = 'all'; else if (L.SOME.has(t[i])) det = 'some'; else if (L.NO.has(t[i])) det = 'no';
    if (det || t[i] === 'یک' || t[i] === 'این' || t[i] === 'ان') i++;
    if (i >= t.length) return null;
    let head = word(t[i++]); const mods = [], name = [];
    if (L.PRONOUN.has(head)) return ctx.last ? { ref: ctx.last, facts: [], next: i, pronoun: head } : null;
    const clitic = /^(.+?)(?:اش|ش)$/.exec(head);
    if (clitic && L.KIN.has(clitic[1])) return ctx.last ? { ref: clitic[1] + ' ' + ctx.last, facts: [], next: i } : null;
    if (L.NAMES.has(head)) { while (L.NAMES.has(t[i])) head += ' ' + t[i++]; return { ref: head, head, det, facts: [], next: i }; }
    while (i < t.length) {
      if (L.ADJ.has(t[i])) mods.push(t[i++]);
      else if (t[i] === 'سال' && L.ADJ.has(t[i + 1])) mods.push('سال ' + t[i + 1]), i += 2;
      else if (t[i] === 'دانشگاه') mods.push(t.slice(i, i += L.ADJ.has(t[i + 1]) ? 2 : 1).join(' '));
      else break;
    }
    while (L.NAMES.has(t[i])) name.push(t[i++]);
    const phrase = [head, ...mods].join(' '), who = name.join(' ');
    if (who && L.KIN.has(head) && !L.TITLE.has(head)) return { ref: phrase + ' ' + who, head, det, facts: [[phrase, who]], next: i };
    if (who) return { ref: who, head, det, facts: L.TITLE.has(head) || L.TITLE.has(head + 'ی') ? [[head, null], ...(mods.length ? [[phrase, null]] : [])] : [], next: i };
    return { ref: phrase, head, phrase, det, facts: [], next: i, start };
  }

  // بند ساده ← {subjects, object, comps, pred, neg}
  function clause(text, ctx) {
    let t = text.trim().split(' ').filter(w => !L.ADVERB.has(w));
    const cmp = /^(.+?) از (.+?) (\S+تر)( \S+)?$/.exec(text) || /^(.+?) (\S+تر) از (.+?)( \S+)?$/.exec(text);
    if (cmp && (!cmp[4] || L.COPULA.has(cmp[4].trim()) || L.NCOPULA.has(cmp[4].trim()))) {
      let [, a, b, r, c] = cmp; if (b.endsWith('تر') && !r.endsWith('تر')) [b, r] = [r, b];
      const A = nounPhrase(a.split(' '), 0, ctx), B = nounPhrase(b.split(' '), 0, ctx); if (!A || !B) return null;
      const flip = L.COMPARE[r]; return { compare: flip || r, a: flip ? B.ref : A.ref, b: flip ? A.ref : B.ref, subjects: [A], neg: !!c && L.NCOPULA.has(c.trim()) };
    }
    const p = predicate(t); if (!p) return null;
    t = t.slice(0, t.length - p.used);
    const nps = [], comps = []; let object = null, i = 0, objAt = t.indexOf('را');
    while (i < t.length) {
      if (t[i] === 'را') { object = nps.pop() || null; i++; continue; }
      if (t[i] === 'و' || t[i] === 'یا') { nps.join = t[i++]; continue; }
      const prep = L.PREP.has(t[i]) ? t[i++] : null, np = nounPhrase(t, i, nps.length ? { last: nps[0].ref } : ctx);
      if (!np) return null;
      i = np.next; prep ? comps.push([prep, np]) : nps.push(np);
    }
    let subjects = nps, attr = null;
    const only = nps.length === 1 && !comps.length && p.copula && nps[0].phrase && nps[0].phrase.split(' ').length > 1 && L.ADJ.has(nps[0].phrase.split(' ').pop());
    if (only) { const w = nps[0].phrase.split(' '), adj = w.pop(); nps[0] = { ...nps[0], ref: w.join(' '), phrase: w.join(' ') }; nps.push({ ref: adj, facts: [], head: adj }); }
    if (p.copula) { if (nps.length > 1) attr = nps.slice(-1), subjects = nps.slice(0, -1); else if (comps.length || nps.length === 1) attr = nps.length && ctx.last ? [nps[0]] : null, subjects = attr ? [] : nps; }
    else if (objAt < 0 && nps.length > 1 && !nps.join) object = nps.pop();
    if (!subjects.length) {
      const who = p.person === 0 ? 'من' : p.person === 1 ? 'تو' : ctx.last;
      if (!who) return null; subjects = [{ ref: who, facts: [], implied: true }];
    }
    if (p.copula && !attr && !comps.length) return null;
    return { subjects, join: nps.join, object, comps, attr: attr && attr[0], pred: p, neg: p.neg };
  }
  const api = { clause, predicate, nounPhrase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
