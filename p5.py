def sub(f,a,b):
    s=open(f).read(); assert a in s,(f,a); open(f,'w').write(s.replace(a,b,1))
sub('hybrid.js',"  const api = { follow,",r"""  // تثبیت: حافظه گفتگو ← داده آموزشی با همان قالب اطلس (برای دور بعدی آموزش وزن‌ها در Colab)
  const T = ['{x} چیست؟', 'دربارهٔ {x} توضیح بده.', '{x} را ساده توضیح بده.'];
  function trainData(taught) {
    const rows = [], ant = mem.ant || {}, syns = Object.entries(syn);
    for (const t of taught || []) {
      const names = [t.q.replace(/[؟?]/g, '').trim()];
      for (const [a, b] of syns) if (norm(names[0]) === b) names.push(a);
      for (const n of names) for (const f of T) rows.push({ q: f.replace('{x}', n), a: t.a });
    }
    for (const [k, v] of Object.entries(ant)) for (const f of ['متضاد {x} چیست؟', 'مخالف {x} چیست؟']) rows.push({ q: f.replace('{x}', k), a: v.join('، ') });
    return rows.map(r => JSON.stringify(r)).join('\n');
  }
  const api = { trainData, follow,""")
sub('app.js',"$('new').onclick","$('exp').onclick = () => { const t = HYB.trainData(bot.memory.taught); if (!t) return alert('هنوز چیزی یاد نداده‌اید.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/jsonl' })); a.download = 'my-taught-train.jsonl'; a.click(); };\n  $('new').onclick")
sub('index.html','<h4>مدل خودم','<div class="row"><button id="exp">خروجی داده آموزشی از آموخته‌ها</button></div>\n  <h4>مدل خودم')
