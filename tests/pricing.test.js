import test from 'node:test';
import assert from 'node:assert/strict';
import { priceQuote, toNum, missingPrices } from '../pricing.js';

const prices = {
  labourPerM2: 100, ceilingPerM2: 120, materialPerM2: 40,
  primerPerM2: 30, puttyPerM2: 50, kdvEnabled: true, kdvRate: 20,
};
const item = (o = {}) => ({
  room: 'Salon', wallM2: 10, ceiling: false, ceilingM2: 10, coats: 2,
  materialBy: 'musteri', primer: false, putty: false, notes: [], ...o,
});

test('sadece işçilik', () => {
  const q = priceQuote([item()], { ...prices, kdvEnabled: false });
  assert.equal(q.lines[0].labour, 2000);
  assert.equal(q.subtotal, 2000);
  assert.equal(q.kdv, 0);
  assert.equal(q.total, 2000);
});

test('tavan ve malzeme (usta)', () => {
  const q = priceQuote([item({ ceiling: true, ceilingM2: 5, materialBy: 'usta' })], { ...prices, kdvEnabled: false });
  const l = q.lines[0];
  assert.equal(l.labour, 2000);
  assert.equal(l.ceiling, 5 * 2 * 120);
  assert.equal(l.material, (10 + 5) * 2 * 40);
  assert.equal(l.total, 2000 + 1200 + 1200);
});

test('müşteri malzemesi: malzeme bedeli yok', () => {
  const q = priceQuote([item({ materialBy: 'musteri' })], prices);
  assert.equal(q.lines[0].material, 0);
});

test('astar ve macun yüzey alanı üzerinden tek sefer', () => {
  const q = priceQuote([item({ primer: true, putty: true, ceiling: true, ceilingM2: 10 })], { ...prices, kdvEnabled: false });
  assert.equal(q.lines[0].primer, 20 * 30);
  assert.equal(q.lines[0].putty, 20 * 50);
});

test('KDV hesabı ve toplam', () => {
  const q = priceQuote([item(), item({ room: 'Mutfak', wallM2: 5, coats: 1 })], prices);
  assert.equal(q.subtotal, 2500);
  assert.equal(q.kdvRate, 20);
  assert.equal(q.kdv, 500);
  assert.equal(q.total, 3000);
});

test('KDV kapalıyken oran 0', () => {
  const q = priceQuote([item()], { ...prices, kdvEnabled: false });
  assert.equal(q.kdvRate, 0);
  assert.equal(q.total, q.subtotal);
});

test('2 ondalığa yuvarlama', () => {
  const q = priceQuote([item({ wallM2: 12.5, coats: 1 })], { labourPerM2: 33.333, kdvEnabled: true, kdvRate: 20 });
  assert.equal(q.lines[0].labour, 416.66);
  assert.equal(q.subtotal, 416.66);
  assert.equal(q.kdv, 83.33);
  assert.equal(q.total, 499.99);
});

test('fiyatlar girilmemişse 0 (uydurma varsayılan yok)', () => {
  const q = priceQuote([item()], {});
  assert.equal(q.total, 0);
  assert.equal(priceQuote([], prices).total, 0);
});

test('toNum virgül ve geçersiz girdi', () => {
  assert.equal(toNum('12,5'), 12.5);
  assert.equal(toNum(''), 0);
  assert.equal(toNum('abc'), 0);
  assert.equal(toNum(undefined), 0);
});

test('götürü toplam hesaplananın yerine geçer, KDV üstüne biner', () => {
  const q = priceQuote([item()], prices, { lumpSum: 5000 });
  assert.equal(q.isLumpSum, true);
  assert.equal(q.calculatedSubtotal, 2000);
  assert.equal(q.subtotal, 5000);
  assert.equal(q.kdv, 1000);
  assert.equal(q.total, 6000);
  const n = priceQuote([item()], prices, { lumpSum: '' });
  assert.equal(n.isLumpSum, false);
  assert.equal(n.subtotal, 2000);
});

test('götürü toplam KDV kapalıyken olduğu gibi', () => {
  const q = priceQuote([item()], { ...prices, kdvEnabled: false }, { lumpSum: '4.000'.replace('.', '') });
  assert.equal(q.total, 4000);
});

test('eksik fiyat uyarıları yalnız kullanılan fiyatlar için', () => {
  const keys = (items, p) => missingPrices(items, p).map((x) => x.key);
  assert.deepEqual(keys([item()], {}), ['labour']);
  assert.deepEqual(keys([item()], { labourPerM2: 100 }), []);
  assert.deepEqual(keys([item({ ceiling: true, ceilingM2: 5 })], { labourPerM2: 100 }), ['ceiling']);
  assert.deepEqual(keys([item({ ceiling: false })], { labourPerM2: 100 }), []);
  assert.deepEqual(keys([item({ materialBy: 'usta', primer: true, putty: true })], { labourPerM2: 100 }), ['material', 'primer', 'putty']);
  assert.deepEqual(keys([item({ materialBy: 'musteri' })], { labourPerM2: 100 }), []);
});

test('parseMoney Türkçe biçimleri', async () => {
  const { parseMoney } = await import('../pricing.js');
  assert.equal(parseMoney('50.000'), 50000);
  assert.equal(parseMoney('50.000,5'), 50000.5);
  assert.equal(parseMoney('12,5'), 12.5);
  assert.equal(parseMoney('45000'), 45000);
  assert.equal(parseMoney(''), 0);
});

test('C8: lumpSum ve fiyatlar Türkçe binlik biçimiyle okunur, negatif 0 olur', () => {
  const q = priceQuote([item()], { ...prices, kdvEnabled: false }, { lumpSum: '50.000' });
  assert.equal(q.subtotal, 50000);
  const p = priceQuote([item({ wallM2: 10, coats: 1 })], { labourPerM2: '1.500', kdvEnabled: false });
  assert.equal(p.subtotal, 15000);
  assert.equal(priceQuote([item()], { labourPerM2: -100 }).total, 0);
  assert.equal(priceQuote([item()], prices, { lumpSum: -5 }).isLumpSum, false);
  assert.equal(priceQuote([item({ wallM2: -10 })], prices).total, 0);
});
