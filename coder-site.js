/* سازندهٔ سایت: از درخواست فارسی، یک فایل HTML کامل و مستقل */
(function (root) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NUM = { دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8 };
  const digits = s => s.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

  function spec(q) {
    const s = digits(q.replace(/\u200c/g, ' '));
    const n = /(دو|سه|چهار|پنج|شش|هفت|هشت|\d)\s*(قسمت|بخش)/.exec(s);
    const toys = /(اسباب|اثباب)\s*بازی/.test(s), shop = toys || /فروش|فروشگاه/.test(s);
    const about = /برای\s+(.+?)(?=\s+(?:با|که|و سه|در \S+ (?:قسمت|بخش)|دارای|بساز|طراحی)(?=\s|$)|[.،]|$)/.exec(s);
    const topic = about ? about[1] : toys ? 'فروش اسباب‌بازی' : /ماشین حساب/.test(s) ? 'ماشین حساب' : /لیست کار/.test(s) ? 'لیست کارها' : shop ? 'فروشگاه' : 'سایت من';
    const count = Math.max(2, Math.min(8, n ? NUM[n[1]] || +n[1] : 4));
    return { topic, count, toys, shop, app: /ماشین حساب/.test(s) ? 'calc' : /لیست کار/.test(s) ? 'todo' : null,
      three: /سه بعدی|3d|webgl|وب (جی ال|لنیز)/i.test(s), lenis: /لنیز|lenis/i.test(s), db: /دی بی|indexed|پایگاه داده|دیتابیس/i.test(s) };
  }
  function sections(p) {
    const pool = p.toys ? [['خانه', 'تازه‌ها', 'پرفروش‌ها'], ['عروسک‌ها', 'خرس پشمالو', 'عروسک پارچه‌ای'], ['ساختنی‌ها', 'مکعب رنگی', 'قطار چوبی'], ['فکری و آموزشی', 'پازل حیوانات', 'شطرنج کودک'], ['ماشین‌ها', 'ماشین مسابقه', 'کامیون'], ['ورزشی', 'توپ نرم', 'سه‌چرخه'], ['هنری', 'مدادرنگی', 'خمیر بازی'], ['موسیقی', 'بلز', 'طبل']]
      : p.shop ? [['خانه', 'تازه‌ها', 'پرفروش‌ها'], ['محصولات', 'محصول الف', 'محصول ب'], ['پیشنهادها', 'بسته ویژه', 'تخفیف هفته'], ['خدمات', 'ارسال', 'ضمانت'], ['درباره ما', 'داستان ما', 'تماس'], ['راهنما', 'خرید', 'پرسش‌ها'], ['مقاله‌ها', 'نکته اول', 'نکته دوم'], ['همکاری', 'شرایط', 'فرم']]
        : [['خانه', 'معرفی', 'تازه‌ها'], ['خدمات', 'خدمت اول', 'خدمت دوم'], ['نمونه کارها', 'نمونه اول', 'نمونه دوم'], ['درباره', 'داستان', 'تیم'], ['تماس', 'نشانی', 'پیام'], ['مقاله‌ها', 'یک', 'دو'], ['پرسش‌ها', 'عمومی', 'فنی'], ['گالری', 'عکس‌ها', 'ویدیوها']];
    return pool.slice(0, p.count);
  }
  const BASE = 'body{margin:0;font:16px/1.9 system-ui,Tahoma,sans-serif;background:#fff7ed;color:#1f2937}*{box-sizing:border-box}button,input{font:inherit;min-height:44px;border-radius:12px;border:1px solid #0002;padding:0 14px}button{background:#7c3aed;color:#fff;cursor:pointer}';
  const page = (title, css, body, js) => `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>${BASE}${css}</style>
</head>
<body>
${body}
<script>
${js}
</script>
</body>
</html>
`;
  const calc = () => page('ماشین حساب', 'main{max-width:340px;margin:24px auto;padding:12px}#d{width:100%;direction:ltr;font-size:28px;margin-bottom:8px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;direction:ltr}',
    '<main><input id="d" readonly aria-label="نمایش"><div class="g" id="g"></div></main>',
    `const d=document.getElementById('d');
function calc(s){const t=s.match(/\\d+\\.?\\d*|[-+*/]/g)||[];let i=0;
const num=()=>t[i]==='-'?(i++,-num()):Number(t[i++]);
const mul=()=>{let v=num();while(t[i]==='*'||t[i]==='/'){const o=t[i++],n=num();v=o==='*'?v*n:v/n}return v};
let v=mul();while(t[i]==='+'||t[i]==='-'){const o=t[i++],n=mul();v=o==='+'?v+n:v-n}return v}
'7 8 9 / 4 5 6 * 1 2 3 - 0 . = + C'.split(' ').forEach(k=>{const b=document.createElement('button');b.textContent=k;b.onclick=()=>{if(k==='C')d.value='';else if(k==='='){const r=calc(d.value);d.value=Number.isFinite(r)?+r.toFixed(10):'خطا'}else d.value+=k};g.appendChild(b)});`);
  const todo = () => page('لیست کارها', 'main{max-width:480px;margin:24px auto;padding:12px}form{display:flex;gap:8px}input{flex:1;min-width:0}li{display:flex;gap:8px;align-items:center;margin:8px 0}li span{flex:1}.done{text-decoration:line-through;opacity:.5}',
    '<main><h1>لیست کارها</h1><form id="f"><input id="t" placeholder="کار تازه" required><button>افزودن</button></form><ul id="l"></ul></main>',
    `let a=[];try{a=JSON.parse(localStorage.todo||'[]')}catch(e){}
function draw(){try{localStorage.todo=JSON.stringify(a)}catch(e){}l.textContent='';a.forEach((x,i)=>{const li=document.createElement('li'),s=document.createElement('span'),b=document.createElement('button');s.textContent=x.t;s.className=x.d?'done':'';s.onclick=()=>{x.d=!x.d;draw()};b.textContent='حذف';b.onclick=()=>{a.splice(i,1);draw()};li.append(s,b);l.appendChild(li)})}
f.onsubmit=e=>{e.preventDefault();a.push({t:t.value,d:false});t.value='';draw()};draw();`);

  function website(p) {
    const S = sections(p).map(([name, ...pages]) => ({ name, pages }));
    const css = `html{scroll-behavior:smooth}header{position:sticky;top:0;background:#fff;box-shadow:0 2px 12px #0001;z-index:2;padding:8px 12px}
nav{display:flex;gap:8px;overflow-x:auto;touch-action:pan-x}nav a,.card a{text-decoration:none;color:inherit;padding:8px 14px;border-radius:99px;background:#f3f4f6;white-space:nowrap}nav a.on{background:#7c3aed;color:#fff}
main{max-width:900px;margin:auto;padding:16px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.card{background:#fff;border-radius:20px;padding:18px;box-shadow:0 8px 24px #0001;transition:transform .15s;transform-style:preserve-3d;text-align:center}.card .e{font-size:64px}
#cv{width:100%;height:240px;display:block;touch-action:pan-y;cursor:grab}`;
    const body = `<header><strong>${esc(p.topic)}</strong><nav id="nav"></nav></header>\n<main>${p.three ? '<canvas id="cv" aria-label="مکعب سه‌بعدی؛ با کشیدن بچرخان"></canvas>' : ''}<div id="view"></div></main>`;
    const data = JSON.stringify(S).replace(/</g, '\\u003c');
    const js = `const SITE=${data}, SHOP=${p.shop}, EMOJI=['🧸','🧩','🚂','🎨','⚽','🎲','🪁','🥁'];
let cart=[], db=null;
/* پایگاه داده: اگر IndexedDB در دسترس نباشد (مثلاً در پیش‌نمایش)، در حافظه می‌ماند */
function openDB(){return new Promise(ok=>{try{const r=indexedDB.open('site-db',1);r.onupgradeneeded=()=>r.result.createObjectStore('cart',{autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null)}catch(e){ok(null)}})}
function loadCart(){return new Promise(ok=>{if(!db)return ok(cart);const r=db.transaction('cart').objectStore('cart').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>ok([])})}
async function addCart(item){if(db)db.transaction('cart','readwrite').objectStore('cart').add(item).transaction.oncomplete=draw;else{cart.push(item);draw()}}
function clearCart(){if(db)db.transaction('cart','readwrite').objectStore('cart').clear().transaction.oncomplete=draw;else{cart=[];draw()}}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const link=(text,to,cls)=>{const a=el('a',text,cls);a.href='#'+to;a.onclick=e=>{e.preventDefault();go(to)};return a};
let path='0';
function go(to){path=to;try{history.replaceState(null,'','#'+to)}catch(e){}draw();scrollTo(0,0)}
function card(title,i){const c=el('article','','card');c.append(el('div',EMOJI[i%EMOJI.length],'e'),el('h3',title));
 c.onpointermove=e=>{const r=c.getBoundingClientRect();c.style.transform='perspective(600px) rotateY('+((e.clientX-r.left)/r.width-.5)*14+'deg) rotateX('+(.5-(e.clientY-r.top)/r.height)*14+'deg)'};c.onpointerleave=c.onpointercancel=()=>c.style.transform='';return c}
let turn=0;
async function draw(){const mine=++turn,items=await loadCart();if(mine!==turn)return;
 const [s,q]=path.split('/').map(Number),sec=SITE[s]||SITE[0];
 nav.textContent='';SITE.forEach((x,i)=>nav.appendChild(link(x.name,String(i),i===s?'on':'')));if(SHOP)nav.appendChild(link('🛒 '+items.length,'cart',path==='cart'?'on':''));
 view.textContent='';
 if(path==='cart'){view.appendChild(el('h1','سبد خرید'));items.forEach(x=>view.appendChild(el('p',x)));if(!items.length)view.appendChild(el('p','سبد خالی است.'));else{const b=el('button','خالی کردن');b.onclick=clearCart;view.appendChild(b)}return}
 if(Number.isNaN(q)||q===undefined){view.appendChild(el('h1',sec.name));const g=el('div','','grid');sec.pages.forEach((n,i)=>{const c=card(n,s*2+i);c.appendChild(link('دیدن صفحه',s+'/'+i));g.appendChild(c)});view.appendChild(g)}
 else{view.append(link('← '+sec.name,String(s)),el('h1',sec.pages[q]),card(sec.pages[q],s*2+q),el('p','متن معرفی «'+sec.pages[q]+'» را اینجا بنویس.'));if(SHOP){const b=el('button','افزودن به سبد');b.onclick=()=>addCart(sec.pages[q]);view.appendChild(b)}}}
${p.db || p.shop ? 'openDB().then(d=>{db=d;draw()});' : ''}
draw();
${p.three ? `/* مکعب سه‌بعدی بدون کتابخانه؛ با انگشت می‌چرخد */
const x2=cv.getContext('2d');let ax=.5,ay=.6,px=null,py=0;
const V=[];for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])V.push([x,y,z]);
const F=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],C=['#f87171','#fbbf24','#34d399','#60a5fa','#a78bfa','#f472b6'];
function frame(){const w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==w){cv.width=w;cv.height=h}x2.clearRect(0,0,w,h);if(px===null)ay+=.01;
 const P=V.map(([x,y,z])=>{let X=x*Math.cos(ay)+z*Math.sin(ay),Z=z*Math.cos(ay)-x*Math.sin(ay),Y=y*Math.cos(ax)-Z*Math.sin(ax);Z=y*Math.sin(ax)+Z*Math.cos(ax);const k=260/(Z+4.5);return[w/2+X*k,h/2+Y*k,Z]});
 F.map((f,i)=>[f,i,f.reduce((t,v)=>t+P[v][2],0)]).sort((a,b)=>b[2]-a[2]).forEach(([f,i])=>{x2.beginPath();f.forEach((v,n)=>n?x2.lineTo(P[v][0],P[v][1]):x2.moveTo(P[v][0],P[v][1]));x2.closePath();x2.fillStyle=C[i];x2.fill();x2.stroke()});requestAnimationFrame(frame)}
cv.onpointerdown=e=>{px=e.clientX;py=e.clientY};onpointerup=onpointercancel=()=>px=null;
onpointermove=e=>{if(px!==null){ay+=(e.clientX-px)*.01;ax+=(e.clientY-py)*.01;px=e.clientX;py=e.clientY}};frame();` : ''}
${p.lenis ? `/* اسکرول نرم Lenis؛ اگر بارگذاری نشود، اسکرول عادی کار می‌کند */
const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js';sc.onload=()=>{const l=new Lenis();const raf=t=>{l.raf(t);requestAnimationFrame(raf)};requestAnimationFrame(raf)};document.head.appendChild(sc);` : ''}`;
    return { code: page(p.topic, css, body, js), S };
  }

  function build(q) {
    const p = spec(q);
    if (p.app) return { text: `**${p.topic}** ساخته شد.`, steps: ['تشخیص نوع برنامه', 'ساخت از قالب'], art: { title: p.topic, lang: 'html', code: p.app === 'calc' ? calc() : todo() } };
    const { code, S } = website(p);
    const has = [`${S.length} بخش: ${S.map(x => x.name).join('، ')}`, 'هر بخش صفحه‌های داخلی دارد', p.shop && 'سبد خرید', (p.db || p.shop) && 'ذخیرهٔ سبد در IndexedDB', p.three && 'مکعب و کارت‌های سه‌بعدی (بدون WebGL)', p.lenis && 'اسکرول نرم Lenis', 'لمسی و مناسب موبایل'].filter(Boolean);
    return { text: `**سایت «${p.topic}»** آماده است؛ یک فایل \`index.html\`.\n${has.map(x => '• ' + x).join('\n')}\n\nمتن‌ها و محصولات نمونه‌اند؛ در کنواس عوضشان کن. پرداخت واقعی ندارد.`, steps: ['خواندن خواسته‌ها از جمله', 'ساخت از قالب (مدل زبانی نیست)'], art: { title: p.topic, lang: 'html', code } };
  }
  const api = { build, spec };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoderSite = api;
})(typeof window !== 'undefined' ? window : globalThis);
