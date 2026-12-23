/* منابع: متن / PDF / JSON ← تکه‌ها ← جست‌وجوی معنایی سبک ← نقل از منبع */
(function (root) {
  const S = root.FaSearch || require('./bm25.js'), H = root.HYB || require('./hybrid.js');
  const STOP = new Set('از به با در را که و یا این ان است هست چیست چیه چی چه برای من تو یک رو بگو لطفا درباره مورد یعنی توضیح بده ها های چطور چگونه ایا میشود کنم کن شود دارد تعریف'.split(' '));
  const stem = w => H.canon(w.replace(/(ترین|تر|هایی|های|ها)$/, '') || w);
  const tok = s => H.norm(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(w => w && !STOP.has(w)).map(stem);
  const gram = w => { const p = `_${w}_`, g = []; for (let i = 0; i < p.length - 2; i++) g.push(p.slice(i, i + 3)); return g; };
  const like = (a, b) => { if (a === b) return true; if (a.length < 4 || b.length < 4) return false; const A = gram(a), B = new Set(gram(b)); return 2 * A.filter(x => B.has(x)).length / (A.length + B.size) >= .65; };
  const MED = /دارو|درمان|بیمار|دوز|قرص|تزریق|مصرف|تشخیص|علائم|پزشک|عفونت|فشار خون|قند خون|دیابت|سرماخوردگی|سردرد|تب /;
  let docs = [], index = null;
  function chunk(text) {
    const out = []; let cur = '';
    for (const p of text.split(/\n{2,}|(?<=[.!؟?])\s+|\n/).map(x => x.trim()).filter(Boolean)) {
      if (cur && cur.length + p.length > 550) out.push(cur), cur = '';
      cur += (cur ? ' ' : '') + p;
      while (cur.length > 900) out.push(cur.slice(0, 700)), cur = cur.slice(600);
    }
    if (cur) out.push(cur);
    return out;
  }
  function parseJSON(t) {
    let o; try { o = JSON.parse(t); } catch { o = t.split('\n').filter(x => x.trim()).map(x => JSON.parse(x)); }
    const out = [], walk = x => {
      if (typeof x === 'string') out.push(x);
      else if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') {
        const q = x.q || x.question || x.title || x.name, a = x.a || x.answer || x.text || x.content;
        if (typeof a === 'string') out.push(q ? q + ': ' + a : a); else Object.entries(x).forEach(([k, v]) => typeof v === 'string' ? out.push(k + ': ' + v) : walk(v));
      }
    };
    walk(o); return out;
  }
  const make = (name, cat, text, json) => ({ id: Date.now() + '' + Math.random(), name, cat, chunks: json ? parseJSON(text).flatMap(chunk) : chunk(text) });
  function set(list) { docs = list; index = null; }
  function answer(q) {
    const words = [...new Set(tok(q))]; if (!words.length || !docs.length) return null;
    if (!index) { const all = docs.flatMap(d => d.chunks.map(c => ({ d, c }))); index = { all, bm: new S.BM25(all.map(x => x.c), tok), w: all.map(x => new Set(tok(x.c))) }; }
    const bm = index.bm.scores(q);
    const hits = index.all.map((x, i) => {
      const n = words.filter(w => index.w[i].has(w) || [...index.w[i]].some(u => like(w, u))).length;
      return { ...x, cover: n / words.length, score: n / words.length + bm[i] / (bm[i] + 6) };
    }).filter(x => x.cover >= .6).sort((a, b) => b.score - a.score).slice(0, 2);
    if (!hits.length) return null;
    const med = hits.some(h => h.d.cat === 'پزشکی') || MED.test(q);
    let text = hits.map(h => `${h.c.slice(0, 700)}\n— منبع: ${h.d.name}`).join('\n\n');
    let logic = null;
    if (!med && /^\s*آیا /.test(q) && root.REASON) logic = root.REASON.solve(hits[0].c.replace(/\.?\s*$/, '. ') + q);
    if (logic) text = logic.text + '\n\n' + text;
    if (med) text += '\n\n⚠️ این فقط نقل از منبع است، نه تشخیص یا نسخه. درستی منبع را بررسی نکرده‌ام. برای دارو و دوز با پزشک یا داروساز مشورت کنید؛ در وضعیت اورژانسی با ۱۱۵ تماس بگیرید.';
    return { text, src: 'منبع', steps: ['تشخیص کلمات، هم‌معنی‌ها و شباهت نوشتاری', `پوشش کلمات پرسش: ${Math.round(hits[0].cover * 100)}٪`, ...(logic ? logic.steps : [])] };
  }
  function within(q, doc) { const keep = docs; set([doc]); try { return answer(q); } finally { set(keep); } }
  const all = () => docs.flatMap(d => d.chunks.map(text => ({ name: d.name, text })));
  const api = { all, within, make, set, answer, chunk, parseJSON, isMedical: q => MED.test(q) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SOURCES = api;
})(typeof window !== 'undefined' ? window : globalThis);
