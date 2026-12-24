(() => {
  const $ = id => document.getElementById(id);
  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('aylm.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('aylm.' + k, JSON.stringify(v)); } catch {} }
  };
  const bot = AYLM.create(KB, { load: () => ls.get('mem', null), save: v => ls.set('mem', v) });
  const learner = FaLearn({ H: HYB, bot, saveBot: () => ls.set('mem', bot.memory) });
  let chat = ls.get('chat', []), cfg = ls.get('cfg', {}), busy = false, ctx = null; // ctx: متن آخرین پیوست
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

  function bubble(m) {
    const d = document.createElement('div');
    d.className = 'msg ' + (m.me ? 'me' : 'ai rim');
    const blocks = m.me ? [] : [...m.text.matchAll(/```(\w*)\n([\s\S]*?)```/g)];
    const shown = blocks.length ? m.text.replace(/```\w*\n[\s\S]*?```/g, '⟨کد در کنواس⟩') : m.text;
    d.innerHTML = '<div class="txt">' + md(shown) + '</div>' + (m.steps ? '<details><summary>استدلال · <span class="tag">' + esc(m.src) + '</span></summary><ol>' + m.steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol></details>' : '');
    if (m.att) {
      const box = document.createElement('div'); box.className = 'atts';
      for (const x of m.att) {
        let el;
        if (x.url && x.kind !== 'image') { el = document.createElement(x.kind); el.controls = true; el.src = x.url; el.playsInline = true; }
        else if (x.thumb) { el = new Image(); el.src = x.thumb; el.alt = x.name; }
        else { el = document.createElement('span'); el.textContent = '📎 ' + x.name; }
        box.appendChild(el);
      }
      d.prepend(box);
    }
    if (m.fb) for (const [t, good] of [['👍', true], ['👎', false]]) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { HYB.feedback(m.fb, good); d.querySelectorAll('button').forEach(x => x.disabled = true); }; d.appendChild(b); }
    if (!m.me) {   // متن بلند جمع می‌شود؛ کد و متن در کنواس باز می‌شوند
      const acts = document.createElement('div'); acts.className = 'acts';
      const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => fn(b); acts.appendChild(b); };
      if (m.art) add('📄 باز کردن در کنواس', () => CANVAS.open(m.art));
      blocks.forEach(x => add('📄 کد', () => CANVAS.open({ title: 'کد', lang: x[1] === 'python' ? 'py' : x[1] || 'js', code: x[2] })));
      if (shown.length > 700) {
        const t = d.querySelector('.txt'); t.classList.add('fold');
        add('بیشتر ▾', b => { b.textContent = t.classList.toggle('fold') ? 'بیشتر ▾' : 'کمتر ▴'; });
        add('📖 خواندن', () => CANVAS.open({ title: 'متن', lang: 'text', code: m.text }));
      }
      if (acts.children.length) d.appendChild(acts);
    }
    for (const l of m.links || []) {
      if (!/^https?:\/\//.test(l.url)) continue;
      const a = document.createElement('a'); a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = '🔗 ' + l.title; a.style.cssText = 'display:block;margin-top:8px;color:inherit';
      d.appendChild(a);
    }
    for (const n of m.pages || []) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = '📄 صفحه ' + n.toLocaleString('fa');
      b.onclick = async () => {
        b.disabled = true;
        try { const i = new Image(); i.src = await BOOK.image(n); i.alt = 'صفحه ' + n; i.style.cssText = 'display:block;width:100%;margin-top:8px;border-radius:8px'; d.style.maxWidth = '100%'; b.after(i); }
        catch (e) { b.disabled = false; alert(e.message); }
      };
      d.appendChild(b);
    }
    $('log').appendChild(d); $('log').scrollTop = 1e9; return d;
  }
  function render() {
    $('log').innerHTML = chat.length ? '' : '<div class="hero"><b>سلام، چی حل کنیم؟</b>ریاضی، منطق، درس و هرچه یادم بدهی</div>';
    chat.forEach(bubble);
  }
  function mode() { $('mode').textContent = lm.ready ? (ls.get('only', false) ? 'مدل خودم' : 'مدل خودم + اطلس') : cfg.url && cfg.model ? 'موتور داخلی + ' + cfg.model : 'موتور داخلی · آفلاین'; $('mstat').textContent = lm.ready ? (lm.mini ? 'مدل کوچک داخلی ✅' : 'model.bin خودت ✅') : lm.msg || 'وصل نیست'; }

  /* ---- own model: worker + IndexedDB ---- */
  const lm = { w: null, ready: false, mini: false, msg: '', n: 0, p: {} };
  async function startMini() {
    const get = async f => { const r = await fetch(f); if (!r.ok) throw Error(f + ' ' + r.status); return r; };
    const meta = await (await get('alireza-yazdi-mini.json')).json();
    await startModel(meta, await (await get('alireza-yazdi-mini.bin')).arrayBuffer());
    lm.mini = true; mode();
  }
  const db = (mode_, fn) => new Promise((ok, no) => {
    const o = indexedDB.open('alireza-yazdi-lm', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('f');
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('f', mode_), r = fn(t.objectStore('f')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = () => no(t.error); };
  });
  function call(msg, onPartial) {
    return new Promise((ok, no) => { const id = ++lm.n; lm.p[id] = { ok, no, onPartial }; lm.w.postMessage({ ...msg, id }); });
  }
  function stopModel() { if (lm.w) lm.w.terminate(); Object.values(lm.p).forEach(x => x.no(Error('مدل متوقف شد'))); lm.w = null; lm.p = {}; lm.ready = false; lm.mini = false; }
  async function startModel(meta, buf) {
    stopModel();
    if (!meta || meta.tokenizer !== 'bpe' || !meta.tensors || !meta.config) throw Error('این model.json مال Yazdi LM نیست');
    const need = Math.max(...meta.tensors.map(t => t.dtype === 'i8' ? t.scaleOffset + 4 * t.shape[0] : t.offset + 4 * t.shape.reduce((a, b) => a * b, 1)));
    if (buf.byteLength !== need) throw Error('model.bin با model.json نمی‌خواند (ناقص است یا مال اجرای دیگری)');
    lm.w = new Worker('llm-worker.js');
    lm.w.onmessage = e => { const d = e.data, x = lm.p[d.id]; if (!x) return;
      if (d.partial !== undefined) return x.onPartial && x.onPartial(d.partial);
      delete lm.p[d.id]; d.error ? x.no(Error(d.error)) : x.ok(d); };
    lm.w.onerror = () => { stopModel(); lm.msg = 'اجرای مدل ناموفق بود'; mode(); };
    await call({ cmd: 'load', meta, buf });
    lm.ready = true; lm.msg = ''; mode();
  }
  async function ownModel(q, src, mem) {
    const el = bubble({ text: '…' }), box = el.querySelector('.txt');
    const prompt = (src ? 'منبع: ' + src + '\n' : '') + 'پرسش: ' + q + '\nپاسخ:';
    try {
      const r = await call({ cmd: 'gen', prompt, max: 140, temp: mem ? 0 : .6, mem: mem || '', lam: mem ? +ls.get('lam', .8) : 0 }, t => { box.textContent = t || '…'; $('log').scrollTop = 1e9; });
      return { text: r.text || 'مدل جوابی تولید نکرد.', src: 'مدل خودم', steps: [src ? 'بازیابی منبع از اطلس' : 'بدون منبع', 'قالب آموزش: پرسش / پاسخ', 'تولید روی همین دستگاه با model.bin'] };
    } finally { el.remove(); }
  }
  async function remote(last) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
    try {
      const h = { 'Content-Type': 'application/json' };
      if (cfg.key) h.Authorization = 'Bearer ' + cfg.key;
      const r = await fetch(cfg.url.replace(/\/+$/, '') + '/chat/completions', { method: 'POST', headers: h, signal: c.signal,
        body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: 'تو Alireza Yazdi LM هستی. فارسی، دقیق، ساختارمند و صادق جواب بده.' },
          ...(last ? chat.slice(-13, -1) : chat.slice(-12)).map(m => ({ role: m.me ? 'user' : 'assistant', content: m.text })), ...(last ? [{ role: 'user', content: last }] : [])] }) });
      if (!r.ok) throw Error('خطای ' + r.status);
      const text = (await r.json()).choices?.[0]?.message?.content;
      if (!text) throw Error('پاسخ خالی');
      return { text, src: cfg.model, steps: ['موتور داخلی جواب نداشت', 'ارسال به مدل بزرگ'] };
    } finally { clearTimeout(t); }
  }
  /* واسطهٔ خواندن صفحه فقط با اجازهٔ کاربر (یک بار پرسیده می‌شود) */
  WEB.setup({ allow: () => {
    if (ls.get('reader', false)) return true;
    const yes = confirm('این سایت اجازهٔ خواندن مستقیم نمی‌دهد.\nنشانی صفحه برای سرویس بیرونی r.jina.ai فرستاده شود تا متنش را برگرداند؟\nنشانی‌های خصوصی یا دارای رمز را نده. (در ⚙︎ می‌توانی لغو کنی)');
    if (yes) ls.set('reader', true);
    return yes;
  } });
  /* ---- کتاب ---- */
  function bookSay() { let el = null; return t => { if (!el || !el.isConnected) el = bubble({ text: t }); else el.querySelector('.txt').textContent = t; }; }
  async function fromBook(q) {
    await BOOK.ready;
    const hit = BOOK.answer(q);
    if (!hit) return null;
    const { hits, ...r } = hit;
    if (cfg.url && cfg.model) try { // مدل بزرگ: توضیح و حل، فقط بر پایه‌ی صفحه‌های پیدا شده
      const prompt = 'فقط بر پایه‌ی این صفحه‌های کتاب جواب بده، مرحله‌به‌مرحله توضیح بده و شماره‌ی صفحه را بگو. اگر جواب در آن‌ها نیست، صریح بگو.\n\n' + hits.map(h => 'صفحه ' + h.n + ':\n' + h.text.slice(0, 2500)).join('\n\n') + '\n\nپرسش: ' + q;
      const big = await remote(cfg.vision ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: await BOOK.image(hits[0].n) } }] : prompt);
      return { ...r, text: big.text, src: 'کتاب + ' + cfg.model };
    } catch (e) { r.steps.push('مدل بزرگ در دسترس نبود: ' + e.message); }
    return r;
  }
  /* ---- پیام همراه پیوست ---- */
  const vision = () => cfg.vision && cfg.url && cfg.model;
  const SOLVE = /حل|حساب|جواب|چند|محاسبه/;
  function solveText(q, text) {
    if (!q || SOLVE.test(q)) {
      const out = [];
      for (const line of text.split('\n').map(x => x.trim()).filter(x => /[0-9۰-۹]/.test(x)).slice(0, 12)) {
        let r = MATHX.solve(line);
        if (!r && /[0-9۰-۹)]\s*[-+*\/×÷^]\s*[(0-9۰-۹]/.test(line)) { const k = bot.answer(line); if (k.src === 'ریاضی') r = k; }
        if (r) out.push(line + '\n' + r.text);
      }
      if (out.length) return { text: out.join('\n\n'), src: 'ریاضی', steps: ['خواندن متن پیوست', 'محاسبه‌ی خط‌به‌خط'] };
    }
    if (/آیا/.test(text + q)) { const s = (text + ' ' + q).replace(/\n/g, ' '), r = REASON.solve(s) || NEUROSYM.solve(s); if (r && !/نتیجه نمی/.test(r.text)) return r; }
    return null;
  }
  async function sendFiles(q) {
    busy = true; $('send').disabled = true;
    if (!chat.length) $('log').innerHTML = '';
    const items = ATTACH.take(), att = [], texts = [], images = [], notes = [];
    for (const it of items) {
      const a = { kind: it.kind, name: it.file.name };
      if (it.kind === 'image') try { a.thumb = await ATTACH.dataURL(it.file, 240, .7); } catch {}
      else if (it.kind !== 'file') a.url = it.url;
      att.push(a);
    }
    const u = { me: 1, text: q, att }; bubble(u);
    chat.push({ me: 1, text: q || '(پیوست)', att: att.map(({ url, ...x }) => x) });
    const wait = bubble({ text: 'دارم می‌خوانم…' }), say = t => wait.querySelector('.txt').textContent = t;
    let r = null;
    try {
      for (const it of items) {
        try {
          if (/\.pdf$/i.test(it.file.name)) {
            say('کتاب را باز می‌کنم…');
            await BOOK.ready; await BOOK.add(it.file, bookSay());
            notes.push('«' + it.file.name + '» را دارم صفحه‌به‌صفحه می‌خوانم و روی همین گوشی نگه می‌دارم. همین حالا هم می‌توانی از صفحه‌های خوانده‌شده بپرسی.\nدستورها: وضعیت کتاب · توقف کتاب · ادامه کتاب · صفحه ۱۲۰' + (q ? '\n\nسؤالت را بعد از خوانده‌شدن چند صفحه دوباره بفرست.' : ''));
          } else if (it.kind === 'image') {
            if (vision()) images.push(await ATTACH.dataURL(it.file, 1600, .85));
            else {
              say('دارم متن تصویر را می‌خوانم… (بار اول کمی طول می‌کشد)');
              const t = await ATTACH.ocr(it.file, p => say('خواندن متن تصویر: ' + p + '٪'));
              if (t) texts.push({ name: it.file.name, text: t, image: 1 }); else notes.push('در «' + it.file.name + '» متنی پیدا نکردم.');
            }
          } else if (it.kind === 'file') {
            const t = await ATTACH.readFile(it.file);
            if (t) texts.push({ name: it.file.name, text: t }); else notes.push('«' + it.file.name + '» متنی نداشت.');
          } else notes.push('«' + it.file.name + '» را می‌توانی همین‌جا پخش کنی، ولی هنوز محتوای ویدیو و صدا را نمی‌فهمم.');
        } catch (e) { notes.push(it.file.name + ': ' + e.message); }
      }
      const all = texts.map(t => t.text).join('\n\n');
      if (all) ctx = SOURCES.make(texts.map(t => t.name).join('، '), 'عمومی', all);
      for (const t of texts.filter(t => !t.image && t.text.length > 200)) try { if (await window.keepSource(t.name, t.text)) notes.push('«' + t.name + '» در منابع ذخیره شد و بعد از بستن صفحه هم می‌ماند (حذف: ⚙︎ ← منابع).'); } catch {}
      if (images.length) {
        say('تصویر را برای ' + cfg.model + ' می‌فرستم…');
        const prompt = (q || 'این تصویر را دقیق توضیح بده.') + (all ? '\n\nمتن فایل پیوست:\n' + all.slice(0, 8000) : '');
        r = await remote([{ type: 'text', text: prompt }, ...images.map(url => ({ type: 'image_url', image_url: { url } }))]);
        r.steps = ['ارسال تصویر به مدل بینایی'];
      } else if (all) {
        r = solveText(q, all) || (q && SOURCES.within(q, ctx));
        if (!r && q && cfg.url && cfg.model) r = await remote(q + '\n\nمتن پیوست:\n' + all.slice(0, 8000));
        if (!r) {
          const head = texts.some(t => t.image) ? 'متنی که خواندم (ممکن است غلط داشته باشد):' : 'متنی که خواندم:';
          r = { text: (q ? 'جواب مطمئنی برای سؤالت در این متن پیدا نکردم.\n\n' : '') + head + '\n\n' + all.slice(0, 1500) + (all.length > 1500 ? '…' : '') + '\n\nدرباره‌اش سؤال بپرس.', src: 'پیوست', steps: ['خواندن روی همین دستگاه'] };
        }
      }
    } catch (e) { r = { text: 'نشد: ' + e.message, src: 'خطا', steps: ['پردازش پیوست'] }; }
    if (!r) r = { text: '', src: 'پیوست', steps: ['بررسی پیوست'] };
    if (notes.length) r.text = [r.text, ...notes].filter(Boolean).join('\n\n');
    wait.remove();
    const a = { text: r.text, steps: r.steps, src: r.src };
    chat.push(a); chat = chat.slice(-200); ls.set('chat', chat); bubble(a);
    busy = false; $('send').disabled = false;
  }
  async function send(q) {
    q = q.trim(); if (!q || busy) return;
    busy = true; $('send').disabled = true;
    if (!chat.length) $('log').innerHTML = '';
    const u = { me: 1, text: q }, asked = HYB.follow(q, chat); chat.push(u); bubble(u);
    const followed = asked !== q.trim().replace(/\u200c/g, ' ') && asked !== q;
    if (followed) u.q = q = asked;
    // دستورها و پیام‌های «گفتگویی» نباید در کتاب و منبع جست‌وجو شوند
    const done = m => { const a = { text: m.text, steps: m.steps, src: m.src, art: m.art }; chat.push(a); chat = chat.slice(-200); ls.set('chat', chat); bubble(a); busy = false; $('send').disabled = false; };
    const lang = CODER.solve(u.text) || FaGrammar.solve(u.text) || FaTokenizer.solve(u.text);
    if (lang) { done(lang); if (lang.art) CANVAS.open(lang.art, true); return; }
    if (/^\s*چرا\s*[؟?]?\s*$/.test(u.text)) {
      const last = chat.slice(0, -1).reverse().find(x => !x.me);
      const proof = last && ['ریاضی', 'منطق'].includes(last.src) && ASSISTANT.solve(u.text);
      return done(proof || { text: last?.steps?.length ? 'جواب قبلی این‌طور به دست آمد:\n' + last.steps.map(x => '• ' + x).join('\n') : 'جواب قبلی توضیحی ندارد. بپرس دربارهٔ چه چیزی.', steps: ['توضیح جواب قبلی'], src: 'گفتگو' });
    }
    const meta = /^\s*(قابلیت[\s\u200c]*ها(یت)?|کمک|ادامه|ادامه بده|چه کار(ی)? (می[\s\u200c]*تونی|می[\s\u200c]*توانی)( بکنی)?)\s*[؟?.!]*$/.test(u.text);
    if (!WEB.match(u.text.trim()) && !/^\s*(یاد|به ?خاطر|بخاطر|ابزار\s*بساز)/.test(q)) {
      const k = bot.answer(meta ? q.replace(/[؟?.!]/g, '').trim() : q);
      if (meta || k.src === 'قصه‌گو' || (k.src === 'دانش' && k.score === 2) || k.src === 'تجربه') {
        if (/^\s*ادامه/.test(u.text) && k.unknown) k.text = 'متنی برای ادامه در دست ندارم. بگو دربارهٔ چه چیزی بیشتر توضیح بدهم.';
        return done(k);
      }
    }
    if (WEB.match(u.text.trim())) {   // دستور اینترنتی مسیر جدا دارد
      const wait = bubble({ text: 'دارم می‌خوانم…' }), { docs, ...w } = await WEB.run(u.text.trim());
      if (docs) ctx = SOURCES.make(docs.map(d => d.name).join('، '), 'عمومی', docs.map(d => d.text).join('\n'));   // پرسش‌های بعدی از همین صفحه
      wait.remove(); chat.push(w); chat = chat.slice(-200); ls.set('chat', chat); bubble(w);
      busy = false; $('send').disabled = false; return;
    }
    let r = null;
    const command = /^\s*(یاد[\s\u200c]*بگیر|به خاطر بسپار|بخاطر بسپار|ابزار)/.test(q);
    const concept = HYB.smalltalk(q) || learner.chat(q) || ASSISTANT.solve(q) || REASON.solve(q) || HYB.concept(q) || HYB.scale(q) || HYB.describe(q, bot.memory.taught) || learner.infer(q);
    let ns = concept || command ? null : NEUROSYM.solve(q);
    if (!concept && !command && (!ns || /نتیجه نمی/.test(ns.text))) ns = FaLogic.solve(q) || ns; // تجزیه‌گر وقتی موتور ساده نتیجه نمی‌گیرد
    let exam = null;
    if (EXAM.looksLike(q)) { await BOOK.ready; exam = await EXAM.run(q, [...SOURCES.all(), ...BOOK.passages()], cfg.url && cfg.model ? remote : null); }
    const lab = await LAB.run(q);
    let routed = null;
    if (!lab && !exam && !concept && !ns && !command) { const c = ROUTER.command(q), m = c && MATHX.solve(c); if (m) routed = { ...m, steps: ['مدل مدیر این‌طور فهمید: ' + c, ...m.steps] }; }
    const proved = lab || exam || concept || ns || routed;
    const own = bot.memory.taught.some(t => !t.note && HYB.norm(t.q.replace(/[؟?]/g, '')) === HYB.norm(q.replace(/[؟?]/g, '')));
    await BOOK.ready;
    const math = proved && ['ریاضی', 'منطق'].includes(proved.src);
    // استدلال نفهمیده ← بگو کدام جمله؛ سراغ کتاب نرو
    const unclear = !proved && !command && ASSISTANT.explain(q);
    // منبعِ متنیِ خودت تمیزتر از متن اسکن است، مگر اینکه خودت «کتاب» را خواسته باشی
    const own_src = !proved && !unclear && !command && !own && !/کتاب|صفحه/.test(q) ? (ctx && SOURCES.within(q, ctx)) || SOURCES.answer(q) : null;
    const fromPdf = BOOK.command(q, bookSay()) || (!math && !unclear && !command && !own && !HYB.smalltalk(q) ? await fromBook(q) : null);
    const cited = own_src && fromPdf?.pages ? { ...own_src, pages: fromPdf.pages } : own_src;
    if (unclear) r = unclear;
    else if (fromPdf && !cited) r = fromPdf;
    else if (proved) r = proved; // logic is always decided symbolically, even in model-only mode
    else if (cited) r = cited;
    else if (lm.ready && ls.get('only', false) && !command) {
      const k = bot.answer(q), at = SKILLS.findAtlas(q);
      if (['ریاضی', 'منطق', 'تجربه', 'ترفند'].includes(k.src)) r = k; // حافظه و محاسبه بر حدس مدل مقدم است
      else if ((r = await HYB.search(q, bot.memory.taught, []).catch(() => null))) r.fb = undefined;
      else if (!at || SOURCES.isMedical(q)) r = { text: 'برای این سؤال منبعی ندارم و حدس نمی‌زنم.\nدر ⚙︎ ← منابع، متن یا PDF معتبر اضافه کن، یا بنویس: وب: ' + q, src: 'نمی‌دانم', steps: ['حافظه و منابع بررسی شد'] };
      else try { r = await ownModel(q, at.d.slice(0, 320)); } catch (e) { r = { text: 'مدل خطا داد: ' + e.message, src: 'خطا', steps: ['اجرای مدل'] }; }
    } else {
      r = bot.answer(q);
      if (!command && !['ریاضی', 'منطق', 'تجربه', 'ترفند'].includes(r.src)) { const h = await HYB.search(q, bot.memory.taught, window.CHUNKS).catch(() => null); if (h && h.src === 'درسنامه' && lm.ready) { try { const w = await ownModel(q, h.text.slice(0, 320), h.text); if (w.text && !/^مدل جوابی/.test(w.text)) h.text = w.text, h.src = 'مدل خودم + حافظه', h.steps = [...h.steps, 'رمزگشایی تقویت‌شده با حافظه (λ=' + ls.get('lam', .8) + ')']; } catch {} } if (h) r = h; }
          }
    if (r.unknown && !lm.ready && cfg.url && cfg.model) {
      const w = bubble({ text: 'دارم فکر می‌کنم…' });
      try { r = await remote(); } catch (e) { r = { text: 'به مدل بزرگ وصل نشدم (' + e.message + '). آدرس، کلید یا اینترنت را چک کن.', src: 'خطا', steps: ['درخواست ناموفق'] }; }
      w.remove();
    }
    const a = { text: r.text, steps: followed ? ['حافظه گفتگو: ' + q, ...(r.steps || [])] : r.steps, src: r.src, fb: r.fb, pages: r.pages };
    chat.push(a); chat = chat.slice(-200); ls.set('chat', chat); bubble(a);
    busy = false; $('send').disabled = false;
  }
  const grow = () => { const t = $('inp'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  $('form').onsubmit = e => { e.preventDefault(); if (busy) return; const v = $('inp').value; $('inp').value = ''; grow(); ATTACH.has() ? sendFiles(v.trim()) : send(v); };
  $('inp').oninput = grow;
  $('inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('form').requestSubmit(); } };
  /* دکمه‌های ریاضی و منطق: نمونه را در کادر می‌گذارند تا عددها را عوض کنی */
  const tools = {
    '➗ ریاضی': [['ترکیب', 'ترکیب 10 از 3'], ['جایگشت', 'جایگشت 5 از 2'], ['ب‌م‌م', 'ب م م 48 18'], ['پیمانه', '17 به پیمانه 5'], ['تجزیه', 'تجزیه 360'], ['جدول درستی', 'جدول درستی p -> q'], ['مجموعه', 'اشتراک {1,2,3} و {2,3,4}'], ['دترمینان', 'دترمینان [[1,2],[3,4]]'], ['وارون', 'وارون [[2,1],[1,1]]'], ['دستگاه', 'حل دستگاه 2x+y=5; x-y=1'], ['حساب', '(12+8)*3']],
    '✍️ دستور زبان': [['نقش کلمه‌ها', 'دستور: علی کتاب را در کتابخانه خواند'], ['ویرایش متن', 'ویرایش: من كتاب ها را می خوانند ,خیلی خوب است'], ['توکن', 'توکن: علی کتاب‌هایش را نخرید'], ['پاکسازی PDF', 'پاکسازی: ']],
    '💻 کدنویسی': [['سایت', 'یک سایت فرش فروشی لنیز بساز'], ['WebGL', 'کد: وب جی ال مکعب'], ['Angular', 'کد: انگولار لیست کار'], ['Vite', 'کد: ویت لیست کار'], ['پایتون', 'کد: پایتون لیست کار'], ['CSS', 'کد: سی اس اس گرید'], ['JS', 'کد: جاوااسکریپت رویداد'], ['Wasm', 'کد: وب اسمبلی'], ['الگوریتم', 'کد: الگوریتم ژنتیک'], ['رفع خطا', 'رفع خطا: ']],
    '🧠 منطق': [['اثبات', 'هر انسان فانی است. سقراط انسان است. آیا سقراط فانی است؟'], ['شرط', 'اگر باران ببارد، زمین خیس است. زمین خیس نیست. آیا باران می‌بارد؟'], ['چه کسی', 'هر انسان فانی است. سقراط انسان است. چه کسی فانی است؟'], ['نتیجه‌گیری', 'علی مهندس است. هر مهندسی دقیق است. چه نتیجه‌ای می‌گیریم؟'], ['ترجمه به منطق', 'به منطق: هر گربه‌ای که سیاه است شیطان است'], ['توکن‌ها', 'توکن: علی کتاب‌هایش را نخرید']]
  };
  const chip = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; return b; };
  function showChips(open) {
    const box = $('chips'); box.textContent = '';
    if (open) {
      box.appendChild(chip('✕ بستن', () => showChips()));
      tools[open].forEach(([l, sample]) => box.appendChild(chip(l, () => { $('inp').value = sample; grow(); $('inp').focus(); })));
      return;
    }
    Object.keys(tools).forEach(k => box.appendChild(chip(k, () => showChips(k))));
    box.appendChild(chip('🌐 اینترنت', () => { $('inp').value = 'وب: '; grow(); $('inp').focus(); }));
    [['🗺 اطلس', 'ترنسفورمر چیست'], ['📖 داستان', 'یک داستان علمی تخیلی بگو'], ['▶️ ادامه', 'ادامه'], ['🛠 ابزارساز', 'ابزار سازی'], ['💻 برنامه‌نویسی', 'استراتژی برنامه نویسی'], ['📅 تاریخ', 'امروز چندمه'], ['🌫 فازی', 'منطق فازی چیست'], ['📚 مطالعه', 'چطور درس بخوانم'], ['✨ قابلیت‌ها', 'قابلیت ها']]
      .forEach(([l, q]) => box.appendChild(chip(l, () => send(q))));
  }
  showChips();
  $('emb').onclick = async () => { const b = $('emb'); b.disabled = true; try { await HYB.loadEmbeddings(p => p.progress && (b.textContent = Math.round(p.progress) + '٪')); b.textContent = 'امبدینگ فعال ✅'; } catch { b.disabled = false; b.textContent = 'ناموفق، دوباره'; } };
  $('lam').value = ls.get('lam', .8); $('lam').onchange = () => ls.set('lam', +$('lam').value);
  $('exptrain').onclick = () => { const t = HYB.trainData(bot.memory.taught); if (!t) return alert('هنوز چیزی یاد نداده‌اید.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/jsonl' })); a.download = 'my-taught-train.jsonl'; a.click(); };
  $('new').onclick = () => { if (busy || (chat.length && !confirm('گفتگو پاک شود؟'))) return; chat = []; ctx = null; ls.set('chat', chat); SKILLS.resetStory(); render(); };
  const count = () => $('count').textContent = learner.list().length + ' مورد';
  const editor = FaEditor(learner, count);
  $('gear').onclick = () => { $('reader').checked = ls.get('reader', false); ['url', 'key', 'model'].forEach(k => $(k).value = cfg[k] || ''); $('vision').checked = !!cfg.vision; editor.open(); count(); bookStat(); $('dlg').showModal(); };
  const bookStat = () => BOOK.ready.then(() => { $('bstat').textContent = BOOK.status(); $('bdel').disabled = !BOOK.has(); });
  $('bdel').onclick = async () => { if (!confirm('کتاب و متن خوانده‌شده‌ی آن حذف شود؟')) return; try { await BOOK.remove(); } catch { alert('حذف نشد؛ دوباره امتحان کن'); } bookStat(); };
  $('close').onclick = () => $('dlg').close();
  $('ok').onclick = () => {
    const u = $('url').value.trim();
    if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u)) return alert('آدرس باید با https:// شروع شود');
    cfg = { url: u, key: $('key').value.trim(), model: $('model').value.trim(), vision: $('vision').checked }; ls.set('cfg', cfg); mode(); $('dlg').close();
  };
  $('exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...bot.memory, hyb: HYB.memory }, null, 2)], { type: 'application/json' })); a.download = 'alireza-yazdi-lm-memory.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('imp').onchange = async e => { try { const o = JSON.parse(await e.target.files[0].text()); bot.importMemory(o); if (o.hyb) HYB.restore(o.hyb); editor.open(); count(); } catch { alert('این فایل پشتیبان معتبر نیست'); } e.target.value = ''; };
  $('wipe').onclick = () => { if (confirm('همه چیزهایی که یادش داده‌ای پاک شود؟')) { bot.clear(); HYB.restore({}); editor.open(); count(); } };
  $('mfile').onchange = async e => {
    const fs = [...e.target.files], j = fs.find(f => /\.json$/i.test(f.name)), b = fs.find(f => /\.bin$/i.test(f.name));
    e.target.value = '';
    if (!j || !b) return alert('هر دو فایل را با هم انتخاب کن: model.bin و model.json');
    lm.msg = 'در حال بارگذاری…'; $('mstat').textContent = lm.msg;
    try {
      const meta = JSON.parse(await j.text()), buf = await b.arrayBuffer();
      await startModel(meta, buf);
    } catch (x) { stopModel(); lm.msg = ''; mode(); startMini().catch(() => {}); return alert(x.message); }
    try { await db('readwrite', s => s.put({ json: j, bin: b }, 'model')); } catch { alert('مدل وصل شد، ولی مرورگر اجازه ذخیره‌اش را نداد؛ دفعه بعد دوباره انتخابش کن.'); }
  };
  $('mdel').onclick = async () => { if (!confirm('مدل از این گوشی حذف شود؟')) return; stopModel(); try { await db('readwrite', s => s.delete('model')); } catch {} mode(); startMini().catch(() => {}); };
  $('reader').checked = ls.get('reader', false);
  $('reader').onchange = e => ls.set('reader', e.target.checked);
  $('only').checked = ls.get('only', false);
  $('only').onchange = e => { ls.set('only', e.target.checked); mode(); };
  for (const x of [...bot.memory.taught]) {
    if (/^با\s+\S+\s+هم[\s\u200c]*معنی\s+و\s+متضاد\s+\S+\s+است$/.test(x.a) && HYB.scale(x.q + ' ' + x.a)) { bot.memory.taught.splice(bot.memory.taught.indexOf(x), 1); ls.set('mem', bot.memory); }
  }
  render(); mode();
  (async () => {
    try { const v = await db('readonly', s => s.get('model')); if (v) return await startModel(JSON.parse(await v.json.text()), await v.bin.arrayBuffer()); } catch { stopModel(); }
    try { await startMini(); } catch { lm.msg = 'فایل‌های مدل پیدا نشد'; mode(); }
  })();
})();
