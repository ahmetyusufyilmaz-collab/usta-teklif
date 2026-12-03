// Usta Teklif - saf fiyat hesabı (DOM yok).
// Fiyat varsayılanı yoktur: girilmeyen birim fiyat 0 sayılır.

export function toNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/** "50.000" / "50.000,5" / "50000" / "12,5" -> sayı (Türkçe binlik noktası desteklenir) */
export function parseMoney(v) {
  if (typeof v === 'number') return toNum(v);
  let s = String(v ?? '').trim().replace(/\s/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return toNum(s);
}

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const pm = (v) => Math.max(0, parseMoney(v)); // fiyat girdileri: Türkçe biçim, negatif yok
const pos = (v) => Math.max(0, toNum(v));

/**
 * prices: { labourPerM2, ceilingPerM2, materialPerM2, primerPerM2, puttyPerM2, kdvEnabled, kdvRate }
 * labour/ceiling/material: kat başına TL/m²; astar ve macun: TL/m² (tek seferlik).
 */
export function priceQuote(items, prices = {}, opts = {}) {
  const p = {
    labour: pm(prices.labourPerM2),
    ceiling: pm(prices.ceilingPerM2),
    material: pm(prices.materialPerM2),
    primer: pm(prices.primerPerM2),
    putty: pm(prices.puttyPerM2),
  };
  const kdvRate = prices.kdvEnabled ? pm(prices.kdvRate) : 0;

  const lines = (items || []).map((it) => {
    const wall = pos(it.wallM2);
    const ceilArea = it.ceiling ? pos(it.ceilingM2) : 0;
    const coats = pos(it.coats);
    const surface = wall + ceilArea;
    const labour = round2(wall * coats * p.labour);
    const ceiling = round2(ceilArea * coats * p.ceiling);
    const material = it.materialBy === 'usta' ? round2(surface * coats * p.material) : 0;
    const primer = it.primer ? round2(surface * p.primer) : 0;
    const putty = it.putty ? round2(surface * p.putty) : 0;
    return {
      room: it.room,
      labour, ceiling, material, primer, putty,
      total: round2(labour + ceiling + material + primer + putty),
    };
  });

  // Götürü toplam girildiyse hesaplanan ara toplamın yerine geçer; KDV üstüne eklenir.
  const calculatedSubtotal = round2(lines.reduce((a, l) => a + l.total, 0));
  const lump = pm(opts.lumpSum);
  const isLumpSum = lump > 0;
  const subtotal = isLumpSum ? round2(lump) : calculatedSubtotal;
  const kdv = round2(subtotal * kdvRate / 100);
  return { lines, calculatedSubtotal, isLumpSum, subtotal, kdvRate, kdv, total: round2(subtotal + kdv) };
}

export const PRICE_LABELS = {
  labour: 'İşçilik (TL/m²)',
  ceiling: 'Tavan işçiliği (TL/m²)',
  material: 'Boya malzemesi (TL/m²)',
  primer: 'Astar (TL/m²)',
  putty: 'Macun / alçı (TL/m²)',
};

/** Kalemlerin kullandığı ama 0 (girilmemiş) olan birim fiyatlar: [{key, label}] */
export function missingPrices(items, prices = {}) {
  const val = {
    labour: pm(prices.labourPerM2), ceiling: pm(prices.ceilingPerM2), material: pm(prices.materialPerM2),
    primer: pm(prices.primerPerM2), putty: pm(prices.puttyPerM2),
  };
  const used = new Set();
  for (const it of items || []) {
    const coats = toNum(it.coats);
    if (toNum(it.wallM2) > 0 && coats > 0) used.add('labour');
    if (it.ceiling && toNum(it.ceilingM2) > 0 && coats > 0) used.add('ceiling');
    const surface = toNum(it.wallM2) + (it.ceiling ? toNum(it.ceilingM2) : 0);
    if (it.materialBy === 'usta' && surface > 0 && coats > 0) used.add('material');
    if (it.primer && surface > 0) used.add('primer');
    if (it.putty && surface > 0) used.add('putty');
  }
  return Object.keys(PRICE_LABELS).filter((k) => used.has(k) && val[k] === 0).map((key) => ({ key, label: PRICE_LABELS[key] }));
}
