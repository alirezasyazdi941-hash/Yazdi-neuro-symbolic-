/* پیوست‌ها: انتخاب، پیش‌نمایش، خواندن فایل و متنِ داخل تصویر (OCR) */
(() => {
  const $ = id => document.getElementById(id);
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let items = [], worker = null, onProgress = null;

  const kindOf = f => f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : 'file';
  const ICON = { video: '🎬', audio: '🎵', file: '📄' };

  function draw() {
    const tray = $('tray'); tray.textContent = ''; tray.hidden = !items.length;
    items.forEach(it => {
      const d = document.createElement('div'), x = document.createElement('button');
      d.className = 'att';
      if (it.kind === 'image') { const i = new Image(); i.src = it.url; i.alt = it.file.name; d.appendChild(i); }
      else d.textContent = ICON[it.kind] + ' ' + it.file.name;
      x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'حذف ' + it.file.name);
      x.onclick = () => { URL.revokeObjectURL(it.url); items = items.filter(y => y !== it); draw(); };
      d.appendChild(x); tray.appendChild(d);
    });
  }
  function add(files) {
    for (const file of files) {
      if (items.length >= 4) { alert('حداکثر ۴ پیوست در هر پیام'); break; }
      const cap = /\.pdf$/i.test(file.name) ? 80 : 20;
      if (file.size > cap * 1e6) { alert(file.name + ': بزرگ‌تر از ' + cap + ' مگابایت است'); continue; }
      items.push({ file, kind: kindOf(file), url: URL.createObjectURL(file) });
    }
    draw();
  }
  async function canvas(file, max) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      img.src = url; await img.decode().catch(() => { throw Error('این قالب تصویر باز نشد'); });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  const dataURL = async (file, max, q) => (await canvas(file, max)).toDataURL('image/jpeg', q);

  /* خاکستری؛ اگر زمینه تیره باشد (اسکرین‌شات حالت شب) وارونه می‌شود */
  function clean(c) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) sum += p[i] = .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2];
    const dark = sum / (p.length / 4) < 110;
    for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = dark ? 255 - p[i] : p[i];
    g.putImageData(d, 0, 0); return c;
  }
  const loadTess = () => window.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = TESS;
    s.onload = ok; s.onerror = () => { s.remove(); no(Error('ابزار خواندن تصویر دانلود نشد؛ اینترنت یا VPN را بررسی کن')); };
    document.head.appendChild(s);
  });
  async function ocr(file, progress) {
    await loadTess(); onProgress = progress;
    if (!worker) worker = Tesseract.createWorker(['fas', 'eng'], 1, { logger: m => m.status === 'recognizing text' && onProgress && onProgress(Math.round(m.progress * 100)) })
      .catch(e => { worker = null; throw Error('داده‌ی زبان دانلود نشد (' + (e.message || e) + ')'); });
    const r = await (await worker).recognize(clean(await canvas(file, 2200)));
    return r.data.text.replace(/[\u200e\u200f]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function readFile(file) {
    if (/\.pdf$/i.test(file.name)) return (await SOURCES.pdfText(file)).trim();
    let t = await file.text();
    if (/\.html?$/i.test(file.name)) t = SOURCES.htmlText(t);
    if (/\u0000/.test(t.slice(0, 2000))) throw Error('این نوع فایل متنی نیست و خوانده نمی‌شود');
    return t.trim();
  }

  $('plus').onclick = () => { const m = $('menu'); m.hidden = !m.hidden; $('plus').setAttribute('aria-expanded', !m.hidden); };
  const closeMenu = () => { $('menu').hidden = true; $('plus').setAttribute('aria-expanded', 'false'); };
  $('menu').querySelectorAll('input').forEach(i => i.onchange = () => { add([...i.files]); i.value = ''; closeMenu(); });
  document.addEventListener('click', e => { if (!e.target.closest('#menu,#plus')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  $('inp').addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); add(f); } });

  window.ATTACH = {
    has: () => !!items.length,
    take() { const out = items; items = []; draw(); return out; },
    ocr, readFile, dataURL
  };
})();
