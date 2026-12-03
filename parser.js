// Usta Teklif - Türkçe konuşma metninden iş kalemlerini çıkaran saf (DOM'suz) ayrıştırıcı.
// parseJob(text, opts) -> { items, unparsed }

const UNITS = { sifir: 0, bir: 1, tek: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };
const DATIVE = {
  bire: 1, ikiye: 2, uce: 3, dorde: 4, bese: 5, altiya: 6, yediye: 7, sekize: 8, dokuza: 9,
  ona: 10, yirmiye: 20, otuza: 30, kirka: 40, elliye: 50,
};

const DISTR = {
  onar: 10, ikiser: 2, ucer: 3, dorder: 4, beser: 5, altisar: 6, yediser: 7, sekizer: 8, dokuzar: 9,
  yirmiser: 20, otuzar: 30, kirkar: 40, elliser: 50,
};

const ROOMS = [
  { name: 'Oturma odası', re: '\\boturma\\s+oda\\w*' },
  { name: 'Yatak odası', re: '\\byatak\\s+oda\\w*' },
  { name: 'Çocuk odası', re: '\\bcocuk\\s+oda\\w*' },
  { name: 'Misafir odası', re: '\\bmisafir\\s+oda\\w*' },
  { name: 'Salon', re: '\\bsalon\\w*' },
  { name: 'Mutfak', re: '\\bmutfa[kg]\\w*' },
  { name: 'Banyo', re: '\\bbanyo\\w*' },
  { name: 'Tuvalet', re: '\\b(?:tuvalet\\w*|wc\\w*)' },
  { name: 'Koridor', re: '\\bkoridor\\w*' },
  { name: 'Antre', re: '\\bantre\\w*' },
  { name: 'Hol', re: '\\bhol(?:u|de|e)?\\b' },
  { name: 'Balkon', re: '\\bbalkon\\w*' },
  { name: 'Daire', flat: true, re: '\\b(?:daire\\w*|evin\\s+tamam\\w*|tum\\s+ev\\w*|evi\\b|evin\\b|ev\\b)' },
  { name: 'Oda', generic: true, re: '\\boda(?:si|lar|lari|yi|ya|da)?\\b' },
];

const STOP = new Set((
  'boya boyama boyanacak boyanir boyayi boyatilacak badana var yok olsun olacak her herbiri biri bir de da ile icin ' +
  'yapilacak yapilsin yap yapin lazim metrekare m2 mkare kare metre duvar duvari duvarlar duvarlari ve ayrica sonra ' +
  'ek olarak adet tane toplam kadar yaklasik olan bunun bucuk e a ye ya x dahil haric ama ise sey surada burada ' +
  'bizden musteriden sizden malzeme'
).split(/\s+/));

const NUM = '(\\d+(?:[.,]\\d+)?)';
const AREA_UNIT = '(?:m2|metrekare|metre\\s+kare|mkare|m\\s+kare|mt2)';

export function normalize(t) {
  return String(t ?? '')
    .replace(/[İI]/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g')
    .replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/²/g, '2').replace(/×/g, 'x')
    .replace(/[’‘`´]/g, "'")
    .replace(/[ \t\r]+/g, ' ')
    .trim();
}

const toNum = (s) => parseFloat(String(s).replace(',', '.'));
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function kindOf(w) {
  if (w in UNITS) return 'unit';
  if (w in TENS) return 'ten';
  if (w === 'yuz') return 'hundred';
  if (w === 'bin') return 'thousand';
  return null;
}
function canFollow(prev, next) {
  if (prev === 'unit') return next === 'hundred' || next === 'thousand';
  if (prev === 'ten') return next === 'unit';
  if (prev === 'hundred') return next === 'ten' || next === 'unit' || next === 'thousand';
  if (prev === 'thousand') return next === 'hundred' || next === 'ten' || next === 'unit';
  return false;
}

// "yirmi bes" -> "25", "dorde" -> "4'e"; geri kalanı olduğu gibi bırakır.
export function convertNumberWords(s) {
  const tk = s.split(' ');
  const out = [];
  let i = 0;
  while (i < tk.length) {
    const w = tk[i];
    if (w in DATIVE) { out.push(DATIVE[w] + "'e"); i++; continue; }
    if (w in DISTR) { out.push(DISTR[w] + "'er"); i++; continue; }
    if (!kindOf(w)) { out.push(w); i++; continue; }
    let total = 0, cur = 0, last = null, j = i;
    while (j < tk.length) {
      const k = kindOf(tk[j]);
      if (!k || (last && !canFollow(last, k))) break;
      if (k === 'unit') cur += UNITS[tk[j]];
      else if (k === 'ten') cur += TENS[tk[j]];
      else if (k === 'hundred') cur = (cur || 1) * 100;
      else { total += (cur || 1) * 1000; cur = 0; }
      last = k; j++;
    }
    out.push(String(total + cur));
    i = j;
  }
  return out.join(' ');
}

function findRooms(s) {
  const found = [];
  let masked = s;
  for (const r of ROOMS) {
    const re = new RegExp(r.re, 'g');
    let m;
    while ((m = re.exec(masked))) {
      found.push({ idx: m.index, end: m.index + m[0].length, name: r.flat && /^ev/.test(m[0]) ? 'Ev' : r.name, generic: !!r.generic, flat: !!r.flat });
      masked = masked.slice(0, m.index) + '\u0000'.repeat(m[0].length) + masked.slice(m.index + m[0].length);
      re.lastIndex = m.index + m[0].length;
    }
  }
  return found.sort((a, b) => a.idx - b.idx);
}

// Uzunluğu koruyan normalizasyon (konumlar ham metinle aynı kalır).
function normKeep(t) {
  return String(t ?? '')
    .replace(/[İI]/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g')
    .replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/²/g, '2').replace(/×/g, 'x')
    .replace(/[’‘`´]/g, "'");
}

// Metinde bir ölçü (m², 4x5, 4'e 5, 4 metreye 5 metre) ifadesi var mı?
const MEASURE_RE = new RegExp(
  '\\b(?:m2|metrekare|mkare|mt2)\\b|metre\\s+kare|\\d\\s*(?:x|\\*)\\s*\\d|\'\\s*(?:ye|ya|e|a)\\b|' +
  '\\b(?:bire|ikiye|uce|dorde|bese|altiya|yediye|sekize|dokuza|ona)\\b|\\d+\\s*metre(?:ye|ya|e|a)?\\b(?!\\s+kare)'
);
const EXCL_AFTER = /^\s*(?:haric|harici|disinda|olmadan|olmasin)\b/;
const hasMeasure = (raw) => MEASURE_RE.test(normKeep(raw));

// Bir parçada "oda ölçü oda ölçü" gibi ardışık odalar varsa ölçü sınırından böler.
function splitAtBoundaries(raw) {
  const n = normKeep(raw);
  const rooms = findRooms(n);
  const cuts = [];
  for (let i = 1; i < rooms.length; i++) {
    const prev = rooms[i - 1];
    const cur = rooms[i];
    if (EXCL_AFTER.test(n.slice(cur.end))) continue;
    if (EXCL_AFTER.test(n.slice(prev.end))) continue;
    if (!MEASURE_RE.test(n.slice(prev.end, cur.idx))) continue;
    let pos = cur.idx;
    const before = n.slice(prev.end, pos);
    const cm = before.match(/(?:\d+|\b(?:bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)\b)\s*(?:adet\s+|tane\s+)?$/);
    if (cm && !cur.flat) pos -= cm[0].length;
    cuts.push(pos);
  }
  if (!cuts.length) return [raw];
  const out = [];
  let from = 0;
  for (const c of cuts) { out.push(raw.slice(from, c).trim()); from = c; }
  out.push(raw.slice(from).trim());
  return out.filter(Boolean);
}

function splitFragments(text) {
  const rough = String(text ?? '')
    .split(/\n|;|(?<!\d)[,.]|[,.](?!\d|\s*kat\w*)/)
    .map((x) => x.trim()).filter(Boolean);
  const frags = [];
  for (const piece of rough) {
    const parts = piece.split(/\s+ve\s+/i);
    let cur = parts[0];
    const chunks = [];
    for (let k = 1; k < parts.length; k++) {
      if (findRooms(normalize(cur)).length && findRooms(normalize(parts[k])).length && hasMeasure(cur)) {
        chunks.push(cur);
        cur = parts[k];
      } else {
        cur += ' ve ' + parts[k];
      }
    }
    chunks.push(cur);
    for (const c of chunks) frags.push(...splitAtBoundaries(c));
  }
  return frags;
}

// Alan bilgisinden zemin / duvar / tavan m² ve açıklama notları üretir.
function areaFields(spec, flat, o, ceilingExplicit) {
  const notes = [];
  if (!spec) return { floorM2: null, wallM2: 0, ceilingM2: ceilingExplicit ?? 0, notes: ['m² söylenmedi'] };
  const fmt = (n) => String(n).replace('.', ',');
  let floorM2 = null, wallM2, ceilingM2 = ceilingExplicit;
  if (spec.kind === 'wall') {
    wallM2 = spec.area;
    const k = flat ? o.wallFactor : o.roomWallFactor;
    if (ceilingM2 == null) {
      ceilingM2 = round2(wallM2 / k);
      notes.push(`tavan alanı duvar ÷ ${fmt(k)} ile tahmin edildi`);
    }
  } else {
    floorM2 = spec.kind === 'dims' ? round2(spec.a * spec.b) : spec.area;
    if (spec.kind === 'dims' && !flat) {
      wallM2 = round2(2 * (spec.a + spec.b) * o.roomHeight);
      notes.push(`duvar alanı 2×(${fmt(spec.a)}+${fmt(spec.b)})×${fmt(o.roomHeight)} ile tahmin edildi`);
    } else {
      const k = flat ? o.wallFactor : o.roomWallFactor;
      wallM2 = round2(floorM2 * k);
      notes.push(`duvar alanı zemin × ${fmt(k)} ile tahmin edildi`);
    }
    if (ceilingM2 == null) ceilingM2 = floorM2;
  }
  return { floorM2, wallM2, ceilingM2, notes };
}

function parseFragment(raw, ctx, opts) {
  let s = normalize(raw);
  s = s.replace(/\bher\s+bir\w*/g, ' herbiri ');
  s = convertNumberWords(s);
  s = s.replace(new RegExp(NUM + '\\s+bucuk', 'g'), (_, a) => String(toNum(a) + 0.5));
  const take = (re) => { const m = s.match(re); if (m) s = s.replace(re, ' '); return m; };

  const f = {
    material: null, coats: null, ceiling: null, ceilingM2: null, wallExplicit: false,
    primer: false, putty: false, notes: [], spec: null, areaNote: null, perEach: false,
  };
  let m;

  // Bina katı ("2. kat", "ikinci katta", "zemin kat"): yalnız not, kat sayısı değil
  while ((m = take(/\b\d+\s*\.\s*kat\w*|\b(?:birinci|ikinci|ucuncu|dorduncu|besinci|altinci|yedinci|sekizinci|dokuzuncu|onuncu)\s+kat\w*|\bzemin\s+kat\w*/))) {
    f.notes.push('bina katı: ' + m[0].replace(/\s+/g, ' ').trim());
  }

  // Daire düzeni: "3+1", "üç artı bir"
  let layout = null;
  if ((m = take(/\b(\d)\s*(?:\+|arti)\s*(\d)\b/))) layout = `${m[1]}+${m[2]}`;

  // Malzeme kimden
  const VERB = '(?:\\s+(?:al\\w*|getir\\w*|temin\\w*|yap\\w*))?';
  if (take(new RegExp('\\b(?:boya\\w*|malzeme\\w*)\\s+(?:musteri\\w*|siz\\w*|haric)\\b' + VERB + '|\\bmusteri\\w*\\s+(?:alacak|alir|alsin|alsa|temin\\w*|getirecek|getirir)\\b|\\bmalzemesiz\\b'))) f.material = 'musteri';
  else if (take(new RegExp('\\b(?:boya\\w*|malzeme\\w*)\\s+(?:biz\\w*|ben\\w*|usta\\w*|dahil)\\b' + VERB + '|\\b(?:biz|ben|usta)\\s+(?:alacag\\w*|aliriz|alirim|alalim|getiririz|getiririm|alacak)\\b|\\bmalzemeli\\b'))) f.material = 'usta';

  // Tavan
  if ((m = take(new RegExp('\\btavan\\w*\\s*' + NUM + '\\s*' + AREA_UNIT + '\\b')))) { f.ceiling = true; f.ceilingM2 = toNum(m[1]); }
  else if (take(/\btavan\w*\s+(?:haric|harici|yok|olmasin|boyanmasin|boyanmayacak|yapilmasin|yapilmayacak|dokunma\w*|disinda)\b|\btavansiz\b/)) f.ceiling = false;
  else if (take(/\btavan\w*\s*(?:dahil|birlikte|beraber|da|de|boyanacak|var)\b/)) f.ceiling = true;
  else if (take(/\btavan\w*/)) f.ceiling = true;

  const floorWord = !!take(/\b(?:zemin|taban)\w*/);
  if (take(/\bduvar\w*/)) f.wallExplicit = true;
  if (take(/\bherbiri\b/)) f.perEach = true;
  take(/\btoplam\b/);
  // "15'er metrekare", "onar metrekare"
  s = s.replace(new RegExp(NUM + "\\s*'?\\s*(?:er|ar)\\b(?=\\s*" + AREA_UNIT + ')'), (_, n) => { f.perEach = true; return n; });

  // Kat sayısı
  if (take(/\bcift\s*kat\b/)) f.coats = 2;
  else if ((m = take(new RegExp(NUM + '\\s*(?:kat|el)\\b')))) f.coats = Math.max(1, Math.round(toNum(m[1])));

  // Ölçü: 4 metreye 5 metre, 4x5, 4'e 5
  if ((m = take(new RegExp(NUM + '\\s*metre(?:ye|ya|e|a)?\\s+' + NUM + '\\s*metre\\b(?!\\s+kare)'))) ||
      (m = take(new RegExp(NUM + '\\s*(?:x|\\*|carpi)\\s*' + NUM))) ||
      (m = take(new RegExp(NUM + "\\s*'?\\s*(?:ye|ya|e|a)\\s+" + NUM)))) {
    f.spec = { kind: 'dims', a: toNum(m[1]), b: toNum(m[2]) };
    f.areaNote = `ölçüden hesaplandı (${m[1]}×${m[2]})`;
  } else if ((m = take(new RegExp(NUM + '\\s*' + AREA_UNIT + '\\b')))) {
    f.spec = { kind: f.wallExplicit ? 'wall' : 'floor', area: toNum(m[1]) };
  }

  // Ekstralar
  if (take(/\bastar\w*/)) f.primer = true;
  if (take(/\b(?:macun|alci)\w*/)) f.putty = true;
  if (take(/\bsilikon\w*/)) f.notes.push('silikonlu boya');
  if (take(/\bplastik\w*/)) f.notes.push('plastik boya');
  if (take(/\byagli\b/)) f.notes.push('yağlı boya');

  // Odalar, hariç tutulanlar ve adetler
  let rooms = findRooms(s);
  const spans = [];
  rooms = rooms.filter((r) => {
    const em = s.slice(r.end).match(EXCL_AFTER);
    if (!em) return true;
    f.notes.push(`${r.name.toLocaleLowerCase('tr-TR')} hariç`);
    spans.push([r.idx, r.end + em[0].length]);
    return false;
  });
  rooms.forEach((r, i) => {
    spans.push([r.idx, r.end]);
    r.count = 1;
    if (r.flat) return;
    const from = i ? rooms[i - 1].end : 0;
    const cm = s.slice(from, r.idx).match(/(\d+)\s*(?:adet\s+|tane\s+)?$/);
    if (cm && parseInt(cm[1], 10) <= 20 && parseInt(cm[1], 10) >= 1) {
      r.count = parseInt(cm[1], 10);
      spans.push([r.idx - cm[0].length, r.idx]);
    }
  });
  spans.sort((a, b) => b[0] - a[0]).forEach(([a, b]) => { s = s.slice(0, a) + ' ' + s.slice(b); });
  if (!f.spec && (m = take(new RegExp('(?:^|\\s)' + NUM + '(?=\\s|$)')))) {
    f.spec = { kind: f.wallExplicit ? 'wall' : 'floor', area: toNum(m[1]) };
  }

  const leftover = s.split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
  const hasGlobal = f.material || f.coats != null || f.ceiling != null || f.primer || f.putty || f.notes.length;
  const hit = rooms.length || f.spec || layout || hasGlobal;

  const result = { entries: [], g: null, leftover, hit: !!hit };
  if (!hit) return result;

  const explicit = () => ({ coats: f.coats != null, ceiling: f.ceiling != null, material: f.material != null });

  // Önceki, ölçüsü olmayan kaleme bağlanan yetim ölçü ("Daire 3+1, 100 metrekare")
  if (!rooms.length && !layout && f.spec && ctx.last && ctx.last.noArea) {
    const e = ctx.last;
    const af = areaFields(f.spec, e.flat, opts, f.ceilingM2);
    Object.assign(e.item, { floorM2: af.floorM2, wallM2: af.wallM2, ceilingM2: af.ceilingM2 });
    e.item.notes = e.item.notes.filter((n) => n !== 'm² söylenmedi');
    for (const n of [...(f.areaNote ? [f.areaNote] : []), ...af.notes, ...f.notes]) if (!e.item.notes.includes(n)) e.item.notes.push(n);
    if (f.coats != null) { e.item.coats = f.coats; e.explicit.coats = true; }
    if (f.ceiling != null) { e.item.ceiling = f.ceiling; e.explicit.ceiling = true; }
    if (f.material) { e.item.materialBy = f.material; e.item.materialSet = true; e.explicit.material = true; }
    if (f.primer) e.item.primer = true;
    if (f.putty) e.item.putty = true;
    e.noArea = false;
    return result;
  }

  if (rooms.length || f.spec || layout) {
    let targets = rooms;
    if (!targets.length) {
      targets = layout || floorWord
        ? [{ name: 'Daire', flat: true, count: 1 }]
        : [{ name: 'Oda', generic: true, count: 1 }];
    }
    const push = (name, spec, flat, extraNotes) => {
      const af = areaFields(spec, flat, opts, f.ceilingM2);
      const entry = {
        item: {
          room: name,
          floorM2: af.floorM2,
          wallM2: af.wallM2,
          ceiling: f.ceiling === true,
          ceilingM2: af.ceilingM2,
          coats: f.coats ?? 2,
          materialBy: f.material ?? opts.defaultMaterial,
          materialSet: f.material != null,
          primer: f.primer,
          putty: f.putty,
          notes: [...f.notes, ...extraNotes, ...af.notes],
        },
        explicit: explicit(),
        noArea: !spec,
        flat,
      };
      result.entries.push(entry);
      ctx.last = entry;
    };
    const baseNotes = f.areaNote ? [f.areaNote] : [];
    if (targets.length > 1) {
      const name = targets.map((r) => (r.count > 1 ? `${r.count}× ${r.name}` : r.name)).join(' + ');
      push(name, f.spec, false, [...baseNotes, 'odalar ortak ölçüyle tek kalemde birleştirildi']);
    } else {
      const r = targets[0];
      const n = r.count || 1;
      for (let k = 1; k <= n; k++) {
        const base = r.flat ? (layout ? `${r.name} (${layout})` : r.name) : r.name;
        const name = r.generic ? `Oda ${++ctx.generic}` : n > 1 ? `${base} ${k}` : base;
        let spec = f.spec;
        const notes = [...baseNotes];
        if (spec && spec.kind !== 'dims' && n > 1 && !f.perEach) {
          spec = { ...spec, area: round2(spec.area / n) };
          notes.push(`toplam m² ${n} odaya eşit bölündü`);
        }
        push(name, spec, !!r.flat, notes);
      }
    }
  } else {
    result.g = { material: f.material, coats: f.coats, ceiling: f.ceiling, primer: f.primer, putty: f.putty, notes: f.notes };
  }
  return result;
}

export function parseJob(text, opts = {}) {
  const pos = (v, d) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };
  const o = {
    defaultMaterial: opts.defaultMaterial === 'usta' ? 'usta' : 'musteri',
    wallFactor: pos(opts.wallFactor, 3),
    roomWallFactor: pos(opts.roomWallFactor, 2.5),
    roomHeight: pos(opts.roomHeight, 2.6),
  };
  const ctx = { generic: 0, last: null };
  const entries = [];
  const globals = [];
  const unparsed = [];
  for (const frag of splitFragments(text)) {
    const r = parseFragment(frag, ctx, o);
    if (!r.hit) { unparsed.push(frag.trim()); continue; }
    entries.push(...r.entries);
    if (r.g) globals.push(r.g);
    if (r.leftover.length) unparsed.push(r.leftover.join(' '));
  }
  for (const g of globals) {
    for (const { item, explicit } of entries) {
      if (g.material && !explicit.material) { item.materialBy = g.material; item.materialSet = true; }
      if (g.coats != null && !explicit.coats) item.coats = g.coats;
      if (g.ceiling != null && !explicit.ceiling) item.ceiling = g.ceiling;
      if (g.primer) item.primer = true;
      if (g.putty) item.putty = true;
      for (const n of g.notes) if (!item.notes.includes(n)) item.notes.push(n);
    }
  }
  return { items: entries.map((e) => e.item), unparsed };
}
