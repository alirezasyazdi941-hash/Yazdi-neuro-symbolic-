/* ماژول ۱: نرمال‌سازی، واژگان و صرف فعل */
(function (root) {
  const norm = s => String(s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا').replace(/[\u064B-\u065F]/g, '')
    .replace(/\u200c(تر|ترین)(?![\u0600-\u06FF])/g, '$1').replace(/\u200c/g, ' ').replace(/(^| )(ن?می) +/g, '$1$2').replace(/ (ها|های)(?= |$|[.،؟])/g, '').replace(/ +/g, ' ').trim();
  const set = s => new Set(norm(s).split(' '));
  // بن ماضی:بن مضارع
  const STEMS = 'رفت:رو امد:ا خورد:خور خرید:خر فروخت:فروش خواند:خوان نوشت:نویس دید:بین گفت:گو کرد:کن شد:شو داد:ده گرفت:گیر زد:زن داشت:دار دانست:دان خواست:خواه اورد:اور برد:بر ساخت:ساز بارید:بار رسید:رس ماند:مان شناخت:شناس پرسید:پرس خوابید:خواب دوید:دو نشست:نشین فرستاد:فرست اموخت:اموز';
  const VERBS = new Map();   // صورت صرفی ← {lemma, neg, person}
  const END = ['م', 'ی', 'د', 'یم', 'ید', 'ند'], PAST = ['م', 'ی', '', 'یم', 'ید', 'ند'], PERF = ['ه ام', 'ه ای', 'ه است', 'ه ایم', 'ه اید', 'ه اند'];
  const add = (form, lemma, neg, person) => VERBS.has(form) || VERBS.set(form, { lemma, neg, person });
  for (const pair of norm(STEMS).split(' ')) {
    const [past, pres] = pair.split(':'), lemma = past + 'ن';
    const join = (p, s) => p && s[0] === 'ا' ? p + 'ی' + s.slice(1) : p + s;          // ب + ا ← بیا
    const glide = e => /^(گو|ا|ازما|نما)$/.test(pres) ? 'ی' + e : e;                              // رو ← روید ، گو ← گوید
    END.forEach((e, i) => { for (const [p, neg] of [['می', false], ['نمی', true], ['ب', false], ['ن', true]]) add(join(p, pres) + glide(e), lemma, neg, i); });
    PAST.forEach((e, i) => { for (const [p, neg] of [['', false], ['ن', true], ['می', false], ['نمی', true]]) add(join(p, past) + e, lemma, neg, i); });
    PERF.forEach((e, i) => { add(past + e, lemma, false, i); add(join('ن', past) + e, lemma, true, i); });
    END.forEach((e, i) => { add('خواه' + e + ' ' + past, lemma, false, i); add('نخواه' + e + ' ' + past, lemma, true, i); });
  }
  for (const [p, lemma] of [['کن', 'کردن'], ['شو', 'شدن'], ['ده', 'دادن'], ['زن', 'زدن'], ['گیر', 'گرفتن']]) END.forEach((e, i) => add(p + e, lemma, false, i));   // التزامی بی«ب»
  add('دارم', 'داشتن', false, 0);
  const api = {
    norm, VERBS,
    COPULA: set('است هست هستند باشد باشند بود بودند هستم هستی'), NCOPULA: set('نیست نیستند نباشد نباشند نبود نبودند نیستم'),
    LIGHT: set('کردن شدن دادن زدن گرفتن داشتن خواندن خوردن'),
    NONVERBAL: set('درس امتحان قبول رد کار ورزش تمرین بازی پاسخ نمره ثبت نام حاضر غایب موفق شرکت تلاش مطالعه برنده فارغ پرواز'),
    PREP: set('از به در با برای روی زیر تا'),
    ADJ: set('بزرگ کوچک خوب بد جدید قدیمی مهربان دقیق زرنگ تنبل بلند کوتاه سریع کند سالم بیمار اول دوم سوم اخر ازاد سرد گرم داغ سخت اسان سبز قرمز ابی'),
    KIN: set('برادر خواهر پدر مادر پسر دختر دوست همسر معلم استاد رئیس همکار همسایه'),
    TITLE: set('دانشجو دانشجوی اقا اقای خانم دکتر مهندس استاد'),
    NAMES: set('علی رضا حسن حسین محمد مهدی امیر سارا مینا مریم زهرا فاطمه نیما ندا سینا رضایی احمدی محمدی کریمی'),
    ADVERB: set('دیروز امروز فردا امشب دیشب همیشه هنوز'),
    PRONOUN: set('او وی ایشان'), ALL: set('هر همه تمام'), SOME: set('بعضی برخی'), NO: set('هیچ'),
    COMPARE: { 'کوچکتر': 'بزرگتر', 'کوتاهتر': 'بلندتر', 'کندتر': 'سریعتر', 'سردتر': 'گرمتر', 'جوانتر': 'پیرتر' }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaLex = api;
})(typeof window !== 'undefined' ? window : globalThis);
