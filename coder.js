/* دستیار کدنویسی (قالب‌محور و آفلاین)
   «… سایت/فروشگاه/ماشین حساب … بساز»  ← فایل کامل HTML
   «کد: مرتب‌سازی سریع»               ← الگوریتم آماده
   «بررسی کد: …»                       ← خطای نحوی و نکته‌ها
   نتیجه در کنواس باز می‌شود. این مدل زبانی نیست؛ فقط چیزهای داخل قالب‌ها را می‌سازد. */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const sites = () => node ? require('./coder-site.js') : root.CoderSite, lib = () => node ? require('./coder-lib.js') : root.CoderLib;
  const SITE = /(سایت|فروشگاه|لندینگ|صفحه[\s‌]*وب|وب[\s‌]*اپ|اپلیکیشن|ماشین[\s‌]*حساب|لیست کار|کارنامه|وبلاگ)/;
  const ASK = /(بساز|طراحی کن|بنویس|درست کن|بده|میخوام|می‌خوام|میخواهم|می‌خواهم)(?![\u0621-\u06CC])/;
  const norm = s => String(s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();

  function kind(q) {
    if (/^\s*بررسی[\s‌]*کد\s*:/.test(q)) return 'check';
    if (/^\s*کد\s*:/.test(q)) return 'code';
    if (/^\s*(ابزار|یاد|چطور|چگونه|وب:|بخوان:)/.test(q) || !ASK.test(q)) return null;
    if (SITE.test(q)) return 'site';
    return /(کد|الگوریتم|تابع|پایتون|جاوا[\s‌]*اسکریپت)/.test(q) && lib().find(q) ? 'code' : null;
  }

  /* بررسی: فقط تجزیه می‌شود، هیچ کدی اجرا نمی‌شود */
  function check(code) {
    const notes = [], isHTML = /<\w+[^>]*>/.test(code) && /<\/\w+>/.test(code), isPy = !isHTML && /^\s*(def |import |from |class \w+.*:\s*$)/m.test(code);
    const bare = code.replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""').replace(isPy ? /#.*$/gm : /\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    for (const [a, b] of ['()', '[]', '{}']) { const d = bare.split(a).length - bare.split(b).length; if (d) notes.push(`${d > 0 ? 'کم' : 'زیاد'} است: «${b}» — ${Math.abs(d)} عدد`); }
    if (isHTML) {
      for (const tag of ['div', 'span', 'section', 'ul', 'li', 'p', 'a', 'button', 'script', 'style', 'form']) {
        const d = (code.match(new RegExp(`<${tag}(?=[\\s>])`, 'gi')) || []).length - (code.match(new RegExp(`</${tag}>`, 'gi')) || []).length;
        if (d) notes.push(`تگ <${tag}> باز و بسته‌اش برابر نیست (${Math.abs(d)})`);
      }
      if (!/<!doctype/i.test(code)) notes.push('<!doctype html> ندارد');
      if (!/name=["']viewport/i.test(code)) notes.push('متای viewport ندارد؛ روی موبایل ریز می‌شود');
    } else if (isPy) {
      code.split('\n').forEach((l, i) => { if (/^\s*(if|elif|else|for|while|def|class|try|except|with)\b/.test(l) && !/:\s*(#.*)?$/.test(l) && !/[([{,\\]\s*$/.test(l) && !/:\s*\S/.test(l)) notes.push(`خط ${i + 1}: دونقطه «:» ندارد`); });
      if (/^\t/m.test(code) && /^ /m.test(code)) notes.push('تب و فاصله برای تورفتگی قاطی شده‌اند');
    } else {
      try { new Function(code); } catch (e) { if (!/import|export|await/.test(e.message)) notes.push('خطای نحوی: ' + e.message); }
      if (/[^=!<>]==[^=]/.test(bare)) notes.push('به‌جای == از === استفاده کن');
      if (/\bvar\s/.test(bare)) notes.push('به‌جای var از let یا const استفاده کن');
      if (/\beval\s*\(/.test(bare)) notes.push('eval خطرناک است');
      if (/innerHTML\s*=/.test(bare)) notes.push('اگر متن از کاربر می‌آید، innerHTML ناامن است؛ textContent بهتر است');
    }
    return { lang: isHTML ? 'html' : isPy ? 'py' : 'js', notes };
  }

  function solve(input) {
    const q = norm(input), k = kind(q);
    if (!k) return null;
    if (k === 'check') {
      const code = input.replace(/^\s*بررسی[\s‌]*کد\s*:/, '').trim(), r = check(code);
      return { text: r.notes.length ? 'این‌ها را دیدم:\n' + r.notes.map(n => '• ' + n).join('\n') : 'خطای ساختاری روشنی ندیدم. این به معنی درست‌بودن منطق برنامه نیست.', steps: ['تشخیص زبان: ' + r.lang, 'بررسی ساختار، بدون اجرای کد'], src: 'کدنویسی', art: { title: 'کد تو', lang: r.lang, code } };
    }
    if (k === 'site') return { ...sites().build(q), src: 'کدنویسی' };
    const found = lib().find(q);
    if (!found) return { text: 'این الگوریتم را در کتابخانه ندارم. موجودها:\n' + lib().names().map(n => '• ' + n).join('\n'), steps: ['جستجو در کتابخانهٔ کد'], src: 'کدنویسی' };
    return { text: `**${found.name}** (${found.lang === 'py' ? 'پایتون' : 'جاوااسکریپت'}) آماده است.\n${found.note}`, steps: ['کتابخانهٔ کد آمادهٔ آزموده'], src: 'کدنویسی', art: { title: found.name, lang: found.lang, code: found.code } };
  }
  const api = { solve, kind, check };
  if (node) module.exports = api; else root.CODER = api;
})(typeof window !== 'undefined' ? window : globalThis);
