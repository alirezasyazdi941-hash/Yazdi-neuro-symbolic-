/* مدل مدیر: دسته‌بند کوچک (بیز ساده) که روی خود گوشی در کسری از ثانیه آموزش می‌بیند و جمله‌ی آزاد را به ابزار می‌رساند */
(function (root) {
  const norm = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').toLowerCase();
  const feats = s => { const t = norm(s).replace(/\[.*\]/g, ' ماتریس ').replace(/\d+/g, ' عدد ').replace(/[؟?!.،:]/g, ' '), w = t.split(/\s+/).filter(Boolean); return [...w, ...w.flatMap(x => Array.from({ length: Math.max(0, x.length - 2) }, (_, i) => '#' + x.slice(i, i + 3)))]; };
  const SEED = {
    comb: ['از 10 نفر 3 نفر انتخاب کنیم چند حالت', 'چند راه برای انتخاب 2 تا از 5 تا', 'چند گروه 4 نفره از 9 نفر', 'انتخاب بدون ترتیب 3 از 8', 'چند حالت می شود 2 تا انتخاب کرد از 6 تا', 'چند جور می توان 4 عضو انتخاب کرد از 12 عضو'],
    perm: ['چند حالت می شود 3 نفر از 7 نفر را به ترتیب چید', 'رتبه اول تا سوم بین 8 نفر چند حالت', 'چیدن مرتب 2 کتاب از 6 کتاب', 'با ترتیب انتخاب 4 از 10'],
    gcd: ['بزرگترین عددی که 48 و 18 را می شمارد', 'بزرگترین مقسوم علیه مشترک 12 و 30', 'ب م م این دو عدد 20 50'],
    lcm: ['کوچکترین مضرب مشترک 4 و 6', 'کمترین عددی که بر 8 و 12 بخش پذیر است', 'ک م م 5 و 7'],
    mod: ['باقیمانده تقسیم 100 بر 7', 'اگر 57 را بر 5 تقسیم کنیم چقدر باقی می ماند', 'باقی مانده 91 تقسیم بر 4'],
    factor: ['عوامل اول 360 را بده', '84 را به عوامل اول تجزیه کن', 'عدد 97 اول هست یا نه'],
    det: ['دترمینان این ماتریس را بده [[1,2],[3,4]]', 'دترمینانش چیه [[2,0],[0,2]]'],
    inv: ['وارون این ماتریس را پیدا کن [[2,1],[1,1]]', 'معکوس ماتریس [[1,0],[0,1]] چی میشه'],
    rank: ['رتبه این ماتریس چند است [[1,2],[2,4]]', 'رنک ماتریس [[1,0],[0,1]]'],
    other: ['سلام خوبی', 'درخت چیست', 'علی دانشجو است', 'یک داستان بگو', 'پایتخت ایران کجاست', 'من امروز 3 تا کتاب خریدم', 'تاریخ 1405 چه شد', 'اصل لانه کبوتری را توضیح بده', 'رتبه من در کنکور 500 شد', 'ترتیب فصل های کتاب چیست']
  };
  function train(data) {
    const C = {}, V = new Set(); let total = 0;
    for (const [label, list] of Object.entries(data)) { const c = C[label] = { n: list.length, sum: 0, f: new Map() }; total += list.length; for (const s of list) for (const x of feats(s)) c.f.set(x, (c.f.get(x) || 0) + 1), c.sum++, V.add(x); }
    return text => {
      const F = feats(text).filter(x => V.has(x));
      const score = Object.entries(C).map(([l, c]) => [l, Math.log(c.n / total) + F.reduce((a, x) => a + Math.log(((c.f.get(x) || 0) + .2) / (c.sum + .2 * V.size)), 0)]).sort((a, b) => b[1] - a[1]);
      return { label: score[0][0], margin: score[0][1] - score[1][1] };
    };
  }
  let model = train(SEED);
  function learn(extra) { const d = {}; for (const k in SEED) d[k] = [...SEED[k], ...((extra || {})[k] || [])]; model = train(d); }
  const CUE = /چند|چقدر|باقی|مضرب|مقسوم|ماتریس|دترمینان|وارون|معکوس|رتبه|رنک|تجزیه|عوامل|اول/;
  // جمله‌ی آزاد ← فرمان دقیق (عددها را خودش بیرون می‌کشد، حساب با MATHX)
  function command(q) {
    const t = norm(q), M = /\[\[.*\]\]/.exec(t), n = (M ? '' : t).match(/\d+/g) || [];
    if (!CUE.test(t) || /(است|بود)\.? .*آیا/.test(t)) return null;
    const { label, margin } = model(t);
    if (margin < 1) return null;
    if (M) return { det: 'دترمینان ', inv: 'وارون ', rank: 'رتبه ' }[label] ? { det: 'دترمینان ', inv: 'وارون ', rank: 'رتبه ' }[label] + M[0] : null;
    if (n.length === 2) {
      const [a, b] = n.map(Number), hi = Math.max(a, b), lo = Math.min(a, b);
      return { comb: `ترکیب ${hi} از ${lo}`, perm: `جایگشت ${hi} از ${lo}`, gcd: `ب م م ${a} ${b}`, lcm: `ک م م ${a} ${b}`, mod: `${a} به پیمانه ${b}` }[label] || null;
    }
    return n.length === 1 && label === 'factor' ? (/اول (است|هست|ه)\b|اول هست|اول است/.test(t) ? `آیا ${n[0]} اول است` : `تجزیه ${n[0]}`) : null;
  }
  const api = { command, learn, train };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROUTER = api;
})(typeof window !== 'undefined' ? window : globalThis);
