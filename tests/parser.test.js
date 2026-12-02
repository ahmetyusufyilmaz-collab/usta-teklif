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
    room: 'Salon', wallM2: 25, ceiling: true, ceilingM2: 25, coats: 2,
    materialBy: 'usta', primer: false, putty: false, notes: [],
  });
});

test('iki yatak odası her biri on sekiz metrekare', () => {
  const r = parseJob('iki yatak odası her biri on sekiz metrekare');
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 2);
  assert.deepEqual(r.items.map((i) => [i.room, i.wallM2]), [['Yatak odası 1', 18], ['Yatak odası 2', 18]]);
});

test('mutfak 12,5 m2 tek kat, banyo tavan hariç 8 metrekare, malzeme müşteriden', () => {
  const r = parseJob('mutfak 12,5 m2 tek kat, banyo tavan hariç 8 metrekare, malzeme müşteriden', { defaultMaterial: 'usta' });
  assert.deepEqual(r.unparsed, []);
  assert.equal(r.items.length, 2);
  const [m, b] = r.items;
  assert.equal(m.room, 'Mutfak');
  assert.equal(m.wallM2, 12.5);
  assert.equal(m.coats, 1);
  assert.equal(m.materialBy, 'musteri');
  assert.equal(b.room, 'Banyo');
  assert.equal(b.wallM2, 8);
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
  assert.equal(it.wallM2, 20);
  assert.equal(it.primer, true);
  assert.equal(it.putty, true);
  assert.match(it.notes.join(' '), /ölçüden/);
});

test('4x5 ve 4\'e 5 ölçüleri', () => {
  assert.equal(one('hol 4x5').wallM2, 20);
  assert.equal(one('antre 3,5 x 2').wallM2, 7);
  assert.equal(one("salon 4'e 5 tek kat").wallM2, 20);
  assert.equal(one('balkon 3 e 4').wallM2, 12);
});

test('m² ve metre kare yazımları', () => {
  assert.equal(one('salon 30 m²').wallM2, 30);
  assert.equal(one('salon 30 m2').wallM2, 30);
  assert.equal(one('salon otuz metre kare').wallM2, 30);
  assert.equal(one('salon 30m2').wallM2, 30);
});

test('buçuk ve yüzlü sayılar', () => {
  assert.equal(one('salon on iki buçuk metrekare').wallM2, 12.5);
  assert.equal(one('salon yüz yirmi metrekare').wallM2, 120);
  assert.equal(one('oda yirmi beş metrekare').wallM2, 25);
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

test('zemin alanı söylenirse tavan alanı zemin olur, duvar girilmeli', () => {
  const it = one('salon zemin 20 metrekare tavan dahil');
  assert.equal(it.ceilingM2, 20);
  assert.equal(it.wallM2, 0);
  assert.match(it.notes.join(' '), /zemin/);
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
  assert.deepEqual(r.items.map((i) => [i.room, i.wallM2]), [['Salon', 25], ['Mutfak', 10]]);
});

test('boya türü notları', () => {
  const it = one('salon 20 metrekare silikonlu boya');
  assert.deepEqual(it.notes, ['silikonlu boya']);
  assert.deepEqual(one('banyo 6 metrekare yağlı boya').notes, ['yağlı boya']);
  assert.deepEqual(one('salon 20 metrekare plastik boya').notes, ['plastik boya']);
});

test('genel oda numaralanır', () => {
  const r = parseJob('oda 12 metrekare, oda 14 metrekare');
  assert.deepEqual(r.items.map((i) => i.room), ['Oda 1', 'Oda 2']);
});

test('büyük harf ve noktalama farkları (İ/ı)', () => {
  const it = one('SALON 25 METREKARE İKİ KAT');
  assert.equal(it.room, 'Salon');
  assert.equal(it.wallM2, 25);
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
