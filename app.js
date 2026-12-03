import { parseJob } from './parser.js';
import { priceQuote, toNum, parseMoney, missingPrices, round2 } from './pricing.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const moneyFmt = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const numberFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
// innerHTML'e giren her değer kaçışlanır (localStorage'dan gelen sayılar dahil).
const money = { format: (n) => esc(moneyFmt.format(Number(n) || 0)) };
const numFmt = { format: (n) => esc(numberFmt.format(Number(n) || 0)) };
const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleDateString('tr-TR'); };
const plainMoney = (n) => moneyFmt.format(Number(n) || 0);

/* ---------- Depolama ve bildirim ---------- */
let toastTimer = null;
function notify(msg, tone = 'err') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast ' + tone;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, tone === 'ok' ? 2200 : 6000);
}
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const store = {
  get(k, d) { try { const v = localStorage.getItem('ut.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) {
    try { localStorage.setItem('ut.' + k, JSON.stringify(v)); return true; } catch (e) {
      const quota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
      notify(quota ? 'Kayıt yapılamadı: cihaz depolaması dolu. Eski teklifleri ya da logoyu silin.' : 'Kayıt yapılamadı: tarayıcı depolamaya izin vermiyor (gizli sekme olabilir). Ayarlar bu oturumdan sonra kaybolur.');
      return false;
    }
  },
};

const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const safeLogo = (s) => (typeof s === 'string' && LOGO_RE.test(s) ? s : '');

const DEFAULT_SETTINGS = {
  labour: '', ceiling: '', material: '', primer: '', putty: '', kdvOn: false, kdvRate: '20', validity: '15',
  wallFactor: '3', roomWallFactor: '2.5', roomHeight: '2.6', defaultMaterial: 'musteri',
  kapora: '', duration: '', warranty: '', brand: '',
};
const settings = { ...DEFAULT_SETTINGS, ...store.get('settings', {}) };
const painter = { name: '', phone: '', ...store.get('painter', {}) };
painter.name = String(painter.name ?? '');
painter.phone = String(painter.phone ?? '');
painter.logo = safeLogo(painter.logo);
const S = { items: [], quote: null };

const priceInput = (s = settings) => ({
  labourPerM2: parseMoney(s.labour), ceilingPerM2: parseMoney(s.ceiling), materialPerM2: parseMoney(s.material),
  primerPerM2: parseMoney(s.primer), puttyPerM2: parseMoney(s.putty), kdvEnabled: !!s.kdvOn, kdvRate: parseMoney(s.kdvRate),
});

/* ---------- Sekmeler ve adımlar ---------- */
function setStep(n) {
  $$('#steps li').forEach((li) => {
    const s = Number(li.dataset.step);
    li.classList.toggle('done', s < n);
    if (s === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
}
const PRICE_KEYS = ['labour', 'ceiling', 'material', 'primer', 'putty'];
function updateWelcome() {
  $('#welcome').hidden = PRICE_KEYS.some((k) => parseMoney(settings[k]) > 0);
}
function showTab(name) {
  $('#view-quote').hidden = true;
  $('#main').hidden = false;
  document.body.classList.remove('has-actions');
  $('#steps').hidden = name !== 'new';
  if (name === 'new') setStep($('#reviewCard').hidden ? 1 : 2);
  $$('[id^="tab-"]').forEach((el) => { el.hidden = el.id !== 'tab-' + name; });
  $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  if (name === 'history') renderHistory();
  window.scrollTo(0, 0);
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { e.preventDefault(); showTab(go.dataset.go); }
});

/* ---------- Ses girişi ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const jobText = $('#jobText');
function appendText(t) {
  const add = t.trim();
  if (!add) return;
  const cur = jobText.value.trimEnd();
  const sep = !cur ? '' : /[.,;]$/.test(cur) ? ' ' : ', ';
  jobText.value = cur + sep + add;
}
if (!SR) {
  $('#mic').hidden = true;
  $('#micNote').hidden = false;
} else {
  let rec = null;
  let listening = false;
  let errMsg = '';
  let lastFinal = -1; // Android sürekli modda aynı sonucu tekrar gönderebilir
  let lastText = '';
  const setUi = (on) => {
    listening = on;
    const mic = $('#mic');
    mic.setAttribute('aria-pressed', String(on));
    mic.dataset.state = on ? 'listening' : errMsg ? 'error' : 'idle';
    $('#micLabel').textContent = on ? 'Dinliyorum… bitirmek için dokun' : errMsg ? 'Tekrar denemek için dokun' : 'Konuşmak için dokun';
    if (!on && !errMsg) $('#interim').textContent = '';
  };
  $('#mic').addEventListener('click', () => {
    if (listening) { rec.stop(); return; }
    errMsg = '';
    lastFinal = -1;
    lastText = '';
    $('#interim').textContent = '';
    rec = new SR();
    rec.lang = 'tr-TR';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onstart = () => setUi(true);
    rec.onend = () => setUi(false);
    rec.onerror = (e) => {
      errMsg = e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verin ya da yazarak devam edin.'
        : e.error === 'no-speech' ? 'Ses duyulmadı, tekrar deneyin.'
          : e.error === 'aborted' ? '' : 'Ses tanıma hatası: ' + e.error;
      $('#interim').textContent = errMsg;
      setUi(false);
    };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          if (i <= lastFinal) continue;
          lastFinal = i;
          const txt = r[0].transcript.trim();
          if (txt && txt !== lastText) { appendText(txt); lastText = txt; }
        } else interim += r[0].transcript;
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
  setStep(1);
});

const QFIELDS = { kapora: '#q-kapora', duration: '#q-duration', warranty: '#q-warranty', brand: '#q-brand' };
function fillQuoteDefaults() {
  for (const [k, sel] of Object.entries(QFIELDS)) $(sel).value = settings[k] ?? '';
}

$('#parseBtn').addEventListener('click', () => {
  const text = jobText.value.trim();
  if (!text) { jobText.focus(); return; }
  const { items, unparsed } = parseJob(text, {
    defaultMaterial: settings.defaultMaterial,
    wallFactor: parseMoney(settings.wallFactor) || 3,
    roomWallFactor: parseMoney(settings.roomWallFactor) || 2.5,
    roomHeight: parseMoney(settings.roomHeight) || 2.6,
  });
  S.items = items;
  fillQuoteDefaults();
  renderReview(unparsed);
});

/* ---------- Kontrol ekranı ---------- */
const blankItem = () => ({ room: 'Oda', floorM2: null, materialSet: false, wallM2: 0, ceiling: false, ceilingM2: 0, coats: 2, materialBy: settings.defaultMaterial === 'usta' ? 'usta' : 'musteri', primer: false, putty: false, notes: [] });
const numVal = (n) => (n === 0 || n == null ? '0' : String(n).replace('.', ','));

function renderReview(unparsed = []) {
  $('#reviewCard').hidden = false;
  $('#quoteForm').hidden = false;
  setStep(2);
  const u = $('#unparsed');
  u.hidden = !unparsed.length;
  u.innerHTML = unparsed.length
    ? `<span class="notice-head">${icon('info')}Anlaşılmayanlar</span><span>Kontrol edin, gerekirse kalem ekleyin:</span><ul>` + unparsed.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>'
    : '';
  $('#itemsBody').innerHTML = S.items.length ? S.items.map(rowHtml).join('') : '<p class="empty">Kalem yok. "Kalem ekle" ile ekleyin.</p>';
  updateTotals();
}

const areaMissing = (it) => !(toNum(it.wallM2) > 0 || (it.ceiling && toNum(it.ceilingM2) > 0));
const matText = (it) => (it.materialBy === 'usta' ? 'usta alır' : 'müşteri alır');

function rowHtml(it, i) {
  const sw = (f, on, label) => `<label class="chip"><input type="checkbox" class="vh" role="switch" data-f="${esc(f)}" ${on ? 'checked' : ''}><span class="chip-ui"><span class="mini" aria-hidden="true"></span>${esc(label)}</span></label>`;
  const sel = it.materialSet ? it.materialBy : '';
  const rad = (v, label) => `<label><input type="radio" class="vh" name="mat-${esc(i)}" data-f="materialBy" value="${esc(v)}" ${sel === v ? 'checked' : ''}><span>${esc(label)}</span></label>`;
  const notes = Array.isArray(it.notes) ? it.notes : [];
  return `<article class="item" data-i="${esc(i)}">
    <div class="item-head">
      <input type="text" class="room" data-f="room" aria-label="Oda adı" value="${esc(it.room)}">
      <button type="button" class="del" data-del aria-label="Kalemi sil">${icon('trash')}</button>
    </div>
    <div class="item-flags"><span class="badge" data-badge hidden>${icon('alert')}ölçü eksik</span>${notes.length ? `<span class="small">${esc(notes.join('; '))}</span>` : ''}</div>
    <div class="item-body">
      <div class="fields">
        <label class="fld"><span>Duvar</span><span class="inp"><input inputmode="decimal" data-f="wallM2" value="${esc(numVal(it.wallM2))}"><span class="unit">m²</span></span></label>
        <label class="fld" data-ceilfld><span>Tavan</span><span class="inp"><input inputmode="decimal" data-f="ceilingM2" value="${esc(numVal(it.ceilingM2))}"><span class="unit">m²</span></span></label>
        <label class="fld"><span>Kat</span><input inputmode="numeric" data-f="coats" value="${esc(numVal(it.coats))}"></label>
      </div>
      <div>
        <div class="switches">${sw('ceiling', it.ceiling, 'Tavan')}${sw('primer', it.primer, 'Astar')}${sw('putty', it.putty, 'Macun / alçı')}</div>
        <fieldset class="matcell"><legend>Boya kimden?</legend>
          <div class="seg">${rad('usta', 'Usta alır')}${rad('musteri', 'Müşteri alır')}</div>
          <div class="small" data-matnote></div>
        </fieldset>
      </div>
    </div>
    <div class="item-foot"><span>Tutar</span><strong data-amount></strong></div>
  </article>`;
}

const lumpValue = () => Math.max(0, parseMoney($('#lumpSum').value));
const currentQuotePricing = () => priceQuote(S.items, priceInput(), { lumpSum: lumpValue() });

function updateTotals() {
  const q = currentQuotePricing();
  $$('#itemsBody [data-i]').forEach((tr) => {
    const idx = Number(tr.dataset.i);
    const l = q.lines[idx];
    const it = S.items[idx];
    $('[data-amount]', tr).innerHTML = l ? money.format(l.total) : '';
    const miss = areaMissing(it);
    tr.classList.toggle('no-area', miss);
    $('[data-badge]', tr).hidden = !miss;
    tr.classList.toggle('need-mat', !it.materialSet);
    $('[data-ceilfld]', tr).classList.toggle('off', !it.ceiling);
    $('[data-matnote]', tr).textContent = it.materialSet ? '' : 'belirtilmedi, şimdilik ' + matText(it) + ' sayılıyor';
  });
  $('#liveTotals').innerHTML = totalsHtml(q) + (q.isLumpSum ? `<dt class="sub">Hesaplanan ara toplam</dt><dd class="sub">${money.format(q.calculatedSubtotal)}</dd>` : '');
  countUp($('#liveTotals dd.grand'), q.total);
  $('#calcHint').textContent = 'Hesaplanan ara toplam: ' + plainMoney(q.calculatedSubtotal) + (q.isLumpSum ? ' (götürü toplam kullanılacak)' : '');
  // Götürü toplamda birim fiyat eksikliği teklifi etkilemez: uyarı gösterilmez.
  const mp = q.isLumpSum ? [] : missingPrices(S.items, priceInput());
  const box = $('#noPrice');
  box.hidden = !mp.length;
  box.innerHTML = mp.length
    ? `<span class="notice-head">${icon('alert')}Eksik birim fiyat</span><span>${mp.map((x) => esc(x.label)).join(', ')}. Bu fiyat 0 olduğu için ilgili tutarlar 0 TL görünür.</span><span><button type="button" class="btn-mini" data-go="settings">Ayarlar'a git ${icon('arrow')}</button></span>`
    : '';
  const bad = S.items.filter(areaMissing).map((x) => x.room);
  const na = $('#noArea');
  na.hidden = !bad.length;
  na.innerHTML = bad.length ? `<span class="notice-head">${icon('alert')}Ölçü eksik</span><span>${esc(bad.join(', '))}: alanı girin ya da kalemi silin; aksi halde teklif oluşturulamaz.</span>` : '';
}

// Toplam değişince kısa sayaç animasyonu (hareket azaltmada kapalı).
let shownTotal = 0;
let countRaf = 0;
function countUp(el, target) {
  cancelAnimationFrame(countRaf);
  const from = shownTotal;
  shownTotal = target;
  if (!el) return;
  if (reduceMotion() || from === target || typeof requestAnimationFrame !== 'function') { el.textContent = plainMoney(target); return; }
  const t0 = performance.now();
  const dur = 450;
  el.textContent = plainMoney(from);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = plainMoney(k < 1 ? from + (target - from) * e : target);
    if (k < 1) countRaf = requestAnimationFrame(step);
  };
  countRaf = requestAnimationFrame(step);
}

function totalsHtml(q) {
  return `<dt>Ara toplam</dt><dd>${money.format(q.subtotal)}</dd>` +
    (q.kdvRate ? `<dt>KDV (%${numFmt.format(q.kdvRate)})</dt><dd>${money.format(q.kdv)}</dd>` : '') +
    `<dt class="grand">Toplam${q.kdvRate ? ' (KDV dahil)' : ''}</dt><dd class="grand">${money.format(q.total)}</dd>`;
}

const body = $('#itemsBody');
function onEdit(e) {
  const el = e.target;
  const f = el.dataset.f;
  if (!f) return;
  const tr = el.closest('[data-i]');
  const it = S.items[Number(tr.dataset.i)];
  if (!it) return;
  if (el.type === 'checkbox') {
    it[f] = el.checked;
  } else if (f === 'materialBy') {
    if (el.value) { it.materialBy = el.value; it.materialSet = true; }
    else { it.materialBy = settings.defaultMaterial === 'usta' ? 'usta' : 'musteri'; it.materialSet = false; }
  } else if (f === 'room') {
    it.room = el.value;
  } else {
    const v = Math.max(0, parseMoney(el.value));
    if (f === 'wallM2' && toNum(it.ceilingM2) === toNum(it.wallM2)) {
      it.ceilingM2 = v;
      $('[data-f="ceilingM2"]', tr).value = el.value;
    }
    it[f] = f === 'coats' ? Math.round(v) : v;
  }
  updateTotals();
}
body.addEventListener('input', onEdit);
body.addEventListener('change', onEdit);
body.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-del]');
  if (!btn) return;
  S.items.splice(Number(btn.closest('[data-i]').dataset.i), 1);
  renderReview(currentUnparsed());
});
$('#addItem').addEventListener('click', () => {
  S.items.push(blankItem());
  renderReview(currentUnparsed());
  const rows = $$('#itemsBody [data-i]');
  rows[rows.length - 1]?.querySelector('input')?.focus();
});
function currentUnparsed() {
  return $$('#unparsed li').map((li) => li.textContent);
}

/* ---------- Teklif ---------- */
function describe(it) {
  const parts = [`${numberFmt.format(toNum(it.wallM2))} m² duvar`];
  if (it.ceiling) parts.push(`${numberFmt.format(toNum(it.ceilingM2))} m² tavan`);
  parts.push(`${toNum(it.coats)} kat`);
  parts.push(it.materialBy === 'usta' ? 'boya dahil' : 'boya müşteriden');
  if (it.primer) parts.push('astar');
  if (it.putty) parts.push('macun/alçı');
  const notes = Array.isArray(it.notes) ? it.notes : [];
  const extra = notes.filter((n) => /boya$/.test(n) || /hariç$/.test(n));
  return parts.join(', ') + (extra.length ? ' (' + extra.join(', ') + ')' : '');
}

// Kapora ve şartlar: [{label, value}]
function extraLines(q, pr) {
  const out = [];
  const pct = Math.min(100, Math.max(0, parseMoney(q.kapora)));
  if (pct > 0) out.push({ label: 'Kapora', value: `%${numberFmt.format(pct)} (${plainMoney(round2(pr.total * pct / 100))})` });
  if (String(q.duration ?? '').trim()) out.push({ label: 'İş süresi', value: `${String(q.duration).trim()} gün` });
  if (String(q.warranty ?? '').trim()) out.push({ label: 'İşçilik garantisi', value: String(q.warranty).trim() });
  if (String(q.brand ?? '').trim()) out.push({ label: 'Boya', value: String(q.brand).trim() });
  return out;
}
const kdvLine = (pr) => (pr.kdvRate ? 'Fiyatlara KDV dahildir.' : 'Fiyatlara KDV hariçtir.');

function renderQuote(q) {
  const pr = priceQuote(q.items, q.prices, { lumpSum: q.lumpSum });
  const showLines = !!q.showBreakdown && !pr.isLumpSum;
  const rows = q.items.map((it, i) => `<tr><td><strong>${esc(it.room)}</strong><div class="det">${esc(describe(it))}</div></td>${showLines ? `<td class="r">${money.format(pr.lines[i].total)}</td>` : ''}</tr>`).join('');
  const dl = pr.kdvRate
    ? `<dl class="totals"><dt>Ara toplam</dt><dd>${money.format(pr.subtotal)}</dd><dt>KDV (%${numFmt.format(pr.kdvRate)})</dt><dd>${money.format(pr.kdv)}</dd></dl>`
    : '';
  const ex = extraLines(q, pr);
  const exHtml = ex.length ? `<div class="extras">${ex.map((x) => `<div><span>${esc(x.label)}</span><b>${esc(x.value)}</b></div>`).join('')}</div>` : '';
  const logo = safeLogo(painter.logo);
  const name = painter.name || 'Boya işleri';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toLocaleUpperCase('tr-TR');
  $('#quote').innerHTML = `
    <header class="lh-band">
      <div class="who">${logo ? `<img src="${esc(logo)}" alt="Logo">` : `<span class="mono" aria-hidden="true">${esc(initials)}</span>`}
        <div><h3>${esc(name)}</h3>${painter.phone ? `<div class="tel">Tel: ${esc(painter.phone)}</div>` : ''}</div></div>
      <div class="meta"><span class="kind">TEKLİF</span><span class="no">No ${esc(q.no)}</span><span class="date">Tarih: ${esc(fmtDate(q.date))}</span></div>
    </header>
    <div class="sheet-body">
      <div class="cust"><div><span>Müşteri</span><strong>${esc(q.customer || '-')}</strong></div><div><span>Adres</span><strong>${esc(q.address || '-')}</strong></div></div>
      <div class="bigtotal"><span>Toplam${pr.kdvRate ? ' (KDV dahil)' : ''}</span><strong>${money.format(pr.total)}</strong></div>
      ${dl}
      ${exHtml}
      <h4 class="sec-title">${showLines ? 'Kalemler' : 'İşin kapsamı'}</h4>
      <table><thead><tr><th>${showLines ? 'Kalem' : 'Kapsam'}</th>${showLines ? '<th class="r">Tutar</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
      <div class="terms">
        <p class="kdv">${esc(kdvLine(pr))}</p>
        <p>Bu teklif ${esc(fmtDate(q.date))} tarihinden itibaren ${esc(q.validity)} gün geçerlidir.</p>
        <p>Kesin ölçüler iş başında yerinde doğrulanır; kapsam dışı işler ayrıca fiyatlandırılır.</p>
      </div>
      <div class="sign"><div>Usta</div><div>Müşteri onayı</div></div>
    </div>`;
  $('#calcNote').textContent = pr.isLumpSum
    ? `Götürü toplam kullanıldı, döküm müşteriye gösterilmez. Hesaplanan ara toplam: ${plainMoney(pr.calculatedSubtotal)} (karşılaştırma için, çıktıda yok).`
    : '';
  $('#btnWa').href = 'https://wa.me/?text=' + encodeURIComponent(waText(q));
  $('#printHint').hidden = typeof window.print === 'function';
  $('#main').hidden = true;
  $('#view-quote').hidden = false;
  $('#steps').hidden = false;
  setStep(3);
  document.body.classList.add('has-actions');
  window.scrollTo(0, 0);
}

function waText(q) {
  const pr = priceQuote(q.items, q.prices, { lumpSum: q.lumpSum });
  const showLines = !!q.showBreakdown && !pr.isLumpSum;
  const lines = q.items.map((it, i) => `- ${it.room}: ${describe(it)}${showLines ? ' = ' + plainMoney(pr.lines[i].total) : ''}`);
  const ex = extraLines(q, pr).map((x) => `${x.label}: ${x.value}`);
  return [
    `*Teklif No ${q.no}* - ${painter.name || 'Boya işleri'}`,
    q.customer ? `Müşteri: ${q.customer}` : '',
    q.address ? `Adres: ${q.address}` : '',
    '', `*TOPLAM: ${plainMoney(pr.total)}*${pr.kdvRate ? ' (KDV dahil)' : ''}`, kdvLine(pr), '',
    ...lines, '',
    ...ex,
    `Geçerlilik: ${q.validity} gün`,
    painter.phone ? `Tel: ${painter.phone}` : '',
  ].filter((x, i, arr) => x !== '' || (i > 0 && arr[i - 1] !== '')).join('\n');
}

$('#lumpSum').addEventListener('input', updateTotals);
$('#makeQuote').addEventListener('click', () => {
  const err = $('#makeErr');
  err.hidden = true;
  if (!S.items.length) { err.textContent = 'Önce en az bir kalem ekleyin.'; err.hidden = false; return; }
  const bad = S.items.filter(areaMissing);
  if (bad.length) {
    err.textContent = 'Ölçü eksik: ' + bad.map((x) => x.room).join(', ') + '. Alanı girin ya da kalemi silin.';
    err.hidden = false;
    return;
  }
  const no = (Number(store.get('counter', 0)) || 0) + 1;
  store.set('counter', no);
  const q = {
    no, date: new Date().toISOString(),
    customer: $('#custName').value.trim(), address: $('#custAddr').value.trim(),
    items: JSON.parse(JSON.stringify(S.items)), prices: priceInput(), validity: parseMoney(settings.validity) || 15,
    lumpSum: lumpValue() || 0, showBreakdown: $('#showBreakdown').checked,
    kapora: $('#q-kapora').value.trim(), duration: $('#q-duration').value.trim(),
    warranty: $('#q-warranty').value.trim(), brand: $('#q-brand').value.trim(),
  };
  q.total = priceQuote(q.items, q.prices, { lumpSum: q.lumpSum }).total;
  S.quote = q;
  store.set('history', [q, ...store.get('history', [])].slice(0, 20));
  renderQuote(q);
});
$('#btnPrint').addEventListener('click', () => {
  if (typeof window.print === 'function') { try { window.print(); return; } catch { /* aşağıda ipucu */ } }
  $('#printHint').hidden = false;
});
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* yedek yönteme geç */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}
$('#btnCopy').addEventListener('click', async () => {
  if (!S.quote) return;
  const ok = await copyText(waText(S.quote));
  notify(ok ? 'Teklif metni kopyalandı.' : 'Kopyalanamadı. Metni WhatsApp düğmesinden gönderin.', ok ? 'ok' : 'err');
});
$('#btnBack').addEventListener('click', () => {
  if (S.quote) {
    S.items = JSON.parse(JSON.stringify(S.quote.items));
    $('#custName').value = S.quote.customer ?? '';
    $('#custAddr').value = S.quote.address ?? '';
    $('#lumpSum').value = S.quote.lumpSum ? String(S.quote.lumpSum).replace('.', ',') : '';
    $('#showBreakdown').checked = !!S.quote.showBreakdown;
    for (const [k, sel] of Object.entries(QFIELDS)) $(sel).value = S.quote[k] ?? '';
  }
  showTab('new');
  renderReview([]);
});

/* ---------- Geçmiş ---------- */
function renderHistory() {
  const hist = store.get('history', []);
  $('#historyList').innerHTML = Array.isArray(hist) && hist.length
    ? hist.map((q, i) => `<li><button type="button" data-h="${esc(i)}"><span class="h-no" aria-label="Teklif no">${esc(q.no)}</span><span class="h-main"><strong>${esc(q.customer || 'Müşteri adı yok')}</strong><small>${esc(fmtDate(q.date))}</small></span><span class="h-amt">${money.format(q.total || 0)}</span></button></li>`).join('')
    : '<li class="empty-hist">Henüz teklif yok. İlk teklifin burada görünecek.</li>';
}
$('#historyList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-h]');
  if (!b) return;
  const q = store.get('history', [])[Number(b.dataset.h)];
  if (q && Array.isArray(q.items)) { S.quote = q; renderQuote(q); }
});

/* ---------- Ayarlar ---------- */
let saveTimer = null;
function savedToast(ok) {
  clearTimeout(saveTimer);
  if (ok) saveTimer = setTimeout(() => notify('Kaydedildi', 'ok'), 700);
}
$$('[data-set]').forEach((el) => {
  const k = el.dataset.set;
  if (el.type === 'checkbox') el.checked = !!settings[k]; else el.value = settings[k] ?? '';
  el.addEventListener('input', () => {
    settings[k] = el.type === 'checkbox' ? el.checked : el.value;
    savedToast(store.set('settings', settings));
    updateWelcome();
    if (k === 'defaultMaterial') {
      // Malzemesi açıkça söylenmemiş kalemler yeni varsayılana uyar.
      const def = settings.defaultMaterial === 'usta' ? 'usta' : 'musteri';
      S.items.forEach((it) => { if (!it.materialSet) it.materialBy = def; });
      if (!$('#reviewCard').hidden) renderReview(currentUnparsed());
    } else if (!$('#reviewCard').hidden) updateTotals();
  });
  el.addEventListener('change', () => el.dispatchEvent(new Event('input')));
});
$$('[data-painter]').forEach((el) => {
  el.value = painter[el.dataset.painter] || '';
  el.addEventListener('input', () => { painter[el.dataset.painter] = el.value; savedToast(store.set('painter', painter)); });
});
updateWelcome();

function showLogo() {
  const logo = safeLogo(painter.logo);
  $('#logoPrev').innerHTML = logo ? `<img src="${esc(logo)}" alt="Logo önizleme">` : '';
  $('#logoClear').hidden = !logo;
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
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        let url = c.toDataURL('image/webp', 0.85);
        if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
        resolve(url);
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
    const url = safeLogo(await fileToLogo(file));
    if (!url) throw new Error('logo');
    const prev = painter.logo;
    painter.logo = url;
    if (!store.set('painter', painter)) painter.logo = prev;
  } catch { notify('Logo okunamadı. PNG, JPEG ya da WebP deneyin.'); }
  showLogo();
});
$('#logoClear').addEventListener('click', () => { painter.logo = ''; store.set('painter', painter); $('#p-logo').value = ''; showLogo(); });
showLogo();

/* ---------- Çevrimdışı ve güncelleme ---------- */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
