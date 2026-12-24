// node test-coder.js
const C = require('./coder.js'), Lib = require('./coder-lib.js'), S = require('./semantic.js'); let f = 0;
const ok = (c, m, x) => { f += !c; console.log(c ? '✓' : '✗', m, c ? '' : '→ ' + x); };
const q = 'یک وب سایت تعاملی برای فروش اثباب بازی کودکان با وب لنیز و سه بعدی در پنج قسمت و هر قسمت دارای صفحات داخلی و ایندکس دی بی بساز لنیز و تاچ و اسکرول ایبل باشه';
const r = C.solve(q);
ok(r?.art && /فروش اثباب بازی کودکان/.test(r.art.title) && /5 بخش/.test(r.text) && /indexedDB/.test(r.art.code) && /Lenis/.test(r.art.code) && /id="cv"/.test(r.art.code), 'درخواست واقعی کاربر', r?.text);
const js = code => code.match(/<script>\n([\s\S]*)\n<\/script>/)[1];
for (const x of [q, 'ماشین حساب بساز', 'اپلیکیشن لیست کار بساز', 'یک سایت شخصی بساز']) { try { new Function(js(C.solve(x).art.code)); ok(true, 'نحو کد ساخته‌شده: ' + x.slice(0, 20)); } catch (e) { ok(false, x, e.message); } }
ok(!C.solve('سایت برای "><script>alert(1)</script> بساز').art.code.includes('<script>alert'), 'فرار دادن متن کاربر');
ok(!C.solve('چطور برنامه بنویسم') && !C.solve('استراتژی برنامه نویسی') && !C.solve('ابزار سازی') && !C.solve('یک داستان علمی تخیلی بگو'), 'پیام‌های عادی دزدیده نمی‌شوند');
ok(C.solve('کد الگوریتم ژنتیک بنویس').art.lang === 'py', 'الگوریتم');
ok(C.solve('بررسی کد: function f( { var a = 1 }').text.includes('خطای نحوی'), 'بررسی کد');
const leak = "q: 'کدام درست است؟', options: ['غلط یک', 'غلط دو'], answer: 0, explain: 'نگهداری بهترین جواب‌ها.' }, pros: ['کدنویسی کوتاه', 'هزینه کم'],";
const c = S.clean(leak); ok(!/options|answer|غلط|\['|'\]/.test(c) && /پرسش: کدام/.test(c) && /مزایا: کدنویسی کوتاه/.test(c), 'کد داده به متن خوانا', c);
ok(S.clean('متن ساده: سلام') === 'متن ساده: سلام', 'متن عادی دست نمی‌خورد');
require('fs').writeFileSync('/tmp/lib.json', JSON.stringify(Lib.all.map(x => x.code)));
process.exit(f ? 1 : 0);
