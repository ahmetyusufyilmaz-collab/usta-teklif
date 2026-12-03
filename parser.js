// Usta Teklif - Türkçe konuşma metninden iş kalemlerini çıkaran saf (DOM'suz) ayrıştırıcı.
// parseJob(text, opts) -> { items, unparsed }

const UNITS = { sifir: 0, bir: 1, tek: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };
const DATIVE = {
  bire: 1, ikiye: 2, uce: 3, dorde: 4, bese: 5, altiya: 6, yediye: 7, sekize: 8, dokuza: 9,
  ona: 10, yirmiye: 20, otuza: 30, kirka: 40, elliye: 50,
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

// Parçada ölçü (m², 4x5, 4'e 5) var mı? "salon ve mutfak 30 m2" gibi ortak ölçüleri birleştirmek için.
function hasMeasure(raw) {
  const s = convertNumberWords(normalize(raw));
  return new RegExp(NUM + '\\s*' + AREA_UNIT + '\\b').test(s) ||
    new RegExp(NUM + '\\s*(?:x|\\*|carpi)\\s*' + NUM).test(s) ||
    new RegExp(NUM + "\\s*'\\s*(?:ye|ya|e|a)\\s+" + NUM).test(s);
}

function splitFragments(text) {
  const rough = String(text ?? '').split(/\n|;|(?<!\d)[,.]|[,.](?!\d)/).map((x) => x.trim()).filter(Boolean);
  const frags = [];
  for (const piece of rough) {
    const parts = piece.split(/\s+ve\s+/i);
    let cur = parts[0];
    for (let k = 1; k < parts.length; k++) {
      if (findRooms(normalize(cur)).length && findRooms(normalize(parts[k])).length && hasMeasure(cur)) {
        frags.push(cur);
        cur = parts[k];
      } else {
        cur += ' ve ' + parts[k];
      }
    }
    frags.push(cur);
  }
  return frags;
}

function parseFragment(raw, ctx, opts) {
  let s = normalize(raw);
  s = s.replace(/\bher\s+bir\w*/g, ' herbiri ');
  s = convertNumberWords(s);
  s = s.replace(new RegExp(NUM + '\\s+bucuk', 'g'), (_, a) => String(toNum(a) + 0.5));
  const take = (re) => { const m = s.match(re); if (m) s = s.replace(re, ' '); return m; };

  const f = {
    material: null, coats: null, ceiling: null, ceilingM2: null, floor: false,
    primer: false, putty: false, notes: [], area: null, areaNote: null, perEach: false,
  };
  let m;

  // Daire düzeni: "3+1", "üç artı bir"
  let layout = null;
  if ((m = take(/\b(\d)\s*(?:\+|arti)\s*(\d)\b/))) layout = `${m[1]}+${m[2]}`;

  // Malzeme
  if (take(/\b(?:boya\w*|malzeme\w*)\s+(?:musteri\w*|sizden|sizde|haric)\b|\bmalzemesiz\b/)) f.material = 'musteri';
  else if (take(/\b(?:boya\w*|malzeme\w*)\s+(?:bizden|bizde|dahil)\b|\bmalzemeli\b/)) f.material = 'usta';

  // Tavan
  if ((m = take(new RegExp('\\btavan\\w*\\s*' + NUM + '\\s*' + AREA_UNIT + '\\b')))) { f.ceiling = true; f.ceilingM2 = toNum(m[1]); }
  else if (take(/\btavan\w*\s+(?:haric|harici|yok|olmasin|boyanmayacak)\b|\btavansiz\b/)) f.ceiling = false;
  else if (take(/\btavan\w*\s*(?:dahil|birlikte|beraber|da|de|boyanacak|var)\b/)) f.ceiling = true;
  else if (take(/\btavan\w*/)) f.ceiling = true;

  if (take(/\b(?:zemin|taban)\w*/)) f.floor = true;
  if (take(/\bherbiri\b/)) f.perEach = true;
  take(/\btoplam\b/);

  // Kat
  if (take(/\bcift\s*kat\b/)) f.coats = 2;
  else if ((m = take(new RegExp(NUM + '\\s*(?:kat|el)\\b')))) f.coats = Math.max(1, Math.round(toNum(m[1])));

  // Ölçü: 4x5, 4'e 5
  if ((m = take(new RegExp(NUM + "\\s*(?:x|\\*|carpi)\\s*" + NUM))) ||
      (m = take(new RegExp(NUM + "\\s*'?\\s*(?:ye|ya|e|a)\\s+" + NUM)))) {
    f.area = round2(toNum(m[1]) * toNum(m[2]));
    f.areaNote = `ölçüden hesaplandı (${m[1]}×${m[2]})`;
  } else if ((m = take(new RegExp(NUM + '\\s*' + AREA_UNIT + '\\b')))) {
    f.area = toNum(m[1]);
  }

  // Ekstralar
  if (take(/\bastar\w*/)) f.primer = true;
  if (take(/\b(?:macun|alci)\w*/)) f.putty = true;
  if (take(/\bsilikon\w*/)) f.notes.push('silikonlu boya');
  if (take(/\bplastik\w*/)) f.notes.push('plastik boya');
  if (take(/\byagli\b/)) f.notes.push('yağlı boya');

  // Oda ve adet
  const rooms = findRooms(s);
  if (rooms.length) {
    const spans = rooms.map((r) => [r.idx, r.end]);
    rooms.forEach((r, i) => {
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
  }
  if (f.area == null && (m = take(new RegExp('(?:^|\\s)' + NUM + '(?=\\s|$)')))) f.area = toNum(m[1]);

  const leftover = s.split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
  const hasGlobal = f.material || f.coats != null || f.ceiling != null || f.primer || f.putty || f.notes.length;
  const hit = rooms.length || f.area != null || layout || hasGlobal;

  const result = { entries: [], g: null, leftover, hit: !!hit };
  if (!hit) return result;

  if (rooms.length || f.area != null || layout) {
    let targets = rooms;
    if (!targets.length) {
      targets = layout || f.floor
        ? [{ name: 'Daire', flat: true, count: 1 }]
        : [{ name: 'Oda', generic: true, count: 1 }];
    }
    const factor = opts.wallFactor;
    const factorTxt = String(factor).replace('.', ',');
    const push = (name, area, flat, extraNotes) => {
      const notes = [...extraNotes];
      let wall = area ?? 0;
      let floorM2 = null;
      let ceilM2 = f.ceilingM2;
      if (area == null) notes.push('m² söylenmedi');
      else if (flat || f.floor) {
        floorM2 = area;
        wall = round2(area * factor);
        ceilM2 = ceilM2 ?? area;
        notes.push(`duvar alanı zemin × ${factorTxt} ile tahmin edildi`);
      }
      result.entries.push({
        item: {
          room: name,
          floorM2,
          wallM2: wall,
          ceiling: f.ceiling === true,
          ceilingM2: ceilM2 ?? wall,
          coats: f.coats ?? 2,
          materialBy: f.material ?? opts.defaultMaterial,
          materialSet: f.material != null,
          primer: f.primer,
          putty: f.putty,
          notes: [...f.notes, ...notes],
        },
        explicit: { coats: f.coats != null, ceiling: f.ceiling != null, material: f.material != null },
      });
    };
    if (targets.length > 1) {
      // Ortak ölçü: tek birleşik kalem
      const name = targets.map((r) => (r.count > 1 ? `${r.count}× ${r.name}` : r.name)).join(' + ');
      push(name, f.area, false, [...(f.areaNote ? [f.areaNote] : []), 'odalar ortak ölçüyle tek kalemde birleştirildi']);
    } else {
      const r = targets[0];
      const n = r.count || 1;
      for (let k = 1; k <= n; k++) {
        const base = r.flat ? (layout ? `${r.name} (${layout})` : r.name) : r.name;
        const name = r.generic ? `Oda ${++ctx.generic}` : n > 1 ? `${base} ${k}` : base;
        const notes = [];
        let area = f.area;
        if (area != null && n > 1 && !f.perEach) {
          area = round2(area / n);
          notes.push(`toplam m² ${n} odaya eşit bölündü`);
        }
        if (area != null && f.areaNote) notes.push(f.areaNote);
        push(name, area, !!r.flat, notes);
      }
    }
  } else {
    result.g = { material: f.material, coats: f.coats, ceiling: f.ceiling, primer: f.primer, putty: f.putty, notes: f.notes };
  }
  return result;
}

export function parseJob(text, opts = {}) {
  const wf = Number(opts.wallFactor);
  const o = {
    defaultMaterial: opts.defaultMaterial === 'usta' ? 'usta' : 'musteri',
    wallFactor: Number.isFinite(wf) && wf > 0 ? wf : 3,
  };
  const ctx = { generic: 0 };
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
