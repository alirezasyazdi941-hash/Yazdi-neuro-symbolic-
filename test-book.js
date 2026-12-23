// node test-book.js
const B = require('./book.js'); let f = 0;
const ok = (c, m) => { f += !c; console.log(c ? '✓' : '✗', m); };
const pages = [{ n: 1, text: 'درخت\nتعریف: گراف همبند بدون دور را درخت می‌نامند.' }, { n: 2, text: 'رابطه بازگشتی\nمثال: جواب رابطه همگن وابسته را بیابید.' }, { n: 3, text: 'ماشین حالت متناهی و زبان‌ها' }];
ok(B.search(pages, 'تعریف درخت چیست؟')[0]?.n === 1, 'تعریف درخت');
ok(B.search(pages, 'رابطه بازگشتی همگن')[0]?.n === 2, 'رابطه بازگشتی');
ok(!B.search(pages, 'پایتخت فرانسه کجاست').length, 'خارج از کتاب');
ok(B.snippet(pages[0].text, 'تعریف درخت').startsWith('تعریف'), 'برش از تعریف');
process.exit(f ? 1 : 0);
