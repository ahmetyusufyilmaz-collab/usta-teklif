import { parseJob } from './parser.js';
import { priceQuote, toNum } from './pricing.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const numFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const fmtDate = (iso) => new Date(iso).toLocaleDateString('tr-TR');

const store = {
  get(k, d) { try { const v = localStorage.getItem('ut.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ut.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};

const DEFAULT_SETTINGS = { labour: '', ceiling: '', material: '', primer: '', putty: '', kdvOn: true, kdvRate: '20', validity: '15', defaultMaterial: 'musteri' };
const settings = { ...DEFAULT_SETTINGS, ...store.get('settings', {}) };
const painter = { name: '', phone: '', logo: '', ...store.get('painter', {}) };
const S = { items: [], quote: null };

const priceInput = (s = settings) => ({
  labourPerM2: toNum(s.labour), ceilingPerM2: toNum(s.ceiling), materialPerM2: toNum(s.material),
  primerPerM2: toNum(s.primer), puttyPerM2: toNum(s.putty), kdvEnabled: !!s.kdvOn, kdvRate: toNum(s.kdvRate),
});

/* ---------- Sekmeler ---------- */
function showTab(name) {
  $('#view-quote').hidden = true;
  $('#main').hidden = false;
  $$('[id^="tab-"]').forEach((el) => { el.hidden = el.id !== 'tab-' + name; });
  $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  if (name === 'history') renderHistory();
  window.scrollTo(0, 0);
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('#goSettings').addEventListener('click', (e) => { e.preventDefault(); showTab('settings'); });

/* ---------- Ses girişi ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const jobText = $('#jobText');
function appendText(t) {
  const cur = jobText.value.trimEnd();
  const sep = !cur ? '' : /[.,;]$/.test(cur) ? ' ' : ', ';
  jobText.value = cur + sep + t.trim();
}
if (!SR) {
  $('#mic').hidden = true;
  $('#micNote').hidden = false;
} else {
  let rec = null;
  let listening = false;
  const setUi = (on) => {
    listening = on;
    $('#mic').setAttribute('aria-pressed', String(on));
    $('#micLabel').textContent = on ? 'Dinliyorum... bitirmek için dokun' : 'Konuşmak için dokun';
    if (!on) $('#interim').textContent = '';
  };
  $('#mic').addEventListener('click', () => {
    if (listening) { rec.stop(); return; }
    rec = new SR();
    rec.lang = 'tr-TR';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onstart = () => setUi(true);
    rec.onend = () => setUi(false);
    rec.onerror = (e) => {
      setUi(false);
      const msg = e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verin ya da yazarak devam edin.'
        : e.error === 'no-speech' ? 'Ses duyulmadı, tekrar deneyin.' : 'Ses tanıma hatası: ' + e.error;
      $('#interim').textContent = msg;
    };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) appendText(r[0].transcript); else interim += r[0].transcript;
      }
      $('#interim').textContent = interim;
    };
    try { rec.start(); } catch { setUi(false); }
  });
}

$('#clearBtn').addEventListener('click', () => {
  jobText.value = '';
  S.items = [];
  $('#reviewCard').hidden = true;
  $('#quoteForm').hidden = true;
});
$('#parseBtn').addEventListener('click', () => {
  const text = jobText.value.trim();
  if (!text) { jobText.focus(); return; }
  const { items, unparsed } = parseJob(text, { defaultMaterial: settings.defaultMaterial });
  S.items = items;
  renderReview(unparsed);
});

/* ---------- Kontrol ekranı ---------- */
const blankItem = () => ({ room: 'Oda', wallM2: 0, ceiling: false, ceilingM2: 0, coats: 2, materialBy: settings.defaultMaterial === 'usta' ? 'usta' : 'musteri', primer: false, putty: false, notes: [] });
const numVal = (n) => (n === 0 || n == null ? '0' : String(n).replace('.', ','));

function renderReview(unparsed = []) {
  $('#reviewCard').hidden = false;
  $('#quoteForm').hidden = false;
  const u = $('#unparsed');
  u.hidden = !unparsed.length;
  u.innerHTML = unparsed.length
    ? '<strong>Anlaşılmayanlar (kontrol edin, gerekirse kalem ekleyin):</strong><ul>' + unparsed.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>'
    : '';
  $('#itemsBody').innerHTML = S.items.length ? S.items.map(rowHtml).join('') : '<tr><td colspan="10">Kalem yok. "Kalem ekle" ile ekleyin.</td></tr>';
  updateTotals();
}

function rowHtml(it, i) {
  const chk = (f, on) => `<input type="checkbox" data-f="${f}" aria-label="${f}" ${on ? 'checked' : ''}>`;
  return `<tr data-i="${i}">
    <td data-label="Oda"><input type="text" data-f="room" value="${esc(it.room)}">${it.notes?.length ? `<div class="small">${esc(it.notes.join('; '))}</div>` : ''}</td>
    <td data-label="Duvar m²"><input inputmode="decimal" data-f="wallM2" value="${numVal(it.wallM2)}"></td>
    <td data-label="Tavan boyanacak">${chk('ceiling', it.ceiling)}</td>
    <td data-label="Tavan m²"><input inputmode="decimal" data-f="ceilingM2" value="${numVal(it.ceilingM2)}"></td>
    <td data-label="Kat"><input inputmode="numeric" data-f="coats" value="${numVal(it.coats)}"></td>
    <td data-label="Boyayı usta alır">${chk('materialBy', it.materialBy === 'usta')}</td>
    <td data-label="Astar">${chk('primer', it.primer)}</td>
    <td data-label="Macun / alçı">${chk('putty', it.putty)}</td>
    <td data-label="Tutar" class="amount" data-amount></td>
    <td data-label=""><button type="button" class="del" data-del aria-label="Kalemi sil">Sil</button></td>
  </tr>`;
}

function updateTotals() {
  const q = priceQuote(S.items, priceInput());
  $$('#itemsBody tr[data-i]').forEach((tr) => {
    const l = q.lines[Number(tr.dataset.i)];
    $('[data-amount]', tr).textContent = l ? money.format(l.total) : '';
  });
  $('#liveTotals').innerHTML = totalsHtml(q);
  const noPrice = !priceInput().labourPerM2 && !priceInput().ceilingPerM2 && !priceInput().materialPerM2;
  $('#noPrice').hidden = !noPrice;
}

function totalsHtml(q) {
  return `<dt>Ara toplam</dt><dd>${money.format(q.subtotal)}</dd>` +
    (q.kdvRate ? `<dt>KDV (%${numFmt.format(q.kdvRate)})</dt><dd>${money.format(q.kdv)}</dd>` : '') +
    `<dt class="grand">Toplam</dt><dd class="grand">${money.format(q.total)}</dd>`;
}

const body = $('#itemsBody');
function onEdit(e) {
  const el = e.target;
  const f = el.dataset.f;
  if (!f) return;
  const tr = el.closest('tr');
  const it = S.items[Number(tr.dataset.i)];
  if (!it) return;
  if (el.type === 'checkbox') {
    if (f === 'materialBy') it.materialBy = el.checked ? 'usta' : 'musteri';
    else it[f] = el.checked;
  } else if (f === 'room') {
    it.room = el.value;
  } else {
    const v = toNum(el.value);
    if (f === 'wallM2' && toNum(it.ceilingM2) === toNum(it.wallM2)) {
      it.ceilingM2 = v;
      $('[data-f="ceilingM2"]', tr).value = el.value;
    }
    it[f] = f === 'coats' ? Math.max(0, Math.round(v)) : v;
  }
  updateTotals();
}
body.addEventListener('input', onEdit);
body.addEventListener('change', onEdit);
body.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-del]');
  if (!btn) return;
  S.items.splice(Number(btn.closest('tr').dataset.i), 1);
  renderReview(currentUnparsed());
});
$('#addItem').addEventListener('click', () => {
  S.items.push(blankItem());
  renderReview(currentUnparsed());
  const rows = $$('#itemsBody tr[data-i]');
  rows[rows.length - 1]?.querySelector('input')?.focus();
});
function currentUnparsed() {
  return $$('#unparsed li').map((li) => li.textContent);
}

/* ---------- Teklif ---------- */
function describe(it) {
  const parts = [`${numFmt.format(toNum(it.wallM2))} m² duvar`];
  if (it.ceiling) parts.push(`${numFmt.format(toNum(it.ceilingM2))} m² tavan`);
  parts.push(`${toNum(it.coats)} kat`);
  parts.push(it.materialBy === 'usta' ? 'boya dahil' : 'boya müşteriden');
  if (it.primer) parts.push('astar');
  if (it.putty) parts.push('macun/alçı');
  const extra = (it.notes || []).filter((n) => /boya$/.test(n));
  return parts.join(', ') + (extra.length ? ' (' + extra.join(', ') + ')' : '');
}

function renderQuote(q) {
  const pr = priceQuote(q.items, q.prices);
  const validity = q.validity;
  const rows = q.items.map((it, i) => `<tr><td><strong>${esc(it.room)}</strong><div class="det">${esc(describe(it))}</div></td><td class="r">${money.format(pr.lines[i].total)}</td></tr>`).join('');
  $('#quote').innerHTML = `
    <header>
      <div class="who">${painter.logo ? `<img src="${esc(painter.logo)}" alt="Logo">` : ''}
        <div><h3>${esc(painter.name || 'Boya işleri')}</h3>${painter.phone ? `<div>Tel: ${esc(painter.phone)}</div>` : ''}</div></div>
      <div class="meta"><strong>TEKLİF</strong><br>No: ${esc(q.no)}<br>Tarih: ${esc(fmtDate(q.date))}</div>
    </header>
    <div><strong>Müşteri:</strong> ${esc(q.customer || '-')}<br><strong>Adres:</strong> ${esc(q.address || '-')}</div>
    <table><thead><tr><th>Kalem</th><th class="r">Tutar</th></tr></thead><tbody>${rows}</tbody></table>
    <dl class="totals">${totalsHtml(pr)}</dl>
    <p class="terms">Bu teklif ${esc(fmtDate(q.date))} tarihinden itibaren ${esc(validity)} gün geçerlidir.
      ${pr.kdvRate ? 'Toplam tutara KDV dahildir.' : 'Tutarlara KDV dahil değildir.'}
      Kesin ölçüler iş başında yerinde doğrulanır; kapsam dışı işler ayrıca fiyatlandırılır.</p>`;
  $('#main').hidden = true;
  $('#view-quote').hidden = false;
  window.scrollTo(0, 0);
}

function waText(q) {
  const pr = priceQuote(q.items, q.prices);
  const lines = q.items.map((it, i) => `- ${it.room}: ${describe(it)} = ${money.format(pr.lines[i].total)}`);
  return [
    `*Teklif No ${q.no}* - ${painter.name || 'Boya işleri'}`,
    q.customer ? `Müşteri: ${q.customer}` : '',
    q.address ? `Adres: ${q.address}` : '',
    '', ...lines, '',
    `Ara toplam: ${money.format(pr.subtotal)}`,
    pr.kdvRate ? `KDV (%${numFmt.format(pr.kdvRate)}): ${money.format(pr.kdv)}` : '',
    `*Toplam: ${money.format(pr.total)}*`,
    `Geçerlilik: ${q.validity} gün`,
    painter.phone ? `Tel: ${painter.phone}` : '',
  ].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i > 0)).join('\n');
}

$('#makeQuote').addEventListener('click', () => {
  if (!S.items.length) { $('#addItem').focus(); return; }
  const no = (Number(store.get('counter', 0)) || 0) + 1;
  store.set('counter', no);
  const q = {
    no, date: new Date().toISOString(),
    customer: $('#custName').value.trim(), address: $('#custAddr').value.trim(),
    items: JSON.parse(JSON.stringify(S.items)), prices: priceInput(), validity: toNum(settings.validity) || 15,
  };
  q.total = priceQuote(q.items, q.prices).total;
  S.quote = q;
  const hist = [q, ...store.get('history', [])].slice(0, 20);
  store.set('history', hist);
  renderQuote(q);
});
$('#btnPrint').addEventListener('click', () => window.print());
$('#btnWa').addEventListener('click', () => {
  if (S.quote) window.open('https://wa.me/?text=' + encodeURIComponent(waText(S.quote)), '_blank', 'noopener');
});
$('#btnBack').addEventListener('click', () => {
  if (S.quote) { S.items = JSON.parse(JSON.stringify(S.quote.items)); $('#custName').value = S.quote.customer; $('#custAddr').value = S.quote.address; }
  showTab('new');
  renderReview([]);
});

/* ---------- Geçmiş ---------- */
function renderHistory() {
  const hist = store.get('history', []);
  $('#historyList').innerHTML = hist.length
    ? hist.map((q, i) => `<li><button type="button" data-h="${i}">No ${esc(q.no)} · ${esc(q.customer || 'Müşteri adı yok')}<br><small>${esc(fmtDate(q.date))} · ${money.format(q.total || 0)}</small></button></li>`).join('')
    : '<li class="note">Henüz teklif yok.</li>';
}
$('#historyList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-h]');
  if (!b) return;
  const q = store.get('history', [])[Number(b.dataset.h)];
  if (q) { S.quote = q; renderQuote(q); }
});

/* ---------- Ayarlar ---------- */
$$('[data-set]').forEach((el) => {
  const k = el.dataset.set;
  if (el.type === 'checkbox') el.checked = !!settings[k]; else el.value = settings[k] ?? '';
  el.addEventListener('input', () => {
    settings[k] = el.type === 'checkbox' ? el.checked : el.value;
    store.set('settings', settings);
    if (!$('#reviewCard').hidden) updateTotals();
  });
  el.addEventListener('change', () => el.dispatchEvent(new Event('input')));
});
$$('[data-painter]').forEach((el) => {
  el.value = painter[el.dataset.painter] || '';
  el.addEventListener('input', () => { painter[el.dataset.painter] = el.value; store.set('painter', painter); });
});

function showLogo() {
  $('#logoPrev').innerHTML = painter.logo ? `<img src="${esc(painter.logo)}" alt="Logo önizleme">` : '';
  $('#logoClear').hidden = !painter.logo;
}
function fileToLogo(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, 300 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/png'));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
$('#p-logo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    painter.logo = await fileToLogo(file);
    if (!store.set('painter', painter)) { painter.logo = ''; $('#saveNote').textContent = 'Logo kaydedilemedi (depolama dolu).'; }
  } catch { $('#saveNote').textContent = 'Logo okunamadı.'; }
  showLogo();
});
$('#logoClear').addEventListener('click', () => { painter.logo = ''; store.set('painter', painter); $('#p-logo').value = ''; showLogo(); });
showLogo();

/* ---------- Çevrimdışı ---------- */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
