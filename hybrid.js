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
  const canon = w => { w = norm(w); for (let n = 0; syn[w] && syn[w] !== w && n < 10; n++) w = syn[w]; return w; };
  const disp = mem.disp || (mem.disp = {});
  const show = k => disp[k] || k;
  // اعضای هم‌معنی یک واژه (خودش + همه‌ی هم‌ریشه‌ها)
  const members = x => { const c = canon(x), all = new Set([...Object.keys(syn), ...Object.values(syn), ...Object.keys(mem.ant || {}), norm(x)]); return [...all].filter(w => canon(w) === c); };
  // تضاد مستقیم + انتقال از راه هم‌معنی‌ها: x≈m ، m↔a ، a≈a' ⇒ x↔a و x↔a'
  function antonyms(x) {
    const ant = mem.ant || {}, nx = norm(x), out = new Map(), conflicts = [];
    const put = (w, via) => { if (canon(w) === canon(x)) { conflicts.push(show(w)); return; } if (!out.has(w)) out.set(w, via); };
    for (const a of ant[nx] || []) put(norm(a), null);
    for (const m of members(x)) for (const a of ant[m] || []) {
      const direct = m === nx;
      put(norm(a), direct ? null : `${show(nx)} ≈ ${show(m)} ، ${show(m)} ↔ ${a}`);
      for (const a2 of members(a)) if (a2 !== norm(a)) put(a2, `${direct ? '' : show(nx) + ' ≈ ' + show(m) + ' ، '}${show(m)} ↔ ${a} ، ${a} ≈ ${show(a2)}`);
    }
    return { list: [...out], conflicts };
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
        if (canon(a) === canon(b)) { ok.push(`⚠️ «${a}» و «${b}» هم‌معنی ثبت شده‌اند، نمی‌توانند متضاد باشند`); continue; }
        disp[norm(a)] = a; disp[norm(b)] = b;
        for (const [x, y] of [[a, b], [b, a]]) { const k = norm(x); ant[k] = (Object.hasOwn(ant, k) ? ant[k] : []).filter(v => norm(v) !== norm(y)).concat(y); }
        ok.push(`${a} ↔ ${b}`);
      }
      if (ok.length) save();
      return { text: ok.length ? 'ثبت شد:\n' + ok.join('\n') : 'این‌طور بنویس: متضاد: شب = روز، درست = غلط', steps: ['رابطه تضاد (دوطرفه)'], src: 'مفهوم' };
    }
    const ask = /^(?:متضاد|مخالف)\s+(.+?)(?:\s+(?:چیست|چیه|چی است|چی میشود|چی می شود))?\s*[؟?]?$/.exec(t);
    if (ask) {
      const r = antonyms(ask[1]), dir = r.list.filter(([, v]) => !v).map(([w]) => show(w)), inf = r.list.filter(([, v]) => v);
      if (dir.length || inf.length) return { text: (dir.length ? `متضاد «${ask[1]}»: ${dir.join('، ')}` : `متضاد مستقیم «${ask[1]}» ثبت نشده، اما:`) + (inf.length ? `\nاز راه هم‌معنی‌ها: ${inf.map(([w]) => show(w)).join('، ')}` : '') + (r.conflicts.length ? `\n⚠️ تعارض در داده: ${r.conflicts.join('، ')}` : ''),
        steps: ['جستجو در شبکه مفهومی', ...inf.map(([w, v]) => `استنتاج: ${v}`)], src: 'مفهوم' };
    }
    const m = /^\s*هم\s*معنی\s*:?\s*(\S+)\s*=\s*(\S+)\s*$/.exec(q.replace(/\u200c/g, ' '));
    if (!m) return null;
    const [a] = N.tokenize(norm(m[1])), [b] = N.tokenize(norm(m[2]));
    if (!a || !b || a === b) return { text: 'این دو واژه از نظر من یکی هستند یا قابل ثبت نیستند.', steps: ['توکن‌سازی'], src: 'مفهوم' };
    if (canon(a) === canon(b)) return { text: 'این دو از قبل هم‌معنی ثبت شده‌اند.', steps: ['شبکه مفهومی'], src: 'مفهوم' };
    const A = members(a), B = members(b);
    if (A.some(x => (mem.ant?.[x] || []).some(y => B.includes(norm(y))))) return { text: `⚠️ نمی‌شود: «${m[1]}» و «${m[2]}» (یا هم‌معنی‌هایشان) متضاد ثبت شده‌اند.`, steps: ['بررسی تعارض'], src: 'مفهوم' };
    disp[a] = m[1]; disp[b] = m[2]; const root_ = canon(b); for (const x of A) if (x !== root_) syn[x] = root_; save();
    return { text: `ثبت شد: «${m[1]}» هم‌معنی «${m[2]}» است.`, steps: ['افزودن به شبکه مفهومی'], src: 'مفهوم' };
  }
  const Scales = root.FaScales || require('./scales.js');
  const scales = Scales({ mem, norm, members, show, disp, save, concept });
  const scale = q => scales.handle(q);
  const smalltalk = q => {
    const t = norm(q).replace(/[!.،؟?]/g, '').trim();
    const say = text => ({ text, steps: ['گفتگوی روزمره'], src: 'گفتگو' });
    if (!/[\p{L}\p{N}]/u.test(t) && /\p{Extended_Pictographic}/u.test(q)) return say(/👎/.test(q) ? 'متأسفم. بگو کجایش اشتباه بود تا یاد بگیرم.' : 'ممنون 🙂');
    if (/(می ?توانی|میتونی|می تونی|میشه).*کمک/.test(t) || /^(کمک|راهنما)$/.test(t)) return say('بله. ' + (/ریاضی|گسسته|جبر|ماتریس/.test(t) && root.MATHX ? root.MATHX.help + '\n\nبرای تعریف‌ها و قضیه‌ها در ⚙︎ ← منابع، دکمه‌ی «جزوه ریاضی» یا جزوه‌ی خودت را اضافه کن.' : 'سؤالت را مشخص بپرس، یا در ⚙︎ ← منابع درس‌نامه‌ات را اضافه کن تا از روی آن جواب بدهم.'));
    if (/^(افرین|ممنون|مرسی|عالی|دمت گرم|احسنت|خوبه|عالی بود)$/.test(t)) return say('خوشحالم که خوب بود 🙂');
    return null;
  };
  // «X چیست؟» از روی آموخته‌ها (هم‌معنی، متضاد، مقیاس)
  function describe(q, taught) {
    const m = /^(\S+)\s+(?:چیست|چیه|چه چیزی (?:است|هست)|یعنی (?:چه|چی))\s*[؟?]*$/.exec(q.replace(/\u200c/g, ' ').trim());
    if (!m) return null;
    const x = m[1], nx = norm(x), lines = [];
    const same = members(x).filter(w => w !== nx).map(show), opp = antonyms(x).list.map(([w]) => show(w));
    const sc = scales.handle('مقیاس ' + x), own = (taught || []).find(t => norm(t.q.replace(/[؟?]/g, '').trim()) === nx);
    if (own) lines.push(own.a);
    for (const t of (taught || []).filter(t => t.note && norm(t.q).startsWith(nx + ' ')).slice(0, 5)) lines.push(t.a);
    if (same.length) lines.push('هم‌معنی: ' + same.join('، '));
    if (opp.length) lines.push('متضاد: ' + opp.join('، '));
    if (sc) lines.push('مقیاس: ' + sc.text);
    return lines.length ? { text: `«${x}»\n` + lines.join('\n'), steps: ['خواندن از آموخته‌های خودت'], src: 'مفهوم' } : null;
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
  const restore = o => { for (const k of ['syn', 'ant', 'disp']) { const t = mem[k] || (mem[k] = {}); for (const x of Object.keys(t)) delete t[x]; Object.assign(t, (o && o[k]) || {}); } const c = mem.cmp || (mem.cmp = []); c.splice(0, c.length, ...((o && o.cmp) || [])); save(); };
  const api = { memory: mem, save, restore, scale, smalltalk, describe, antonyms, canon, trainData, follow, norm, search, concept, feedback, loadEmbeddings };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HYB = api;
})(typeof window !== 'undefined' ? window : globalThis);
