/* RAG + نماد + فازی */
(function (root) {
  const S = root.FaSearch || require('./bm25.js'), N = root.FaNorm || require('./norm.js');
  const mem = (() => { try { return JSON.parse(localStorage.getItem('aylm.hyb')) || {}; } catch { return {}; } })();
  const syn = mem.syn || (mem.syn = {}), W = mem.w || (mem.w = [1, 1, 1.5]); // وزن: BM25، زیرواژه، امبدینگ
  const save = () => { try { localStorage.setItem('aylm.hyb', JSON.stringify(mem)); } catch {} };
  // آ=ا ، می شود = می‌شود = میشود ، کتاب ها = کتابها
  const norm = s => N.normalizeText(s).toLowerCase().replace(/آ/g, 'ا').replace(/\u200c/g, ' ')
    .replace(/(^|\s)(ن?می)\s+/g, '$1$2').replace(/\s+(ها|های|هایی)(?=$|[^\u0600-\u06FF])/g, '$1');
  const Q = new Set(['چیست', 'چیه', 'چی', 'یعنی', 'توضیح', 'بده', 'بگو']);
  const words = s => N.tokenize(norm(s)).filter(w => !Q.has(w)).map(w => syn[w] || w);
  const grams = s => { const g = new Set(); for (const w of words(s)) { const p = `_${w}_`; for (let i = 0; i < p.length - 2; i++) g.add(p.slice(i, i + 3)); } return g; };
  const tok = s => words(s);
  // تابع تعلق S: صفر تا a ، یک از b
  const mu = (x, a, b) => x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a) < .5 ? 2 * ((x - a) / (b - a)) ** 2 : 1 - 2 * ((b - x) / (b - a)) ** 2;
  const label = m => m >= .75 ? 'زیاد' : m >= .45 ? 'متوسط' : 'کم';
  let index, extract = null; const cache = new Map();
  async function vec(t, kind) {
    const k = kind + t; if (!cache.has(k)) cache.set(k, (await extract(kind + ': ' + norm(t).slice(0, 900), { pooling: 'mean', normalize: true })).data);
    return cache.get(k);
  }
  async function loadEmbeddings(progress) {
    const tf = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/+esm');
    extract = await tf.pipeline('feature-extraction', 'Xenova/multilingual-e5-small', { dtype: 'q8', device: 'wasm', progress_callback: progress });
  }
  async function search(q, taught, chunks) {
    const docs = (taught || []).map(x => ({ key: x.q, text: x.a, title: x.q, mine: true })).concat(chunks.map(c => ({ key: c.text, text: c.text, title: c.title })));
    const sig = docs.length + JSON.stringify(taught) + JSON.stringify(syn);
    if (!index || index.sig !== sig) index = { sig, bm: new S.BM25(docs.map(d => d.key), tok), g: docs.map(d => grams(d.key)) };
    const bm = index.bm.scores(q), qg = grams(q); if (!qg.size) return null;
    let c = docs.map((d, i) => { let n = 0; for (const x of qg) if (index.g[i].has(x)) n++; return { d, b: bm[i] / (bm[i] + 6), g: n / qg.size }; })
      .sort((x, y) => (y.d.mine - x.d.mine || 0) * 0 + (y.b + y.g) - (x.b + x.g)).slice(0, 20);
    const qv = extract && await vec(q, 'query');
    for (const x of c) {
      const f = [mu(x.b, .2, .8), mu(x.g, .3, .95)];
      if (qv) f.push(mu(S.dot(qv, await vec(x.d.key, 'passage')), .78, .92));
      const kw = x.d.mine ? words(x.d.key) : [], qw = words(q);
      const same = kw.length && kw.every(w => qw.includes(w)) && qw.every(w => kw.includes(w));
      x.f = f; x.m = same ? 1 : f.reduce((s, v, i) => s + v * W[i], 0) / f.reduce((s, _, i) => s + W[i], 0);
    }
    c.sort((x, y) => y.m - x.m || y.d.mine - x.d.mine);
    const t = c[0]; if (!t || t.m < .45) return null;
    return { text: t.d.text.slice(0, 700), src: t.d.mine ? 'تجربه' : 'درسنامه', fb: t.f,
      steps: ['نرمال‌سازی و توکن‌سازی', 'منبع: ' + t.d.title, `میزان تعلق: ${Math.round(t.m * 100)}٪ (${label(t.m)})`, qv ? 'BM25 + زیرواژه + امبدینگ' : 'BM25 + زیرواژه'] };
  }
  function concept(q) {
    const ant = mem.ant || (mem.ant = {});
    const t = q.replace(/\u200c/g, ' ').trim();
    const add = /^متضاد\s*:\s*([\s\S]+)$/.exec(t);
    if (add) {
      const ok = [];
      for (const part of add[1].split(/[،,؛\n]+/)) {
        const [a, b, more] = part.split('=').map(x => x.trim());
        if (!a || !b || more !== undefined || norm(a) === norm(b)) continue;
        for (const [x, y] of [[a, b], [b, a]]) { const k = norm(x); ant[k] = (Object.hasOwn(ant, k) ? ant[k] : []).filter(v => norm(v) !== norm(y)).concat(y); }
        ok.push(`${a} ↔ ${b}`);
      }
      if (ok.length) save();
      return { text: ok.length ? 'ثبت شد:\n' + ok.join('\n') : 'این‌طور بنویس: متضاد: شب = روز، درست = غلط', steps: ['رابطه تضاد (دوطرفه)'], src: 'مفهوم' };
    }
    const ask = /^(?:متضاد|مخالف)\s+(.+?)(?:\s+(?:چیست|چیه|چی است|چی میشود|چی می شود))?\s*[؟?]?$/.exec(t);
    if (ask) {
      const k = norm(ask[1]);
      if (Object.hasOwn(ant, k)) return { text: `متضاد «${ask[1]}»: ${ant[k].join('، ')}`, steps: ['جستجو در شبکه مفهومی'], src: 'مفهوم' };
    }
    const m = /^\s*هم\s*معنی\s*:?\s*(\S+)\s*=\s*(\S+)\s*$/.exec(q.replace(/\u200c/g, ' '));
    if (!m) return null;
    const [a] = N.tokenize(norm(m[1])), [b] = N.tokenize(norm(m[2]));
    if (!a || !b || a === b) return { text: 'این دو واژه از نظر من یکی هستند یا قابل ثبت نیستند.', steps: ['توکن‌سازی'], src: 'مفهوم' };
    syn[a] = syn[b] || b; save();
    return { text: `ثبت شد: «${m[1]}» هم‌معنی «${m[2]}» است.`, steps: ['افزودن به شبکه مفهومی'], src: 'مفهوم' };
  }
  // حافظه گفتگو: ضمیرها را با موضوع قبلی جایگزین می‌کند
  function follow(q, history) {
    const t = q.replace(/\u200c/g, ' ').trim();
    if (t.split(/\s+/).length > 6) return q;
    const prev = [...history].reverse().find(m => m.me);
    if (!prev) return q;
    const topic = (prev.q || prev.text).replace(/[؟?]/g, '').replace(/^\s*(متضاد|مخالف|کاربرد|مثال|مزایای|معایب|انواع)\s+/, '')
      .replace(/\s+(چیست|چیه|یعنی چه|را توضیح بده|رو توضیح بده|توضیح بده)\s*$/, '').trim();
    if (!topic || topic.split(/\s+/).length > 5 || /[=:]/.test(topic)) return q;
    return t.replace(/(^|\s)(متضاد|مخالف|کاربرد|مثال|مزایا|معایب|انواع)(?:ش|یش|اش)(?=\s|[؟?]|$)/, (_, s, w) => s + (w === 'مزایا' ? 'مزایای' : w) + ' ' + topic)
      .replace(/(^|\s)(آن|اون|همین|همان)(?=\s|[؟?]|$)/, (_, s) => s + topic);
  }
  // یادگیری بردار وزن از بازخورد
  function feedback(f, good) { f.forEach((v, i) => { W[i] = Math.min(3, Math.max(.2, W[i] + (good ? .2 : -.2) * (v - .5))); }); save(); }
  // تثبیت: حافظه گفتگو ← داده آموزشی با همان قالب اطلس (برای دور بعدی آموزش وزن‌ها در Colab)
  const T = ['{x} چیست؟', 'دربارهٔ {x} توضیح بده.', '{x} را ساده توضیح بده.'];
  function trainData(taught) {
    const rows = [], ant = mem.ant || {}, syns = Object.entries(syn);
    for (const t of taught || []) {
      const names = [t.q.replace(/[؟?]/g, '').trim()];
      for (const [a, b] of syns) if (norm(names[0]) === b) names.push(a);
      for (const n of names) for (const f of T) rows.push({ q: f.replace('{x}', n), a: t.a });
    }
    for (const [k, v] of Object.entries(ant)) for (const f of ['متضاد {x} چیست؟', 'مخالف {x} چیست؟']) rows.push({ q: f.replace('{x}', k), a: v.join('، ') });
    return rows.map(r => JSON.stringify(r)).join('\n');
  }
  const api = { trainData, follow, norm, search, concept, feedback, loadEmbeddings };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HYB = api;
})(typeof window !== 'undefined' ? window : globalThis);
