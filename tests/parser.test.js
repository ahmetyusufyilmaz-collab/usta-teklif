import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJob, convertNumberWords, normalize } from '../parser.js';

const one = (text, opts) => {
  const r = parseJob(text, opts);
  assert.equal(r.items.length, 1, `1 kalem beklendi: ${JSON.stringify(r)}`);
  return r.items[0];
};

test('sayı kelimeleri', () => {
  assert.equal(convertNumberWords('yirmi bes'), '25');
  assert.equal(convertNumberWords('yuz yirmi'), '120');
  assert.equal(convertNumberWords('bin iki yuz'), '1200');
  assert.equal(convertNumberWords('on sekiz'), '18');
  assert.equal(convertNumberWords('iki uc'), '2 3');
  assert.equal(normalize('ŞİŞLİ ığdır Çiçek'), 'sisli igdir cicek');
});

test('salon 25 metrekare iki kat tavan dahil boya bizden', () => {
  const it = one('salon 25 metrekare iki kat tavan dahil boya bizden');
  assert.deepEqual(it, {
    room: 'Salon', floorM2: 25, wallM2: 62.5, ceiling: true, ceilingM2: 25, coats: 2,
    materialBy: 'usta', materialSet: true, primer: false, putty: false,
    notes: ['duvar alanı zemin × 2,5 ile tahmin edildi'],
  });
});

test('iki yatak odası her biri on sekiz metrekare', () => {
  const r = parseJob('iki yatak odası her biri on sekiz metrekare');
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 2);
  assert.deepEqual(r.items.map((i) => [i.room, i.floorM2]), [['Yatak odası 1', 18], ['Yatak odası 2', 18]]);
});

test('mutfak 12,5 m2 tek kat, banyo tavan hariç 8 metrekare, malzeme müşteriden', () => {
  const r = parseJob('mutfak 12,5 m2 tek kat, banyo tavan hariç 8 metrekare, malzeme müşteriden', { defaultMaterial: 'usta' });
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 2);
  const [m, b] = r.items;
  assert.equal(m.room, 'Mutfak');
  assert.equal(m.floorM2, 12.5);
  assert.equal(m.coats, 1);
  assert.equal(m.materialBy, 'musteri');
  assert.equal(b.room, 'Banyo');
  assert.equal(b.floorM2, 8);
  assert.equal(b.ceiling, false);
  assert.equal(b.coats, 2);
  assert.equal(b.materialBy, 'musteri');
});

test('koridor dörde beş astar ve macun var', () => {
  const r = parseJob('koridor dörde beş astar ve macun var');
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 1);
  const it = r.items[0];
  assert.equal(it.room, 'Koridor');
  assert.equal(it.floorM2, 20);
  assert.equal(it.primer, true);
  assert.equal(it.putty, true);
  assert.match(it.notes.join(' '), /ölçüden/);
});

test('4x5 ve 4\'e 5 ölçüleri', () => {
  assert.equal(one('hol 4x5').floorM2, 20);
  assert.equal(one('antre 3,5 x 2').floorM2, 7);
  assert.equal(one("salon 4'e 5 tek kat").floorM2, 20);
  assert.equal(one('balkon 3 e 4').floorM2, 12);
});

test('m² ve metre kare yazımları', () => {
  assert.equal(one('salon 30 m²').floorM2, 30);
  assert.equal(one('salon 30 m2').floorM2, 30);
  assert.equal(one('salon otuz metre kare').floorM2, 30);
  assert.equal(one('salon 30m2').floorM2, 30);
});

test('buçuk ve yüzlü sayılar', () => {
  assert.equal(one('salon on iki buçuk metrekare').floorM2, 12.5);
  assert.equal(one('salon yüz yirmi metrekare').floorM2, 120);
  assert.equal(one('oda yirmi beş metrekare').floorM2, 25);
});

test('kat varyantları: çift kat, 3 kat, iki el, varsayılan 2', () => {
  assert.equal(one('salon 20 metrekare çift kat').coats, 2);
  assert.equal(one('salon 20 metrekare 3 kat').coats, 3);
  assert.equal(one('salon 20 metrekare iki el').coats, 2);
  assert.equal(one('salon 20 metrekare').coats, 2);
  assert.equal(one('salon 20 metrekare tek kat').coats, 1);
});

test('tavan dahil / hariç / ayrı ölçü', () => {
  assert.equal(one('salon 20 m2 tavanla birlikte').ceiling, true);
  assert.equal(one('salon 20 m2 tavansız').ceiling, false);
  assert.equal(one('salon 20 m2 tavan hariç').ceiling, false);
  const it = one('salon duvar 40 metrekare tavan 18 metrekare');
  assert.equal(it.wallM2, 40);
  assert.equal(it.ceiling, true);
  assert.equal(it.ceilingM2, 18);
});

test('tavan alanı varsayılan olarak duvar alanı ile aynı', () => {
  const it = one('salon 33 metrekare tavan dahil');
  assert.equal(it.ceilingM2, 33);
});

test('tek odada zemin alanı: duvar = zemin x 3, tavan = zemin', () => {
  const it = one('salon zemin 20 metrekare tavan dahil');
  assert.equal(it.floorM2, 20);
  assert.equal(it.wallM2, 50);
  assert.equal(it.ceilingM2, 20);
  assert.ok(it.notes.includes('duvar alanı zemin × 2,5 ile tahmin edildi'));
});

test('genel malzeme ifadesi tüm kalemlere uygulanır', () => {
  const r = parseJob('boya bizden, salon 20 metrekare, mutfak 10 metrekare');
  assert.deepEqual(r.items.map((i) => i.materialBy), ['usta', 'usta']);
  const r2 = parseJob('salon 20 metrekare, mutfak 10 metrekare, boya müşteriden', { defaultMaterial: 'usta' });
  assert.deepEqual(r2.items.map((i) => i.materialBy), ['musteri', 'musteri']);
});

test('kalem içindeki açık malzeme ifadesi genel ifadeyi ezer', () => {
  const r = parseJob('salon 20 metrekare boya bizden, mutfak 10 metrekare, malzeme müşteriden');
  assert.deepEqual(r.items.map((i) => i.materialBy), ['usta', 'musteri']);
});

test('varsayılan boya sağlayıcı seçeneği', () => {
  assert.equal(one('salon 20 metrekare').materialBy, 'musteri');
  assert.equal(one('salon 20 metrekare', { defaultMaterial: 'usta' }).materialBy, 'usta');
});

test('"ve" ile ayrılan odalar', () => {
  const r = parseJob('salon 25 metrekare ve mutfak 10 metrekare');
  assert.deepEqual(r.items.map((i) => [i.room, i.floorM2]), [['Salon', 25], ['Mutfak', 10]]);
});

test('boya türü notları', () => {
  const it = one('salon 20 metrekare silikonlu boya');
  assert.ok(it.notes.includes('silikonlu boya'));
  assert.ok(one('banyo 6 metrekare yağlı boya').notes.includes('yağlı boya'));
  assert.ok(one('salon 20 metrekare plastik boya').notes.includes('plastik boya'));
});

test('genel oda numaralanır', () => {
  const r = parseJob('oda 12 metrekare, oda 14 metrekare');
  assert.deepEqual(r.items.map((i) => i.room), ['Oda 1', 'Oda 2']);
});

test('büyük harf ve noktalama farkları (İ/ı)', () => {
  const it = one('SALON 25 METREKARE İKİ KAT');
  assert.equal(it.room, 'Salon');
  assert.equal(it.floorM2, 25);
  assert.equal(one('Çocuk Odası 14 m2').room, 'Çocuk odası');
  assert.equal(one('misafir odası 14 m2').room, 'Misafir odası');
  assert.equal(one('oturma odası 22 m2').room, 'Oturma odası');
  assert.equal(one('wc 3 m2').room, 'Tuvalet');
});

test('m² söylenmeyen oda 0 m² ve not ile gelir', () => {
  const it = one('mutfak tek kat');
  assert.equal(it.wallM2, 0);
  assert.match(it.notes.join(' '), /m² söylenmedi/);
});

test('anlaşılmayanlar sessizce atılmaz', () => {
  const r = parseJob('salon 25 metrekare, kapılar da boyanacak mı acaba, bugün hava güzel');
  assert.equal(r.items.length, 1);
  assert.ok(r.unparsed.length >= 1);
  assert.ok(r.unparsed.some((u) => /hava/.test(u)));
});

test('boş metin', () => {
  assert.deepEqual(parseJob(''), { items: [], unparsed: [] });
  assert.deepEqual(parseJob('   '), { items: [], unparsed: [] });
});

// ---- Fix round 1 ----
test('tüm daire: 120 metrekare 3+1 daire tavan dahil malzeme bizden', () => {
  const r = parseJob('120 metrekare 3+1 daire tavan dahil malzeme bizden');
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 1);
  const it = r.items[0];
  assert.equal(it.room, 'Daire (3+1)');
  assert.equal(it.floorM2, 120);
  assert.equal(it.wallM2, 360);
  assert.equal(it.ceiling, true);
  assert.equal(it.ceilingM2, 120);
  assert.equal(it.materialBy, 'usta');
  assert.equal(it.materialSet, true);
  assert.ok(it.notes.includes('duvar alanı zemin × 3 ile tahmin edildi'));
});

test('daire / ev varyantları', () => {
  assert.equal(one('daire 120 metrekare').room, 'Daire');
  assert.equal(one('daire 120 metrekare').wallM2, 360);
  const z = one('zemin 90 m2');
  assert.equal(z.room, 'Daire');
  assert.equal(z.wallM2, 270);
  const e = one('2+1 ev 85 metrekare');
  assert.equal(e.room, 'Ev (2+1)');
  assert.equal(e.floorM2, 85);
  assert.equal(one('evin tamamı 100 metrekare').room, 'Ev');
  assert.equal(one('evin tamamı 100 metrekare').wallM2, 300);
});

test('"üç artı bir" konuşması ve unparsed temiz', () => {
  const r = parseJob('yüz yirmi metrekare üç artı bir daire');
  assert.equal(r.items[0].room, 'Daire (3+1)');
  assert.equal(r.items[0].floorM2, 120);
  assert.deepEqual(r.unparsed, []);
  assert.deepEqual(parseJob('3 + 1 daire 100 m2').unparsed, []);
});

test('duvar katsayısı ayarlanabilir', () => {
  const it = parseJob('daire 100 metrekare', { wallFactor: 2.5 }).items[0];
  assert.equal(it.wallM2, 250);
  assert.ok(it.notes[0].includes('× 2,5'));
});

test('ortak ölçü: salon ve mutfak 30 m2 tek birleşik kalem', () => {
  const r = parseJob('salon ve mutfak 30 m2');
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].room, 'Salon + Mutfak');
  assert.equal(r.items[0].floorM2, 30);
});

test('üç oda ortak ölçü ve ayrı ölçüler birbirine karışmaz', () => {
  assert.equal(one('salon ve mutfak ve banyo 40 metrekare').room, 'Salon + Mutfak + Banyo');
  const r = parseJob('salon 20 metrekare ve mutfak 10 metrekare');
  assert.equal(r.items.length, 2);
});

test('malzeme belirtilmedi bayrağı', () => {
  assert.equal(one('salon 20 metrekare').materialSet, false);
  assert.equal(one('salon 20 metrekare malzeme bizden').materialSet, true);
  assert.equal(one('daire 100 metrekare malzemeli').materialBy, 'usta');
  const r = parseJob('salon 20 metrekare, mutfak 10 metrekare, boya müşteriden');
  assert.deepEqual(r.items.map((i) => i.materialSet), [true, true]);
});

// ---- Fix round 2 ----
test('A: tek oda söylenen m² zemindir; duvar = zemin x 2,5, tavan = zemin', () => {
  const it = one('salon 20 metrekare tavan dahil');
  assert.equal(it.floorM2, 20);
  assert.equal(it.wallM2, 50);
  assert.equal(it.ceilingM2, 20);
  assert.ok(it.notes.includes('duvar alanı zemin × 2,5 ile tahmin edildi'));
  const c = one('salon 20 metrekare', { roomWallFactor: 2.8 });
  assert.equal(c.wallM2, 56);
});

test('A: ölçüler (4\'e 5, dörde beş, 4 metreye 5 metre) zemin = a x b, duvar = 2(a+b) x yükseklik', () => {
  for (const t of ["salon 4'e 5", 'salon dörde beş', 'salon 4 metreye 5 metre']) {
    const it = one(t);
    assert.equal(it.floorM2, 20, t);
    assert.equal(it.wallM2, 46.8, t);
    assert.equal(it.ceilingM2, 20, t);
  }
  assert.equal(one('salon 4x5', { roomHeight: 2.5 }).wallM2, 45);
});

test('A: açık duvar m²: tavan = duvar / oda katsayısı', () => {
  const it = one('salon duvar 40 metrekare');
  assert.equal(it.wallM2, 40);
  assert.equal(it.floorM2, null);
  assert.equal(it.ceilingM2, 16);
  assert.ok(it.notes.some((n) => /tavan alanı duvar/.test(n)));
});

test('B1: ölçü + oda sınırında ayrılır', () => {
  const r = parseJob('Salon 25 metrekare mutfak 15 metrekare');
  assert.deepEqual(r.unparsed, []);
  assert.deepEqual(r.items.map((i) => [i.room, i.floorM2]), [['Salon', 25], ['Mutfak', 15]]);
  const r2 = parseJob('salon yirmi beş metrekare iki yatak odası her biri on sekiz metrekare');
  assert.deepEqual(r2.items.map((i) => [i.room, i.floorM2]), [['Salon', 25], ['Yatak odası 1', 18], ['Yatak odası 2', 18]]);
  // ölçü yoksa hala birleşir
  assert.equal(parseJob('salon mutfak 30 m2').items[0].room, 'Salon + Mutfak');
});

test('B2: tavan boyanmasın / yapılmasın / dokunma / yok', () => {
  for (const t of ['Salon 30 m2 tavan boyanmasın', 'salon 30 m2 tavan yapılmasın', 'salon 30 m2 tavana dokunma', 'salon 30 m2 tavan yok']) {
    const r = parseJob(t);
    assert.equal(r.items[0].ceiling, false, t);
    assert.deepEqual(r.unparsed, [], t);
  }
});

test('B3: boya kimden varyantları', () => {
  for (const t of ['boyayı biz alacağız, salon 20 m2', 'salon 20 m2 boya benden', 'salon 20 m2 malzeme ustadan']) {
    const it = parseJob(t).items[0];
    assert.equal(it.materialBy, 'usta', t);
    assert.equal(it.materialSet, true, t);
    assert.deepEqual(parseJob(t).unparsed, [], t);
  }
  for (const t of ['salon 20 m2 boyayı siz alın', 'salon 20 m2 müşteri alacak']) {
    const r = parseJob(t, { defaultMaterial: 'usta' });
    assert.equal(r.items[0].materialBy, 'musteri', t);
    assert.deepEqual(r.unparsed, [], t);
  }
});

test('B4: <oda> hariç not olur, birleştirilmez', () => {
  const r = parseJob('3+1 daire 110 m2 mutfak hariç');
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].room, 'Daire (3+1)');
  assert.equal(r.items[0].floorM2, 110);
  assert.ok(r.items[0].notes.includes('mutfak hariç'));
  assert.deepEqual(r.unparsed, []);
});

test('B5: sonradan söylenen ölçü ölçüsüz kaleme bağlanır', () => {
  const r = parseJob('Daire 3+1, 100 metrekare');
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].room, 'Daire (3+1)');
  assert.equal(r.items[0].floorM2, 100);
  assert.equal(r.items[0].wallM2, 300);
  assert.ok(!r.items[0].notes.includes('m² söylenmedi'));
  assert.deepEqual(r.unparsed, []);
});

test('B6: 15\'er / 15 er / onar metrekare her birine', () => {
  for (const t of ["İki oda 15'er metrekare", 'iki oda 15 er metrekare']) {
    const r = parseJob(t);
    assert.deepEqual(r.items.map((i) => i.floorM2), [15, 15], t);
    assert.deepEqual(r.unparsed, [], t);
  }
  assert.deepEqual(parseJob('iki oda onar metrekare').items.map((i) => i.floorM2), [10, 10]);
});

test('B7: bina katı not olur; ne m² ne kat sayısı', () => {
  for (const t of ['2. kat daire 100 m2', 'ikinci katta daire 100 m2']) {
    const r = parseJob(t);
    assert.equal(r.items.length, 1, t);
    assert.equal(r.items[0].floorM2, 100, t);
    assert.equal(r.items[0].coats, 2, t);
    assert.ok(r.items[0].notes.some((n) => /bina katı/.test(n)), t);
    assert.deepEqual(r.unparsed, [], t);
  }
  assert.equal(parseJob('2. kat daire 100 m2 tek kat').items[0].coats, 1);
});
