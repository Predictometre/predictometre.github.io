// Page « Émissions analysées » : lit videos.json, exporté de Fabric par exporter_site.py.
let V, page = 40;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const NO_SHOW = 'Émission non précisée';
const MIN_DATE = '2026-01-01';       // la page ne montre que 2026 et plus (Joel, 2026-12-22)
const DEFAULT_FROM = MIN_DATE;
// Palette catégorielle validée (dataviz validate_palette.js, fond blanc) : une couleur fixe par média, dans l'ordre.
const PALETTE = ['#0f9b8e', '#f47230', '#257de0', '#ee7fac', '#f2a600', '#7a4ec9', '#008a17'];
// Région d'un épisode : champ « pays » de l'export (US), sinon le nom du média (exports antérieurs au 2026-12-30).
const US_MEDIAS = new Set(['CNN', 'NBC News', 'CBS News', 'PBS', 'NPR']);
const isUS = v => v.pays ? v.pays === 'US' : US_MEDIAS.has(v.media);
const inRegion = v => { const r = $('region').value; return !r || (r === 'us') === isUS(v); };
let MEDIAS = [];
let mediaColor = {};
let PEOPLE = [];          // [{id, n (nom), k (nom normalisé), c (nombre d'épisodes)}]
let history = [];         // périodes précédentes, pour revenir en arrière après un clic dans la ligne du temps

function fmtDate(d) {
  if (!d) return 'Date inconnue';
  return new Date(d + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
}
const name = id => V.personnes[id] || id;
const show = v => v.emission || NO_SHOW;

function filtered() {
  const q = norm($('q').value), m = $('media').value, e = $('emission').value, p = $('person').value;
  const f = $('from').value, t = $('to').value;
  return V.videos.filter(v => inRegion(v) &&
    (!m || v.media === m) && (!e || show(v) === e) && (!p || v.participants.some(x => x.id === p)) &&
    (v.date >= (f > MIN_DATE ? f : MIN_DATE)) && (!t || v.date <= t) &&
    (!q || norm([v.titre, show(v), v.media, ...v.participants.map(x => name(x.id))].join(' ')).includes(q)));
}

function count(list, key) {
  const c = {};
  list.forEach(v => { const k = key(v); c[k] = (c[k] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
}

function personPanel(list) {
  const p = $('person').value, el = $('personPanel');
  if (!p) { el.hidden = true; return; }
  const dates = list.map(v => v.date).filter(Boolean).sort();
  const roles = count(list, v => v.participants.find(x => x.id === p).role);
  const shows = count(list, v => `${v.media} · ${show(v)}`);
  el.hidden = false;
  el.innerHTML = `<div class="eyebrow">FICHE DE PRÉSENCE</div><h2>${esc(name(p))}</h2>
    <div class="detail-sub">${list.length} épisode(s) dans la sélection${dates.length ? ` · du ${fmtDate(dates[0])} au ${fmtDate(dates.at(-1))}` : ''}</div>
    <div class="person-grid"><div><strong>Émissions</strong>${shows.map(([k, n]) => `<div class="status-row"><span>${esc(k)}</span><strong>${n}</strong></div>`).join('')}</div>
    <div><strong>Rôle</strong>${roles.map(([k, n]) => `<div class="status-row"><span>${esc(k)}</span><strong>${n}</strong></div>`).join('')}</div></div>`;
}

function render() {
  const list = filtered();
  const people = new Set(list.flatMap(v => v.participants.map(x => x.id)));
  $('metrics').innerHTML = [
    ['Épisodes', list.length, 'Dans la sélection'],
    ['Médias', new Set(list.map(v => v.media)).size, 'Diffuseurs de ces épisodes'],
    ['Émissions', new Set(list.filter(v => v.emission).map(v => v.media + v.emission)).size, `${list.filter(v => !v.emission).length} épisode(s) sans émission précisée`],
    ['Personnes identifiées', people.size, `${list.reduce((s, v) => s + v.predictions, 0)} prédiction(s) validée(s) relevée(s)`]
  ].map(([t, v, n]) => `<div class="metric"><label>${t}</label><strong>${v}</strong><small>${n}</small></div>`).join('');
  personPanel(list);
  timeline(list);
  $('listTitle').textContent = $('person').value ? `Les émissions de ${name($('person').value)}` : 'Tous les épisodes';
  $('listCount').textContent = `${list.length} épisode(s)`;
  const sel = $('person').value;
  $('videos').innerHTML = (list.length ? '' : '<div class="empty">Aucun épisode ne correspond à ces filtres.' +
      ($('from').value ? ' La période commence au ' + esc(fmtDate($('from').value)) + ' (la page commence au 1er janvier 2026).' : '') + '</div>') +
    list.slice(0, page).map(v => `<article class="video">
      <div class="video-date"><strong>${esc(fmtDate(v.date))}</strong><small>${v.duree_min} min</small></div>
      <div class="video-body">
        <div class="video-source"><span class="media-badge"><i style="background:${mediaColor[v.media]}"></i>${esc(v.media)}</span><span class="show ${v.emission ? '' : 'unknown'}">${esc(show(v))}</span></div>
        <h3><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.titre)}</a></h3>
        <div class="people">${v.participants.length ? v.participants.map(x => `<button class="chip ${x.id === sel ? 'on' : ''}" data-person="${esc(x.id)}">${esc(name(x.id))}<small>${esc(x.role)}</small></button>`).join('') : '<span class="muted">Participants non identifiés</span>'}</div>
        ${v.predictions ? `<div class="video-preds">${v.predictions} prédiction(s) validée(s) relevée(s) dans cet épisode</div>` : ''}
      </div></article>`).join('') +
    (list.length > page ? '<button id="more" class="more">Afficher 40 épisodes de plus</button>' : '');
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => {
    setPerson($('person').value === b.dataset.person ? '' : b.dataset.person); window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  if ($('more')) $('more').onclick = () => { page += 40; render(); };
}

// ---------- Filtre « Personne » : champ de saisie avec suggestions ----------
function setPerson(id) {
  $('person').value = id || '';
  $('personQ').value = id ? name(id) : '';
  $('personSug').hidden = true;
  page = 40; render();
}

let sugActive = 0, sugHits = [];
function suggest() {
  const k = norm($('personQ').value.trim()), box = $('personSug');
  if (!k) { box.hidden = true; if ($('person').value) setPerson(''); return; }
  const words = k.split(/\s+/);
  sugHits = PEOPLE.filter(p => words.every(w => p.k.includes(w)))
    .sort((a, b) => (b.k.startsWith(k) - a.k.startsWith(k)) || b.c - a.c || a.n.localeCompare(b.n, 'fr')).slice(0, 12);
  sugActive = 0;
  drawSug();
}
function drawSug() {
  const box = $('personSug');
  box.innerHTML = sugHits.length
    ? sugHits.map((p, i) => `<button type="button" role="option" data-id="${esc(p.id)}" class="${i === sugActive ? 'act' : ''}" aria-selected="${i === sugActive}">${esc(p.n)}<small>${p.c} épisode(s)</small></button>`).join('')
    : '<div class="sug-empty">Aucune personne trouvée</div>';
  box.hidden = false;
  box.querySelectorAll('button').forEach(b => b.onmousedown = ev => { ev.preventDefault(); setPerson(b.dataset.id); });
}
function initPersonPicker() {
  const q = $('personQ');
  q.addEventListener('input', suggest);
  q.addEventListener('keydown', ev => {
    const box = $('personSug');
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      if (box.hidden) { suggest(); return; }
      ev.preventDefault();
      sugActive = (sugActive + (ev.key === 'ArrowDown' ? 1 : -1) + sugHits.length) % Math.max(1, sugHits.length);
      drawSug();
    } else if (ev.key === 'Enter') {
      if (!box.hidden && sugHits[sugActive]) { ev.preventDefault(); setPerson(sugHits[sugActive].id); }
    } else if (ev.key === 'Escape') {
      box.hidden = true;
    }
  });
  q.addEventListener('blur', () => setTimeout(() => {
    $('personSug').hidden = true;
    const p = $('person').value;                         // texte abandonné : on remet le nom choisi (ou rien)
    if (norm(q.value.trim()) !== norm(p ? name(p) : '')) q.value = p ? name(p) : '';
  }, 120));
}

// Menus Média et Émission : seulement ceux de la région choisie (les couleurs des médias ne changent pas).
function fillMenus() {
  const list = V.videos.filter(inRegion), set = (id, items) => { const s = $(id); s.length = 1; items.forEach(x => s.add(new Option(x, x))); };
  set('media', MEDIAS.filter(m => list.some(v => v.media === m)));
  const shows = count(list, v => show(v)).map(([k]) => k).filter(k => k !== NO_SHOW).sort((a, b) => a.localeCompare(b, 'fr'));
  set('emission', list.some(v => !v.emission) ? [...shows, NO_SHOW] : shows);
}

function resetFilters() {
  ['q', 'region', 'media', 'emission', 'to'].forEach(id => $(id).value = '');
  fillMenus();
  $('from').value = DEFAULT_FROM;
  history = [];
  setPerson('');
}

fetch('videos.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw Error(); return r.json(); }).then(d => {
  V = d;
  V.videos = V.videos.filter(v => v.date && v.date >= MIN_DATE);
  $('from').min = $('to').min = MIN_DATE;
  const medias = count(V.videos, v => v.media).map(([k]) => k);
  MEDIAS = medias;
  medias.forEach((m, i) => { mediaColor[m] = PALETTE[i % PALETTE.length]; });
  fillMenus();
  $('region').addEventListener('change', () => { fillMenus(); history = []; page = 40; render(); });
  const nEp = {};
  V.videos.forEach(v => new Set(v.participants.map(x => x.id)).forEach(id => nEp[id] = (nEp[id] || 0) + 1));
  PEOPLE = Object.keys(nEp).map(id => ({ id, n: name(id), k: norm(name(id)), c: nEp[id] }));
  $('videoCount').textContent = `${V.videos.length} épisodes analysés`;
  $('syncDate').textContent = V.metadata?.updated_at ? 'Données Fabric exportées le ' + new Date(V.metadata.updated_at).toLocaleString('fr-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' }) + ' (Montréal)' : '';
  $('footerSource').textContent = `Source : ${V.metadata?.source_label || 'Fabric'} · ${V.videos.length} épisodes`;
  ['q', 'media', 'emission', 'from', 'to'].forEach(id => $(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
    if (id === 'from' || id === 'to') history = [];
    page = 40; render();
  }));
  initPersonPicker();
  $('tlBack').onclick = () => { const h = history.pop(); if (!h) return; $('from').value = h[0]; $('to').value = h[1]; page = 40; render(); };
  $('reset').onclick = resetFilters;
  $('from').value = DEFAULT_FROM;
  const p = new URLSearchParams(location.search).get('personne');
  if (p && V.personnes[p]) { $('person').value = p; $('personQ').value = name(p); }
  render();
}).catch(() => { $('videos').innerHTML = '<p class="empty">Le fichier des épisodes n’a pas pu être chargé. Rechargez la page.</p>'; });

// ---------- Ligne du temps : filtrée par tous les filtres ; un clic sur une barre filtre la période ----------
// Granularité selon la période affichée : jours (≤ 45 jours), semaines (≤ 2 ans), sinon mois.
const DAY = 86400000;
const utc = d => new Date(d + 'T00:00:00Z');
const iso = t => t.toISOString().slice(0, 10);
const monday = t => new Date(+t - ((t.getUTCDay() + 6) % 7) * DAY);
const monthStart = t => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1));
const nextMonth = t => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1));
const short = t => t.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthName = t => t.toLocaleDateString('fr-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function timeline(list) {
  const all = V.videos.filter(v => v.date).map(v => v.date).sort();
  if (!all.length) return;
  const f = $('from').value, to = $('to').value;
  const lo = utc(f && f > all[0] ? f : all[0]), hi = utc(to && to < all.at(-1) ? to : all.at(-1));
  $('tlBack').hidden = !history.length;
  if (hi < lo) { $('timeline').innerHTML = '<div class="empty">Période vide.</div>'; $('tlLegend').innerHTML = ''; return; }
  const span = (hi - lo) / DAY;
  const unit = span <= 45 ? 'jour' : span <= 730 ? 'semaine' : 'mois';
  const first = unit === 'jour' ? lo : unit === 'semaine' ? monday(lo) : monthStart(lo);
  const next = t => unit === 'jour' ? new Date(+t + DAY) : unit === 'semaine' ? new Date(+t + 7 * DAY) : nextMonth(t);
  const bins = [];
  for (let t = first; t <= hi; t = next(t)) {
    const z = new Date(+next(t) - DAY);
    bins.push({ t, a: iso(t < lo ? lo : t), z: iso(z > hi ? hi : z), end: z, n: 0, by: {} });
  }
  const map = new Map(bins.map(b => [+b.t, b]));
  list.filter(v => v.date).forEach(v => {
    const t = utc(v.date), k = unit === 'jour' ? t : unit === 'semaine' ? monday(t) : monthStart(t);
    const b = map.get(+k); if (!b) return;
    b.n++; b.by[v.media] = (b.by[v.media] || 0) + 1;
  });
  const max = Math.max(1, ...bins.map(b => b.n));
  const W = 1000, H = 170, top = 14, bottom = 26, left = 34, plotH = H - top - bottom;
  const bw = Math.min(48, (W - left) / bins.length), gap = Math.min(2, bw * .25), y = n => top + plotH - n / max * plotH;
  const step = max <= 5 ? 1 : Math.ceil(max / 4);
  let svg = '';
  for (let g = step; g <= max; g += step)
    svg += `<line x1="${left}" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="tl-grid"/><text x="${left - 6}" y="${y(g) + 3}" class="tl-ax" text-anchor="end">${g}</text>`;
  svg += `<line x1="${left}" x2="${W}" y1="${top + plotH}" y2="${top + plotH}" class="tl-base"/>`;
  // Étiquettes de l'axe : une par jour (si peu), par mois, ou par année (si plusieurs années).
  let last = null, lastEnd = -99;
  bins.forEach((b, i) => {
    const x = left + i * bw, mid = new Date(+b.t + (unit === 'semaine' ? 3 * DAY : 0));
    let key, lbl;
    if (unit === 'jour') { key = b.a; lbl = short(b.t); }
    else if (unit === 'semaine' || span <= 1100) { key = mid.getUTCFullYear() * 12 + mid.getUTCMonth(); lbl = mid.toLocaleDateString('fr-CA', { month: 'short', year: last === null || mid.getUTCMonth() === 0 ? 'numeric' : undefined, timeZone: 'UTC' }); }
    else { key = mid.getUTCFullYear(); lbl = String(key); }
    if (key !== last && x >= lastEnd) { svg += `<text x="${x + 1}" y="${H - 6}" class="tl-ax">${lbl}</text>`; lastEnd = x + lbl.length * 6 + 10; }
    last = key;
  });
  bins.forEach((b, i) => {
    const x = left + i * bw;
    let acc = 0;
    const segs = MEDIAS.filter(md => b.by[md]);
    segs.forEach((md, k) => {
      const n = b.by[md], y0 = y(acc + n), h = Math.max(1, y(acc) - y(acc + n) - (k ? 2 : 0));
      const r = k === segs.length - 1 ? Math.min(4, (bw - gap) / 2) : 0;
      const bx = x + gap / 2, bwid = Math.max(1, bw - gap);
      svg += r ? `<path d="M${bx},${y0 + h} V${y0 + r} Q${bx},${y0} ${bx + r},${y0} H${bx + bwid - r} Q${bx + bwid},${y0} ${bx + bwid},${y0 + r} V${y0 + h} Z" fill="${mediaColor[md]}"/>`
               : `<rect x="${bx}" y="${y0}" width="${bwid}" height="${h}" fill="${mediaColor[md]}"/>`;
      acc += n;
    });
    svg += `<rect x="${x}" y="${top}" width="${bw}" height="${plotH}" class="tl-hit${b.n ? '' : ' tl-empty'}" data-bin="${i}"/>`;
  });
  const label = b => unit === 'jour' ? fmtDate(b.a) : unit === 'semaine' ? `Semaine du ${short(utc(b.a))} au ${short(utc(b.z))} ${b.end.getUTCFullYear()}` : monthName(b.t).replace(/^./, c => c.toUpperCase());
  $('tlTitle').textContent = `Épisodes par ${unit}`;
  $('tlHelp').textContent = unit === 'jour'
    ? 'Chaque barre est une journée. Cliquez sur une barre pour n’afficher que cette journée.'
    : `Chaque barre est un${unit === 'semaine' ? 'e semaine' : ' mois'}. Cliquez sur une barre pour filtrer la page sur ce${unit === 'semaine' ? 'tte semaine' : ' mois'} (les champs « Du » et « Au » sont mis à jour).`;
  $('timeline').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Nombre d’épisodes par ${unit}, du ${fmtDate(iso(lo))} au ${fmtDate(iso(hi))}">${svg}</svg>`;
  const present = MEDIAS.filter(md => list.some(v => v.media === md));
  $('tlLegend').innerHTML = present.length > 1 ? present.map(md => `<span><i style="background:${mediaColor[md]}"></i>${esc(md)}</span>`).join('') : '';
  const tip = $('tlTip'), box = $('timeline');
  box.querySelectorAll('.tl-hit').forEach(r => {
    const b = bins[+r.dataset.bin];
    r.onmousemove = ev => {
      const bb = tip.parentElement.getBoundingClientRect();
      tip.hidden = false;
      tip.innerHTML = `<strong>${esc(label(b))}</strong><div>${b.n} épisode(s)</div>` +
        MEDIAS.filter(md => b.by[md]).map(md => `<div class="tl-row"><i style="background:${mediaColor[md]}"></i>${esc(md)}<b>${b.by[md]}</b></div>`).join('');
      const x = Math.min(ev.clientX - bb.left + 12, bb.width - tip.offsetWidth - 4);
      tip.style.left = Math.max(0, x) + 'px'; tip.style.top = (ev.clientY - bb.top + 14) + 'px';
      r.classList.add('hover');
    };
    r.onmouseleave = () => { tip.hidden = true; r.classList.remove('hover'); };
    r.onclick = () => {
      if (!b.n || ($('from').value === b.a && $('to').value === b.z)) return;   // barre vide ou déjà filtrée
      history.push([$('from').value, $('to').value]);
      $('from').value = b.a; $('to').value = b.z;
      tip.hidden = true; page = 40; render();
    };
  });
}
