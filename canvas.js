/* کنواس: کد و متن بلند در صفحه‌ای جدا — پیش‌نمایش، ویرایش، کپی و دانلود */
(function (root) {
  let box, area, frame, reader, art, viewTab, codeTab;
  const $ = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const FILE = { html: 'index.html', js: 'code.js', py: 'code.py', text: 'note.txt' };
  function build() {
    const btn = (text, fn) => $('button', { type: 'button', textContent: text, onclick: fn });
    const title = $('strong', { id: 'cvTitle' });
    const tabs = $('div', { className: 'cv-tabs' },
      viewTab = btn('پیش‌نمایش', () => show('view')), codeTab = btn('کد', () => show('code')),
      btn('کپی', async e => { const b = e.target; try { await navigator.clipboard.writeText(area.value); b.textContent = 'کپی شد ✓'; } catch { show('code'); area.select(); b.textContent = 'انتخاب شد'; } setTimeout(() => b.textContent = 'کپی', 1500); }),
      btn('دانلود', () => { const a = $('a', { href: URL.createObjectURL(new Blob([area.value], { type: 'text/plain;charset=utf-8' })), download: FILE[art.lang] || 'file.txt' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }));
    area = $('textarea', { spellcheck: false });
    reader = $('div', { className: 'cv-read' });
    frame = $('iframe', { title: 'پیش‌نمایش' });
    // بدون allow-same-origin: کد پیش‌نمایش به حافظه و کلیدهای این برنامه دسترسی ندارد
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals');
    box = $('section', { id: 'canvas', hidden: true }, $('div', { className: 'cv-head' }, title, btn('✕', () => { box.hidden = true; frame.srcdoc = ''; })), tabs, frame, reader, area);
    document.body.append(box);
  }
  function show(mode) {
    const view = mode === 'view', html = art.lang === 'html';
    frame.hidden = !(view && html); reader.hidden = !(view && art.lang === 'text'); area.hidden = !(frame.hidden && reader.hidden);
    area.dir = art.lang === 'text' ? 'rtl' : 'ltr';
    if (!frame.hidden) frame.srcdoc = area.value;
    if (!reader.hidden) reader.textContent = area.value;
  }
  function open(a) {
    if (!box) build();
    art = a; area.value = a.code; document.getElementById('cvTitle').textContent = a.title || 'کنواس';
    viewTab.hidden = a.lang !== 'html' && a.lang !== 'text'; codeTab.textContent = a.lang === 'text' ? 'ویرایش' : 'کد';
    box.hidden = false; show(a.lang === 'html' || a.lang === 'text' ? 'view' : 'code');
  }
  root.CANVAS = { open };
})(window);
