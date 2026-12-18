/* BloodLink – single page application
   Data lives only in this browser (localStorage). No server, no outside service. */
'use strict';
{
/* ================================================================
   BloodGroup – compatibility rules (red cells)
   ================================================================ */
const GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
const CAN_RECEIVE_FROM = {
  'O-':  ['O-'],
  'O+':  ['O+', 'O-'],
  'A-':  ['A-', 'O-'],
  'A+':  ['A+', 'A-', 'O+', 'O-'],
  'B-':  ['B-', 'O-'],
  'B+':  ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
};
const BloodGroup = {
  all: GROUPS,
  /** donor groups a patient with `recipient` can receive from */
  donorsFor: recipient => CAN_RECEIVE_FROM[recipient] || [],
  canGive: (donor, recipient) => (CAN_RECEIVE_FROM[recipient] || []).includes(donor),
  /** lower rank = offered first: exact match, then same Rh, then negatives, O- last */
  rank(donor, recipient) {
    if (donor === recipient) return 0;
    if (donor === 'O-') return 3;
    if (donor.endsWith('-') && !recipient.endsWith('-')) return 2;
    return 1;
  },
  label: g => g.replace('-', '−')
};

/* ================================================================
   Dates (local time, YYYY-MM-DD strings)
   ================================================================ */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => ymd(new Date());
const parse = s => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getMonth() === m - 1 ? dt : null;
};
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n) => {
  const d = parse(s); if (!d) return null;
  const y = d.getFullYear(), m = d.getMonth() + n;
  const last = new Date(y, m + 1, 0).getDate();
  return ymd(new Date(y, m, Math.min(d.getDate(), last)));
};
const nice = s => {
  const d = parse(s);
  return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
};

/* ================================================================
   Eligibility – 3 months' rest after a donation
   ================================================================ */
const REST_MONTHS = 3;
const Eligibility = {
  nextDate: donor => donor.lastDonation ? addMonths(donor.lastDonation, REST_MONTHS) : null,
  isAvailable(donor, on = todayStr()) {
    const next = this.nextDate(donor);
    return !next || next <= on;
  }
};

/* ================================================================
   Store – localStorage persistence
   ================================================================ */
const KEY = 'bloodlink.v1';
let state = { donors: [], requests: [], donations: [] };
let canSave = true;
let usingSample = false;
let seq = 0;
const uid = p => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const norm = s => String(s || '').trim().toLowerCase();
const digits = s => String(s || '').replace(/\D/g, '');

function cleanDonor(d) {
  if (!d || typeof d !== 'object') return null;
  const group = String(d.group || '').toUpperCase().replace('−', '-').trim();
  const name = str(d.name, 80);
  if (!GROUPS.includes(group) || !name) return null;
  return {
    id: typeof d.id === 'string' && d.id ? d.id.slice(0, 60) : uid('d'),
    name, group,
    city: str(d.city, 40), area: str(d.area, 60), phone: str(d.phone, 20),
    lastDonation: parse(d.lastDonation) ? d.lastDonation : '',
    notes: str(d.notes, 300),
    createdAt: str(d.createdAt, 40) || new Date().toISOString()
  };
}
function cleanRequest(r) {
  if (!r || typeof r !== 'object') return null;
  const group = String(r.group || '').toUpperCase().replace('−', '-').trim();
  if (!GROUPS.includes(group)) return null;
  const ids = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 100) : [];
  return {
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 60) : uid('r'),
    patient: str(r.patient, 80), group,
    city: str(r.city, 40), hospital: str(r.hospital, 80), contact: str(r.contact, 20),
    units: Math.min(20, Math.max(1, parseInt(r.units, 10) || 1)),
    neededBy: parse(r.neededBy) ? r.neededBy : '',
    status: ['open', 'contacted', 'fulfilled'].includes(r.status) ? r.status : 'open',
    contacted: ids(r.contacted), donatedBy: ids(r.donatedBy),
    notes: str(r.notes, 300),
    createdAt: str(r.createdAt, 40) || new Date().toISOString()
  };
}
function cleanDonation(x) {
  if (!x || typeof x !== 'object' || typeof x.donorId !== 'string' || !parse(x.date)) return null;
  return { id: typeof x.id === 'string' && x.id ? x.id : uid('h'), donorId: x.donorId, date: x.date, requestId: typeof x.requestId === 'string' ? x.requestId : '' };
}
function normalise(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.donors)) throw new Error('This file is not a BloodLink backup: it has no donors list.');
  return {
    donors: d.donors.map(cleanDonor).filter(Boolean),
    requests: (Array.isArray(d.requests) ? d.requests : []).map(cleanRequest).filter(Boolean),
    donations: (Array.isArray(d.donations) ? d.donations : []).map(cleanDonation).filter(Boolean)
  };
}
const snapshot = () => JSON.stringify({ app: 'BloodLink', version: 1, sample: usingSample, savedAt: new Date().toISOString(), ...state });

function save() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, snapshot()); }
  catch (e) { canSave = false; $('store-warn').hidden = false; }
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { canSave = false; }
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      state = normalise(parsed);
      usingSample = !!parsed.sample;
      return;
    } catch (e) {
      try { localStorage.setItem(KEY + '.unreadable', raw); } catch (_) { /* ignore */ }
      later = 'Saved data could not be read. A copy was kept and sample data was loaded.';
    }
  }
  loadSample();
}

/* ================================================================
   Sample and test data (made up)
   ================================================================ */
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const FIRST = ['Ali','Ayesha','Hamza','Fatima','Usman','Zainab','Bilal','Hira','Saad','Maryam','Ahmed','Sana','Hassan','Iqra','Omar','Noor','Fahad','Mahnoor','Talha','Amna','Daniyal','Rabia','Shahzaib','Kiran','Arslan','Laiba','Waqas','Mehwish','Junaid','Areeba'];
const LAST = ['Khan','Malik','Butt','Qureshi','Sheikh','Chaudhry','Raza','Siddiqui','Hussain','Javed','Iqbal','Abbasi','Mirza','Anwar','Rana','Akhtar'];
const AREAS = {
  Lahore: ['Gulberg','Johar Town','Model Town','DHA','Shadman','Iqbal Town'],
  Karachi: ['Clifton','Gulshan-e-Iqbal','North Nazimabad','PECHS','Saddar'],
  Islamabad: ['F-7','G-9','I-8','E-11'],
  Rawalpindi: ['Saddar','Satellite Town','Chaklala'],
  Faisalabad: ['Peoples Colony','Madina Town','D Ground'],
  Multan: ['Cantt','Gulgasht','Bosan Road']
};
const CITIES = ['Lahore','Karachi','Islamabad','Rawalpindi','Faisalabad','Multan','Peshawar','Quetta','Gujranwala','Sialkot','Hyderabad'];
const WEIGHTS = [['B+',30],['O+',28],['A+',21],['AB+',7],['B-',4],['O-',4],['A-',3],['AB-',3]];
function pickGroup(r) { let x = r() * 100; for (const [g, w] of WEIGHTS) { if ((x -= w) < 0) return g; } return 'O+'; }

function makeDonors(n, seed, phoneStart) {
  const r = rng(seed), cities = Object.keys(AREAS), out = [], t = new Date();
  for (let i = 0; i < n; i++) {
    const city = cities[Math.floor((r() ** 1.5) * cities.length)];
    const areas = AREAS[city];
    const never = r() < 0.22;
    const last = never ? '' : ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() - Math.floor(r() * 330)));
    const num = phoneStart + i;
    out.push({
      id: uid('d'),
      name: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      group: pickGroup(r), city, area: areas[Math.floor(r() * areas.length)],
      phone: `03${Math.floor(num / 10000) % 5}0-000${String(num % 10000).padStart(4, '0')}`,
      lastDonation: last, notes: '', createdAt: new Date().toISOString()
    });
  }
  return out;
}
function sampleRequests() {
  const t = todayStr();
  return [
    { patient: 'Thalassemia transfusion (child)', group: 'B+', city: 'Lahore', hospital: 'General Hospital', units: 2, contact: '0300-0000901', neededBy: addDays(t, 1), status: 'open' },
    { patient: 'Road accident, emergency surgery', group: 'O-', city: 'Karachi', hospital: 'City Trauma Centre', units: 3, contact: '0300-0000902', neededBy: t, status: 'open' },
    { patient: 'Caesarean delivery', group: 'A+', city: 'Islamabad', hospital: 'Mother and Child Hospital', units: 1, contact: '0300-0000903', neededBy: addDays(t, 2), status: 'open' },
    { patient: 'Dialysis patient', group: 'AB-', city: 'Lahore', hospital: 'Kidney Centre', units: 1, contact: '0300-0000904', neededBy: addDays(t, -5), status: 'fulfilled' }
  ].map(r => cleanRequest({ ...r, id: uid('r') }));
}
function loadSample() {
  state = { donors: makeDonors(48, 20261218, 100), requests: sampleRequests(), donations: [] };
  // record past donations for history, and one fulfilled request
  for (const d of state.donors) if (d.lastDonation) state.donations.push({ id: uid('h'), donorId: d.id, date: d.lastDonation, requestId: '' });
  usingSample = true;
}

/* ================================================================
   Matching – compatible, eligible donors in the request's city
   ================================================================ */
const Matching = {
  find(group, city) {
    const ok = BloodGroup.donorsFor(group), c = norm(city);
    const compat = state.donors.filter(d => ok.includes(d.group));
    const inCity = c ? compat.filter(d => norm(d.city) === c) : compat;
    const ready = inCity.filter(d => Eligibility.isAvailable(d))
      .sort((a, b) => BloodGroup.rank(a.group, group) - BloodGroup.rank(b.group, group) || a.name.localeCompare(b.name));
    const elsewhere = c ? compat.filter(d => norm(d.city) !== c && Eligibility.isAvailable(d)).length : 0;
    return { ok, ready, resting: inCity.length - ready.length, elsewhere };
  }
};

/* ================================================================
   UI helpers
   ================================================================ */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const G = (g, cls = '') => `<span class="g ${cls}">${esc(BloodGroup.label(g))}</span>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let later = '';

let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

function ask({ title, body, ok = 'OK', date = null, danger = false }) {
  const dlg = $('dlg');
  $('dlg-title').textContent = title;
  $('dlg-body').textContent = body || '';
  $('dlg-date-wrap').hidden = date === null;
  if (date !== null) { $('dlg-date').value = date; $('dlg-date').max = todayStr(); }
  $('dlg-ok').textContent = ok;
  $('dlg-ok').className = danger ? 'danger' : 'primary';
  return new Promise(resolve => {
    dlg.returnValue = '';
    dlg.addEventListener('close', () => resolve({ ok: dlg.returnValue === 'ok', date: $('dlg-date').value }), { once: true });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else resolve({ ok: true, date: date || todayStr() });
  });
}

function fillGroupSelect(sel, withAny) {
  sel.innerHTML = (withAny ? '<option value="">Any</option>' : '') + GROUPS.map(g => `<option value="${g}">${BloodGroup.label(g)}</option>`).join('');
}
function refreshCities() {
  const set = new Map();
  for (const c of [...state.donors.map(d => d.city), ...CITIES]) { if (c && !set.has(norm(c))) set.set(norm(c), c); }
  $('city-list').innerHTML = [...set.values()].map(c => `<option value="${esc(c)}">`).join('');
}

/* ================================================================
   SPA routing – one page, four views, switched by the URL hash.
   #dashboard, #donors, #requests and #backup never reload the page;
   the browser's Back button and bookmarks still work.
   ================================================================ */
const VIEWS = ['dashboard', 'donors', 'requests', 'backup'];
const current = () => VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
function route() {
  const v = current();
  for (const name of VIEWS) $('view-' + name).hidden = name !== v;
  for (const a of document.querySelectorAll('#nav a')) {
    if (a.getAttribute('href') === '#' + v) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title = `BloodLink · ${v[0].toUpperCase()}${v.slice(1)}`;
  render(v);
  window.scrollTo(0, 0);
}
function render(v) {
  if (v === 'dashboard') renderDashboard();
  if (v === 'donors') renderDonors();
  if (v === 'requests') renderRequests();
  if (v === 'backup') renderBackup();
}
/** every change to the data goes through here: save, then re-draw the current view */
function changed() { save(); refreshCities(); render(current()); }

/* ================================================================
   Dashboard
   ================================================================ */
function renderDrop() {
  const g = $('q-group').value;
  $('drop-text').textContent = BloodGroup.label(g);
  $('drop-text').setAttribute('font-size', g.length > 2 ? '54' : '64');
  $('drop-chips').innerHTML = BloodGroup.donorsFor(g).map(x => `<span class="chip ${x === g ? 'exact' : ''}">${BloodGroup.label(x)}</span>`).join('');
}
let quickShown = false;
function renderQuick() {
  if (!quickShown) { $('quick-out').innerHTML = ''; return; }
  const g = $('q-group').value, city = $('q-city').value.trim();
  const m = Matching.find(g, city);
  const list = m.ready.slice(0, 8).map(d => `<li class="person">${G(d.group)}<div><b>${esc(d.name)}</b><span>${esc(d.area || d.city)} · ${esc(d.phone)}</span></div></li>`).join('');
  $('quick-out').innerHTML = `<div class="result">
    <div class="result-head">
      <h3>${plural(m.ready.length, 'donor')} can give ${esc(BloodGroup.label(g))} in ${esc(city || 'all cities')} today</h3>
      <div class="row">
        <button class="ghost mini" type="button" data-go="donors">See all in Donors</button>
        <button class="primary mini" type="button" data-go="request">Create a request</button>
      </div>
    </div>
    <p class="small muted">Exact matches are listed first, and O− donors last, so the rarest blood is kept for when nothing else fits. ${m.resting ? `${plural(m.resting, 'more compatible donor')} in this city ${m.resting === 1 ? 'is' : 'are'} still resting.` : ''} ${m.elsewhere ? `${m.elsewhere} can give in other cities.` : ''}</p>
    ${list ? `<ul class="people">${list}</ul>` : '<p class="empty">No eligible compatible donors here yet.</p>'}
  </div>`;
}
function renderDashboard() {
  renderDrop(); renderQuick();
  $('sample-note').hidden = !usingSample;
  const avail = state.donors.filter(d => Eligibility.isAvailable(d));
  const active = state.requests.filter(r => r.status !== 'fulfilled').length;
  $('stats').innerHTML = [
    ['', state.donors.length, 'registered donors'],
    ['ok', avail.length, 'can give today'],
    ['', state.donors.length - avail.length, 'resting (3-month gap)'],
    ['hot', active, 'active requests']
  ].map(([c, n, l]) => `<div class="stat ${c}"><b>${n}</b><span>${l}</span></div>`).join('');

  // matrix: cities x groups (available donors)
  const byCity = new Map();
  for (const d of avail) {
    const k = norm(d.city) || '(no city)';
    if (!byCity.has(k)) byCity.set(k, { name: d.city || '(no city)', n: Object.fromEntries(GROUPS.map(g => [g, 0])), total: 0 });
    const row = byCity.get(k); row.n[d.group]++; row.total++;
  }
  const rows = [...byCity.values()].sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...rows.flatMap(r => GROUPS.map(g => r.n[g])));
  const cell = n => {
    const a = n ? Math.round(12 + (n / max) * 78) : 0;
    return n ? `<td class="cell ${a > 55 ? 'dark' : ''}" style="--a:${a}%">${n}</td>` : '<td class="zero">0</td>';
  };
  const tot = Object.fromEntries(GROUPS.map(g => [g, avail.filter(d => d.group === g).length]));
  $('matrix').innerHTML = rows.length
    ? `<thead><tr><th>City</th>${GROUPS.map(g => `<th>${BloodGroup.label(g)}</th>`).join('')}<th>Total</th></tr></thead>
       <tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td>${GROUPS.map(g => cell(r.n[g])).join('')}<td><b>${r.total}</b></td></tr>`).join('')}</tbody>
       <tfoot><tr><td>All cities</td>${GROUPS.map(g => `<td>${tot[g]}</td>`).join('')}<td>${avail.length}</td></tr></tfoot>`
    : '<tbody><tr><td class="empty">No donors can give today. Add donors on the Donors page.</td></tr></tbody>';
}
function renderCompat() {
  $('compat').innerHTML = `<thead><tr><th>Patient ↓ / Donor →</th>${GROUPS.map(g => `<th>${BloodGroup.label(g)}</th>`).join('')}</tr></thead>
    <tbody>${GROUPS.map(r => `<tr><th scope="row">${BloodGroup.label(r)}</th>${GROUPS.map(d => `<td>${BloodGroup.canGive(d, r) ? `<span class="dot" title="${BloodGroup.label(d)} can give to ${BloodGroup.label(r)}"></span>` : '<span class="nodot"></span>'}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

/* ================================================================
   Donors
   ================================================================ */
function donorStatus(d) {
  if (Eligibility.isAvailable(d)) return '<span class="st ok">Can give</span>';
  return `<span class="st wait">Resting until ${nice(Eligibility.nextDate(d))}</span>`;
}
function filteredDonors() {
  const text = norm($('f-text').value), g = $('f-group').value, city = norm($('f-city').value), av = $('f-avail').value;
  const groups = g ? ($('f-compat').checked ? BloodGroup.donorsFor(g) : [g]) : null;
  const tDigits = digits(text);
  const out = state.donors.filter(d =>
    (!groups || groups.includes(d.group)) &&
    (!city || norm(d.city) === city) &&
    (!av || (av === 'available') === Eligibility.isAvailable(d)) &&
    (!text || norm(d.name).includes(text) || norm(d.area).includes(text) || (tDigits.length > 2 && digits(d.phone).includes(tDigits)))
  );
  if (g) out.sort((a, b) => BloodGroup.rank(a.group, g) - BloodGroup.rank(b.group, g) || a.name.localeCompare(b.name));
  else out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
function renderDonors() {
  const t0 = performance.now();
  const list = filteredDonors();
  const ms = performance.now() - t0;
  const count = {};
  for (const h of state.donations) count[h.donorId] = (count[h.donorId] || 0) + 1;
  $('donor-rows').innerHTML = list.length ? list.map(d => `<tr>
      <td class="name"><b>${esc(d.name)}</b><span>${esc([d.area, d.city].filter(Boolean).join(', '))} · ${plural(count[d.id] || 0, 'donation')}</span></td>
      <td>${G(d.group)}</td>
      <td class="nw">${esc(d.phone)}</td>
      <td class="nw">${d.lastDonation ? nice(d.lastDonation) : 'Never'}</td>
      <td>${donorStatus(d)}</td>
      <td><div class="acts">
        <button class="ghost mini" data-act="edit" data-id="${esc(d.id)}">Edit</button>
        <button class="ghost mini" data-act="donate" data-id="${esc(d.id)}">Donated</button>
        <button class="danger mini" data-act="del" data-id="${esc(d.id)}">Delete</button>
      </div></td></tr>`).join('')
    : `<tr><td colspan="6" class="empty">${state.donors.length ? 'No donors match these filters.' : 'No donors yet. Add the first one with the form.'}</td></tr>`;
  $('donor-count').textContent = `Showing ${list.length} of ${plural(state.donors.length, 'donor')} · search took ${ms < 0.1 ? 'under 0.1' : ms.toFixed(1)} ms`;
}
function resetDonorForm() {
  $('donor-form').reset();
  $('d-id').value = '';
  $('d-err').textContent = '';
  $('donor-form-title').textContent = 'Add a donor';
  $('d-save').textContent = 'Add donor';
  $('d-cancel').hidden = true;
  $('d-last').max = todayStr();
}
function editDonor(id) {
  const d = state.donors.find(x => x.id === id); if (!d) return;
  $('d-id').value = d.id; $('d-name').value = d.name; $('d-group').value = d.group;
  $('d-city').value = d.city; $('d-area').value = d.area; $('d-phone').value = d.phone;
  $('d-last').value = d.lastDonation; $('d-notes').value = d.notes;
  $('donor-form-title').textContent = 'Edit donor';
  $('d-save').textContent = 'Save changes';
  $('d-cancel').hidden = false;
  $('d-err').textContent = '';
  $('donor-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('d-name').focus({ preventScroll: true });
}
function saveDonor(e) {
  e.preventDefault();
  const id = $('d-id').value;
  const d = {
    name: str($('d-name').value, 80), group: $('d-group').value, city: str($('d-city').value, 40),
    area: str($('d-area').value, 60), phone: str($('d-phone').value, 20),
    lastDonation: $('d-last').value, notes: str($('d-notes').value, 300)
  };
  const err = msg => { $('d-err').textContent = msg; };
  if (!d.name) return err('Enter the donor\'s name.');
  if (!GROUPS.includes(d.group)) return err('Choose a blood group.');
  if (!d.city) return err('Enter the city.');
  const p = digits(d.phone);
  if (p.length < 10 || p.length > 13) return err('Enter a phone number with 10 to 13 digits, such as 0300-1234567.');
  const dup = state.donors.find(x => x.id !== id && digits(x.phone) === p);
  if (dup) return err(`${dup.name} is already registered with this phone number.`);
  if (d.lastDonation && (!parse(d.lastDonation) || d.lastDonation > todayStr())) return err('The last donation date cannot be in the future.');
  if (id) {
    const old = state.donors.find(x => x.id === id);
    Object.assign(old, d);
    toast(`${d.name} updated`);
  } else {
    const donor = cleanDonor({ ...d, id: uid('d') });
    state.donors.push(donor);
    if (donor.lastDonation) state.donations.push({ id: uid('h'), donorId: donor.id, date: donor.lastDonation, requestId: '' });
    toast(`${d.name} added`);
  }
  resetDonorForm();
  changed();
}
async function recordDonation(donorId, requestId = '') {
  const d = state.donors.find(x => x.id === donorId); if (!d) return false;
  const res = await ask({ title: `Record a donation by ${d.name}`, body: `${d.name} will be marked as resting for ${REST_MONTHS} months from this date.`, ok: 'Record donation', date: todayStr() });
  if (!res.ok) return false;
  const date = parse(res.date) && res.date <= todayStr() ? res.date : todayStr();
  state.donations.push({ id: uid('h'), donorId, date, requestId });
  if (!d.lastDonation || date > d.lastDonation) d.lastDonation = date;
  return true;
}
async function deleteDonor(id) {
  const d = state.donors.find(x => x.id === id); if (!d) return;
  const res = await ask({ title: `Delete ${d.name}?`, body: 'Their details and donation history will be removed from BloodLink. This cannot be undone.', ok: 'Delete', danger: true });
  if (!res.ok) return;
  state.donors = state.donors.filter(x => x.id !== id);
  state.donations = state.donations.filter(h => h.donorId !== id);
  if ($('d-id').value === id) resetDonorForm();
  toast(`${d.name} deleted`);
  changed();
}

/* ================================================================
   Requests
   ================================================================ */
let reqFilter = 'active';
const openMatch = new Set();
const STEP = { open: 'Open', contacted: 'Donor contacted', fulfilled: 'Fulfilled' };
function reqCard(r) {
  const steps = ['open', 'contacted', 'fulfilled'], idx = steps.indexOf(r.status);
  const done = r.donatedBy.length, pct = Math.min(100, Math.round(done / r.units * 100));
  const m = Matching.find(r.group, r.city);
  const showing = openMatch.has(r.id) && r.status !== 'fulfilled';
  const overdue = r.neededBy && r.neededBy < todayStr() && r.status !== 'fulfilled';
  const match = showing ? `<div class="match">
      <h4>${plural(m.ready.length, 'compatible donor')} can give in ${esc(r.city)} today</h4>
      <p class="small muted">Accepted groups: ${m.ok.map(g => esc(BloodGroup.label(g))).join(', ')}. ${m.resting ? `${m.resting} more ${m.resting === 1 ? 'is' : 'are'} resting.` : ''} ${m.elsewhere ? `${m.elsewhere} available in other cities.` : ''}</p>
      ${m.ready.length ? `<ul>${m.ready.slice(0, 12).map(d => {
        const c = r.contacted.includes(d.id), gave = r.donatedBy.includes(d.id);
        return `<li>${G(d.group)}<div class="who"><b>${esc(d.name)}</b><span>${esc(d.area || d.city)} · ${esc(d.phone)} · last gave ${d.lastDonation ? nice(d.lastDonation) : 'never'}</span></div>
          ${c ? '<span class="tag">Contacted</span>' : `<button class="ghost mini" data-act="contact" data-id="${esc(r.id)}" data-d="${esc(d.id)}">Mark contacted</button>`}
          ${gave ? '' : `<button class="primary mini" data-act="gave" data-id="${esc(r.id)}" data-d="${esc(d.id)}">Donated</button>`}</li>`;
      }).join('')}</ul>${m.ready.length > 12 ? `<p class="small muted">Showing the first 12 of ${m.ready.length}.</p>` : ''}` : '<p class="empty">No eligible compatible donors in this city.</p>'}
    </div>` : '';
  return `<article class="req ${r.status}">
    <div class="req-head">${G(r.group, 'big')}<div>
      <h3>${esc(r.patient || 'Patient')}</h3>
      <p class="muted">${esc([r.hospital, r.city].filter(Boolean).join(', '))} · needed ${r.neededBy ? (overdue ? '<b>by ' + nice(r.neededBy) + ' (overdue)</b>' : 'by ' + nice(r.neededBy)) : 'as soon as possible'} · requester ${esc(r.contact)}</p>
      ${r.notes ? `<p class="small">${esc(r.notes)}</p>` : ''}
    </div></div>
    <ol class="steps">${steps.map((s, i) => `<li class="${i <= idx ? 'on' : ''}">${STEP[s]}</li>`).join('')}</ol>
    <p class="units"><b>${done} of ${plural(r.units, 'unit')}</b> donated <span class="ubar"><i style="width:${pct}%"></i></span></p>
    <div class="row">
      ${r.status !== 'fulfilled' ? `<button class="${showing ? 'ghost' : 'primary'} mini" data-act="match" data-id="${esc(r.id)}">${showing ? 'Hide donors' : `Match donors (${m.ready.length})`}</button>` : ''}
      ${r.status === 'open' ? `<button class="ghost mini" data-act="status" data-s="contacted" data-id="${esc(r.id)}">Mark donor contacted</button>` : ''}
      ${r.status !== 'fulfilled' ? `<button class="ghost mini" data-act="status" data-s="fulfilled" data-id="${esc(r.id)}">Mark fulfilled</button>` : `<button class="ghost mini" data-act="status" data-s="open" data-id="${esc(r.id)}">Reopen</button>`}
      <button class="danger mini" data-act="rdel" data-id="${esc(r.id)}">Delete</button>
    </div>
    ${match}
  </article>`;
}
function renderRequests() {
  for (const b of document.querySelectorAll('#req-tabs button')) b.setAttribute('aria-selected', String(b.dataset.f === reqFilter));
  const order = { open: 0, contacted: 1, fulfilled: 2 };
  const list = state.requests
    .filter(r => reqFilter === 'all' || (reqFilter === 'active' ? r.status !== 'fulfilled' : r.status === reqFilter))
    .sort((a, b) => order[a.status] - order[b.status] || (a.neededBy || '9999').localeCompare(b.neededBy || '9999') || b.createdAt.localeCompare(a.createdAt));
  $('req-list').innerHTML = list.length ? list.map(reqCard).join('') : '<p class="empty card">No requests here. Create one with the form.</p>';
}
function saveRequest(e) {
  e.preventDefault();
  const r = {
    patient: str($('r-patient').value, 80), group: $('r-group').value, units: $('r-units').value,
    city: str($('r-city').value, 40), hospital: str($('r-hospital').value, 80),
    contact: str($('r-contact').value, 20), neededBy: $('r-needed').value, notes: str($('r-notes').value, 300)
  };
  const err = msg => { $('r-err').textContent = msg; };
  if (!r.patient) return err('Describe the patient or case.');
  if (!r.city) return err('Enter the city.');
  const u = parseInt(r.units, 10);
  if (!(u >= 1 && u <= 20)) return err('Units must be between 1 and 20.');
  const p = digits(r.contact);
  if (p.length < 10 || p.length > 13) return err('Enter the requester\'s phone number (10 to 13 digits).');
  const req = cleanRequest({ ...r, id: uid('r'), status: 'open', createdAt: new Date().toISOString() });
  state.requests.push(req);
  openMatch.add(req.id);
  $('req-form').reset(); $('r-units').value = 1; $('r-err').textContent = '';
  reqFilter = 'active';
  toast(`Request for ${BloodGroup.label(req.group)} created`);
  changed();
}
async function onReqAction(btn) {
  const r = state.requests.find(x => x.id === btn.dataset.id); if (!r) return;
  const act = btn.dataset.act;
  if (act === 'match') { openMatch.has(r.id) ? openMatch.delete(r.id) : openMatch.add(r.id); return renderRequests(); }
  if (act === 'status') {
    r.status = btn.dataset.s;
    if (r.status === 'fulfilled') openMatch.delete(r.id);
    toast(`Request marked ${STEP[r.status].toLowerCase()}`);
    return changed();
  }
  if (act === 'contact') {
    if (!r.contacted.includes(btn.dataset.d)) r.contacted.push(btn.dataset.d);
    if (r.status === 'open') r.status = 'contacted';
    return changed();
  }
  if (act === 'gave') {
    const ok = await recordDonation(btn.dataset.d, r.id); if (!ok) return;
    if (!r.contacted.includes(btn.dataset.d)) r.contacted.push(btn.dataset.d);
    if (!r.donatedBy.includes(btn.dataset.d)) r.donatedBy.push(btn.dataset.d);
    if (r.status === 'open') r.status = 'contacted';
    if (r.donatedBy.length >= r.units) { r.status = 'fulfilled'; openMatch.delete(r.id); toast('All units donated. Request fulfilled.'); }
    else toast(`${r.donatedBy.length} of ${r.units} units donated`);
    return changed();
  }
  if (act === 'rdel') {
    const res = await ask({ title: 'Delete this request?', body: `${r.patient || 'Request'} (${BloodGroup.label(r.group)}, ${r.city}) will be removed. Donation records stay with the donors.`, ok: 'Delete', danger: true });
    if (!res.ok) return;
    state.requests = state.requests.filter(x => x.id !== r.id);
    toast('Request deleted');
    changed();
  }
}

/* ================================================================
   Backup and restore
   ================================================================ */
let downloadsCap = null;
try { window.claude?.use?.('downloads').then(d => { downloadsCap = d; }).catch(() => {}); } catch (e) { /* not in Claude */ }

function backupText() { return JSON.stringify({ app: 'BloodLink', version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2); }
function renderBackup() {
  const size = new Blob([snapshot()]).size;
  $('store-info').textContent = `${plural(state.donors.length, 'donor')}, ${plural(state.requests.length, 'request')} and ${plural(state.donations.length, 'donation record')} stored in this browser (${(size / 1024).toFixed(1)} KB).${canSave ? '' : ' Saving is not working in this browser.'}`;
}
async function exportBackup() {
  const name = `bloodlink-backup-${todayStr()}.json`, text = backupText();
  if (downloadsCap) {
    try { await downloadsCap.save({ filename: name, data: text }); toast('Backup saved'); return; }
    catch (e) { /* fall back below */ }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`Downloading ${name}`);
  } catch (e) { showBackupText(); toast('Download blocked here. Copy the text instead.'); }
}
function showBackupText() { const t = $('b-text'); t.value = backupText(); t.hidden = false; t.focus(); t.select(); }
async function copyBackup() {
  showBackupText();
  try { await navigator.clipboard.writeText($('b-text').value); toast('Backup text copied'); }
  catch (e) { toast('Select the text below and copy it'); }
}
function importFile(file) {
  $('b-err').textContent = '';
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) { $('b-err').textContent = 'That file is too large to be a BloodLink backup.'; return; }
  const reader = new FileReader();
  reader.onload = async () => {
    let data;
    try { data = normalise(JSON.parse(String(reader.result))); }
    catch (e) { $('b-err').textContent = e instanceof SyntaxError ? 'That file is not valid JSON.' : e.message; return; }
    const res = await ask({
      title: 'Restore this backup?',
      body: `The file holds ${plural(data.donors.length, 'donor')}, ${plural(data.requests.length, 'request')} and ${plural(data.donations.length, 'donation record')}. It will replace the ${plural(state.donors.length, 'donor')} and ${plural(state.requests.length, 'request')} in this browser now.`,
      ok: 'Replace my data', danger: true
    });
    $('b-file').value = '';
    if (!res.ok) return;
    state = data; usingSample = false; openMatch.clear(); quickShown = false;
    toast('Backup restored');
    changed();
  };
  reader.onerror = () => { $('b-err').textContent = 'The file could not be read.'; };
  reader.readAsText(file);
}

/* ================================================================
   Wiring
   ================================================================ */
function init() {
  load();
  for (const id of ['q-group', 'd-group', 'r-group']) fillGroupSelect($(id), false);
  fillGroupSelect($('f-group'), true);
  $('q-group').value = 'B+';
  refreshCities();
  renderCompat();
  resetDonorForm();
  if (!canSave) $('store-warn').hidden = false;

  window.addEventListener('hashchange', route);

  // dashboard
  $('q-group').addEventListener('change', () => { renderDrop(); if (quickShown) renderQuick(); });
  $('quick').addEventListener('submit', e => { e.preventDefault(); quickShown = true; renderQuick(); $('quick-out').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
  $('quick-out').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    if (b.dataset.go === 'donors') {
      $('f-text').value = ''; $('f-group').value = $('q-group').value; $('f-city').value = $('q-city').value;
      $('f-avail').value = 'available'; $('f-compat').checked = true;
      location.hash = '#donors';
    } else {
      $('r-group').value = $('q-group').value; $('r-city').value = $('q-city').value;
      location.hash = '#requests';
      setTimeout(() => $('r-patient').focus(), 50);
    }
  });

  // donors
  $('donor-form').addEventListener('submit', saveDonor);
  $('d-cancel').addEventListener('click', resetDonorForm);
  for (const id of ['f-text', 'f-group', 'f-city', 'f-avail', 'f-compat']) $(id).addEventListener('input', renderDonors);
  $('donor-rows').addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    if (b.dataset.act === 'edit') editDonor(b.dataset.id);
    if (b.dataset.act === 'del') deleteDonor(b.dataset.id);
    if (b.dataset.act === 'donate') {
      if (await recordDonation(b.dataset.id)) { toast('Donation recorded. Donor is resting for 3 months.'); changed(); }
    }
  });

  // requests
  $('req-form').addEventListener('submit', saveRequest);
  $('req-tabs').addEventListener('click', e => { const b = e.target.closest('button[data-f]'); if (!b) return; reqFilter = b.dataset.f; renderRequests(); });
  $('req-list').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) onReqAction(b); });

  // backup
  $('b-export').addEventListener('click', exportBackup);
  $('b-copy').addEventListener('click', copyBackup);
  $('b-file').addEventListener('change', e => importFile(e.target.files[0]));
  $('b-sample').addEventListener('click', async () => {
    const res = await ask({ title: 'Load sample data?', body: 'This replaces everything in this browser with 48 made-up donors and 4 requests.', ok: 'Load sample data', danger: true });
    if (!res.ok) return;
    loadSample(); openMatch.clear(); toast('Sample data loaded'); changed();
  });
  $('b-500').addEventListener('click', () => {
    const extra = makeDonors(500, Date.now() & 0xffffffff, 2000 + state.donors.length);
    state.donors.push(...extra);
    usingSample = true;
    toast('500 test donors added');
    changed();
  });
  $('b-clear').addEventListener('click', async () => {
    const res = await ask({ title: 'Delete all data?', body: 'Every donor, request and donation record in this browser will be removed. Export a backup first if you need it.', ok: 'Delete everything', danger: true });
    if (!res.ok) return;
    state = { donors: [], requests: [], donations: [] }; usingSample = false; openMatch.clear(); quickShown = false;
    toast('All data deleted'); changed();
  });

  route();
  save();
  if (later) toast(later);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

// exposed for the automated tests in tests/ (read-only helpers)
window.BloodLink = { BloodGroup, Eligibility, Matching, addMonths, get state() { return state; } };
}
