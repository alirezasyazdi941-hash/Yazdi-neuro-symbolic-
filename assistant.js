/* دستیار: یک ورودی برای همهٔ حل‌کننده‌ها
   ۱) ریاضی دقیق  ۲) دستورهای «منطق: / به منطق: / تجزیه:»  ۳) استدلال: چند موتور جدا حل می‌کنند و نتیجه‌ها مقایسه می‌شود
   افزودن حل‌کنندهٔ تازه:  ASSISTANT.register('نام', q => پاسخ یا null) */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const get = (name, file) => node ? require(file) : root[name];
  const LOGIC = get('LOGIC', './logic-engine.js'), REASON = get('REASON', './reason.js');
  const FA = get('FaLogic', './fa-logic.js'), MATH = get('MATHX', './mathx.js');
  const CORE = get('AYLM', './engine.js'), TOKEN = get('FaToken', './fa-token.js');
  let last = null;   // برای «چرا؟»

  const engines = [];   // به ترتیب اولویت
  const register = (name, solve) => engines.push({ name, solve });
  register('منطق مرتبه‌اول', LOGIC.solve);
  register('بررسی حالت', REASON.solve);
  // تجزیه‌گر نقش «فقط اگر / مگر» را بلد نیست، پس در این جمله‌ها رأی نمی‌دهد
  register('تجزیه‌گر نقش', q => /(فقط|تنها|مگر)/.test(q) ? null : FA.solve(q));

  const LABEL = { yes: 'بله', no: 'نه', clash: 'تناقض', open: 'نمی‌شود نتیجه گرفت' };
  function verdict(text) {
    const t = String(text).replace(/\*/g, '').trim();
    if (/^بله/.test(t)) return 'yes';
    if (/^نه[.،\s]/.test(t + ' ')) return 'no';
    if (/تناقض/.test(t.split('\n')[0])) return 'clash';
    if (/^(نمی.?شود|نمی.?دانم|از (این )?مقدمه)/.test(t)) return 'open';
    return 'other';
  }
  const isArgument = q => String(q).split(/(?<=[؟?])|[.!؛\n]+/).filter(x => x.trim()).length > 1;

  function prove(q) {
    const results = [];
    for (const e of engines) { let r = null; try { r = e.solve(q); } catch {} if (r) results.push({ ...r, engine: e.name, v: verdict(r.text) }); }
    if (!results.length) return null;
    const sure = results.filter(r => ['yes', 'no', 'clash'].includes(r.v));
    const list = results.map(r => `${r.engine}: ${LABEL[r.v] || 'پاسخ توضیحی'}`);
    if (new Set(sure.map(r => r.v)).size > 1)
      return { src: 'دستیار', text: 'موتورها هم‌نظر نیستند و جواب قطعی نمی‌دهم:\n' + sure.map(r => `• ${r.engine}: ${LABEL[r.v]}`).join('\n') + '\n\nجمله‌ها را ساده‌تر و جدا از هم بنویس.', steps: list };
    const best = sure[0] || results[0];
    // در «چه کسی / چه نتیجه» رأی «نمی‌شود» موتورهایی که این نوع پرسش را بلد نیستند نمایش داده نمی‌شود
    if (best.v === 'other') return { text: best.text, src: best.src, steps: best.steps };
    const agree = sure.length, note = !sure.length ? [] : agree > 1 ? [`✓ ${agree} موتور جدا همین نتیجه را دادند`] : ['فقط یک موتور نتیجهٔ قطعی داد؛ مقدمه‌ها را بازبینی کن'];
    return { text: best.text, src: best.src, steps: [...(best.steps || []), ...note, ...list] };
  }

  function arithmetic(q) { const r = CORE.tryMath(q); return r && { ...r, src: 'ریاضی' }; }
  const argument = q => isArgument(q) && /(^|[.!؛\n؟?]\s*)(پس )?(آیا|ایا|چه کسی|چه کسانی)|نتیجه/.test(q);
  /* وقتی استدلال است ولی هیچ موتوری نفهمیده: بگو کدام جمله، نه اینکه از کتاب چیز بی‌ربط بیاوری */
  const explain = q => argument(q) ? LOGIC.solve('منطق: ' + q) : null;

  function solve(q) {
    if (/^\s*(چرا|دلیلش چیه|دلیلش چیست|توضیح بده)\s*[؟?]?\s*$/.test(q) && last)
      return { text: 'دلیل پاسخ قبلی:\n' + last.steps.map(x => '• ' + x).join('\n'), steps: ['بازخوانی آخرین اثبات'], src: last.src };
    const r = route(q);
    if (r && (r.src === 'ریاضی' || isArgument(q))) last = r; else if (!r) last = null;
    return r;
  }
  function route(q) {
    const tk = /^\s*(توکن|توکن‌ها|تحلیل دستوری)\s*:\s*([\s\S]+)$/.exec(q);
    if (tk) return { text: TOKEN.table(tk[2]), steps: ['یکدست‌سازی متن', 'جدا کردن واژه، عدد و نشانه', 'تعیین نقش و ریشه (قاعده‌محور)'], src: 'دستور زبان' };
    const math = MATH.solve(q) || arithmetic(q); if (math) return math;
    const cmd = /^\s*(به منطق|تبدیل به منطق|منطق|تجزیه(?: کن)?)\s*:\s*[\s\S]+$/.exec(q);
    if (cmd) return (!cmd[1].startsWith('تجزیه') && LOGIC.solve(q)) || FA.chat(q);
    return isArgument(q) ? prove(q) : null;
  }
  const api = { solve, explain, argument, prove, register, verdict, engines };
  if (node) module.exports = api; else root.ASSISTANT = api;
})(typeof window !== 'undefined' ? window : globalThis);
