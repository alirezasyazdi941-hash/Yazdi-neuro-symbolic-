/* Alireza Yazdi LM — in-browser inference for model.bin + model.json (format 1, int8, byte-level BPE) */
let M = null;
function load(meta, buf) {
  const T = {};
  for (const t of meta.tensors) {
    const n = t.shape.reduce((a, b) => a * b, 1);
    T[t.name] = t.dtype === 'f32'
      ? { f: new Float32Array(buf.slice(t.offset, t.offset + 4 * n)) }
      : { q: new Int8Array(buf, t.offset, n), s: new Float32Array(buf.slice(t.scaleOffset, t.scaleOffset + 4 * t.shape[0])), rows: t.shape[0], cols: t.shape[1] };
  }
  const rank = new Map(), bytes = [];
  for (let i = 0; i < 256; i++) bytes.push([i]);
  meta.merges.forEach(([a, b], i) => { rank.set(a * 65536 + b, i); bytes.push(bytes[a].concat(bytes[b])); });
  const c = meta.config;
  M = { T, rank, bytes, meta, L: c.n_layer, H: c.n_head, E: c.n_embd, C: c.ctx,
        K: Array.from({ length: c.n_layer }, () => new Float32Array(c.ctx * c.n_embd)),
        V: Array.from({ length: c.n_layer }, () => new Float32Array(c.ctx * c.n_embd)) };
}
function encode(text) {
  const { map, drop } = M.meta.norm, D = new Set(drop);
  text = Array.from(text).filter(ch => !D.has(ch)).map(ch => ch in map ? map[ch] : ch).join('');
  const out = [], enc = new TextEncoder();
  for (const w of text.match(new RegExp(M.meta.split, 'gu')) || []) {
    const ids = Array.from(enc.encode(w));
    while (ids.length > 1) {
      let best = Infinity, bi = -1;
      for (let i = 0; i < ids.length - 1; i++) { const r = M.rank.get(ids[i] * 65536 + ids[i + 1]); if (r !== undefined && r < best) { best = r; bi = i; } }
      if (bi < 0) break;
      ids.splice(bi, 2, 256 + best);
    }
    out.push(...ids);
  }
  return out;
}
function mv(w, x, out) {
  const { q, s, rows, cols, f } = w;
  if (f) throw Error('unexpected f32 matrix');
  for (let r = 0, o = 0; r < rows; r++, o += cols) {
    let a = 0, b = 0, c = 0, d = 0;
    for (let j = 0; j < cols; j += 4) { a += q[o + j] * x[j]; b += q[o + j + 1] * x[j + 1]; c += q[o + j + 2] * x[j + 2]; d += q[o + j + 3] * x[j + 3]; }
    out[r] = (a + b + c + d) * s[r];
  }
  return out;
}
function rms(x, w, out) {
  let m = 0; for (let i = 0; i < x.length; i++) m += x[i] * x[i];
  const k = 1 / Math.sqrt(m / x.length + 1e-5);
  for (let i = 0; i < x.length; i++) out[i] = x[i] * k * w[i];
  return out;
}
function step(tok, pos, wantLogits) {
  const { T, E, H, L } = M, hd = E / H, sc = 1 / Math.sqrt(hd);
  const x = new Float32Array(E), h = new Float32Array(E), qkv = new Float32Array(3 * E), at = new Float32Array(E), pr = new Float32Array(E), fc = new Float32Array(4 * E), p = new Float32Array(pos + 1);
  const te = T.wte, pe = T.wpe;
  for (let i = 0; i < E; i++) x[i] = te.q[tok * E + i] * te.s[tok] + pe.q[pos * E + i] * pe.s[pos];
  for (let l = 0; l < L; l++) {
    const b = 'b' + l + '.', K = M.K[l], V = M.V[l];
    mv(T[b + 'qkv'], rms(x, T[b + 'ln1'].f, h), qkv);
    K.set(qkv.subarray(E, 2 * E), pos * E); V.set(qkv.subarray(2 * E), pos * E);
    for (let hh = 0; hh < H; hh++) {
      const off = hh * hd; let mx = -1e30, sum = 0;
      for (let t = 0; t <= pos; t++) { let d = 0; for (let j = 0; j < hd; j++) d += qkv[off + j] * K[t * E + off + j]; p[t] = d * sc; if (p[t] > mx) mx = p[t]; }
      for (let t = 0; t <= pos; t++) { p[t] = Math.exp(p[t] - mx); sum += p[t]; }
      at.fill(0, off, off + hd);
      for (let t = 0; t <= pos; t++) { const a = p[t] / sum; for (let j = 0; j < hd; j++) at[off + j] += a * V[t * E + off + j]; }
    }
    mv(T[b + 'proj'], at, pr);
    for (let i = 0; i < E; i++) x[i] += pr[i];
    mv(T[b + 'fc'], rms(x, T[b + 'ln2'].f, h), fc);
    for (let i = 0; i < 4 * E; i++) { const v = fc[i]; fc[i] = 0.5 * v * (1 + Math.tanh(0.7978845608 * (v + 0.044715 * v * v * v))); }
    mv(T[b + 'mproj'], fc, pr);
    for (let i = 0; i < E; i++) x[i] += pr[i];
  }
  return wantLogits ? mv(te, rms(x, T.lnf.f, h), new Float32Array(te.rows)) : null;
}
function pick(lg, temp, seen) {
  for (const id of seen) lg[id] = lg[id] > 0 ? lg[id] / 1.15 : lg[id] * 1.15;
  lg[M.meta.bos] = -1e30;
  const top = Array.from(lg.keys()).sort((a, b) => lg[b] - lg[a]).slice(0, 40);
  if (temp <= 0) return top[0];
  const w = top.map(i => Math.exp((lg[i] - lg[top[0]]) / temp));
  let u = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < top.length; i++) if ((u -= w[i]) <= 0) return top[i];
  return top[0];
}
function generate(prompt, maxNew, temp, emit) {
  let ids = encode(prompt);
  const room = M.C - 1 - Math.min(maxNew, 160);
  if (ids.length > room) ids = ids.slice(-room);
  ids.unshift(M.meta.bos);
  let lg = null, pos = 0;
  for (; pos < ids.length; pos++) lg = step(ids[pos], pos, pos === ids.length - 1);
  const out = [], dec = new TextDecoder();
  while (out.length < maxNew && pos < M.C) {
    const t = pick(lg, temp, out.slice(-48));
    if (t === M.meta.eos) break;
    out.push(t);
    let text = dec.decode(new Uint8Array(out.flatMap(i => M.bytes[i] || [])));
    const cut = text.search(/\n?(پرسش:|منبع:)/);
    if (cut >= 0) return text.slice(0, cut).trim();
    emit(text.replace(/\uFFFD+$/, ''));
    lg = step(t, pos++, true);
  }
  return dec.decode(new Uint8Array(out.flatMap(i => M.bytes[i] || []))).replace(/\uFFFD+$/, '').trim();
}
onmessage = e => {
  const d = e.data;
  try {
    if (d.cmd === 'load') { load(d.meta, d.buf); postMessage({ id: d.id, ok: true }); }
    else if (d.cmd === 'gen') postMessage({ id: d.id, ok: true, text: generate(d.prompt, d.max, d.temp, t => postMessage({ id: d.id, partial: t })) });
    else if (d.cmd === 'encode') postMessage({ id: d.id, ok: true, ids: encode(d.text) });
    else if (d.cmd === 'logits') { let lg; d.ids.forEach((t, i) => lg = step(t, i, i === d.ids.length - 1)); postMessage({ id: d.id, ok: true, logits: Array.from(lg) }); }
  } catch (x) { postMessage({ id: d.id, error: String(x && x.message || x) }); }
};
