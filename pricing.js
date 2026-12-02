// Usta Teklif - saf fiyat hesabı (DOM yok).
// Fiyat varsayılanı yoktur: girilmeyen birim fiyat 0 sayılır.

export function toNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * prices: { labourPerM2, ceilingPerM2, materialPerM2, primerPerM2, puttyPerM2, kdvEnabled, kdvRate }
 * labour/ceiling/material: kat başına TL/m²; astar ve macun: TL/m² (tek seferlik).
 */
export function priceQuote(items, prices = {}) {
  const p = {
    labour: toNum(prices.labourPerM2),
    ceiling: toNum(prices.ceilingPerM2),
    material: toNum(prices.materialPerM2),
    primer: toNum(prices.primerPerM2),
    putty: toNum(prices.puttyPerM2),
  };
  const kdvRate = prices.kdvEnabled ? toNum(prices.kdvRate) : 0;

  const lines = (items || []).map((it) => {
    const wall = toNum(it.wallM2);
    const ceilArea = it.ceiling ? toNum(it.ceilingM2) : 0;
    const coats = toNum(it.coats);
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

  const subtotal = round2(lines.reduce((a, l) => a + l.total, 0));
  const kdv = round2(subtotal * kdvRate / 100);
  return { lines, subtotal, kdvRate, kdv, total: round2(subtotal + kdv) };
}
