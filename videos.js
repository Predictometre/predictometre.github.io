// Page « Émissions analysées » : lit videos.json, exporté de Fabric par exporter_site.py.
let V, page = 40;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const NO_SHOW = 'Émission non précisée';
// Palette catégorielle validée (dataviz validate_palette.js, fond blanc) : une couleur fixe par média, dans l'ordre.
const PALETTE = ['#0f9b8e', '#f47230', '#257de0', '#ee7fac', '#f2a600', '#7a4ec9'];
let MEDIAS = [];
let mediaColor = {};

function fmtDate(d) {
  if (!d) return 'Date inconnue';
  return new Date(d + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
}
const name = id => V.personnes[id] || id;
const show = v => v.emission || NO_SHOW;

function filtered(withDates = true) {
  const q = norm($('q').value), m = $('media').value, e = $('emission').value, p = $('person').value;
  const f = withDates ? $('from').value : '', t = withDates ? $('to').value : '';
  return V.videos.filter(v =>
    (!m || v.media === m) && (!e || show(v) === e) && (!p || v.participants.some(x => x.id === p)) &&
    (!f || v.date >= f) && (!t || v.date <= t) &&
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
  timeline(filtered(false));
  $('listTitle').textContent = $('person').value ? `Les émissions de ${name($('person').value)}` : 'Tous les épisodes';
  $('listCount').textContent = `${list.length} épisode(s)`;
  const sel = $('person').value;
  $('videos').innerHTML = (list.length ? '' : '<div class="empty">Aucun épisode ne correspond à ces filtres.</div>') +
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
    $('person').value = $('person').value === b.dataset.person ? '' : b.dataset.person; page = 40; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  if ($('more')) $('more').onclick = () => { page += 40; render(); };
}

fetch('videos.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw Error(); return r.json(); }).then(d => {
  V = d;
  const medias = count(V.videos, v => v.media).map(([k]) => k);
  MEDIAS = medias;
  medias.forEach((m, i) => { mediaColor[m] = PALETTE[i % PALETTE.length]; $('media').add(new Option(m, m)); });
  const shows = count(V.videos, v => show(v)).map(([k]) => k).filter(k => k !== NO_SHOW).sort((a, b) => a.localeCompare(b, 'fr'));
  [...shows, NO_SHOW].forEach(s => $('emission').add(new Option(s, s)));
  const present = new Set(V.videos.flatMap(v => v.participants.map(x => x.id)));
  Object.entries(V.personnes).filter(([id]) => present.has(id)).forEach(([id, n]) => $('person').add(new Option(n, id)));
  $('videoCount').textContent = `${V.videos.length} épisodes analysés`;
  $('syncDate').textContent = V.metadata?.updated_at ? 'Données Fabric exportées le ' + new Date(V.metadata.updated_at).toLocaleString('fr-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' }) + ' (Montréal)' : '';
  $('footerSource').textContent = `Source : ${V.metadata?.source_label || 'Fabric'} · ${V.videos.length} épisodes`;
  ['q', 'media', 'emission', 'person', 'from', 'to'].forEach(id => $(id).addEventListener(id === 'q' ? 'input' : 'change', () => { page = 40; render(); }));
  $('reset').onclick = () => { ['q', 'media', 'emission', 'person', 'from', 'to'].forEach(id => $(id).value = ''); page = 40; render(); };
  const p = new URLSearchParams(location.search).get('personne');
  if (p && V.personnes[p]) $('person').value = p;
  render();
}).catch(() => { $('videos').innerHTML = '<p class="empty">Le fichier des épisodes n’a pas pu être chargé. Rechargez la page.</p>'; });

// ---------- Ligne du temps : épisodes par semaine (lundi), empilées par média ----------
const DAY = 86400000;
const monday = d => { const t = new Date(d + 'T00:00:00Z'); return new Date(t - ((t.getUTCDay() + 6) % 7) * DAY); };
const iso = t => t.toISOString().slice(0, 10);
const short = t => t.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function timeline(list) {
  const dated = V.videos.filter(v => v.date).map(v => v.date).sort();
  if (!dated.length) return;
  const start = monday(dated[0]), end = monday(dated.at(-1));
  const weeks = [];
  for (let t = start; t <= end; t = new Date(+t + 7 * DAY)) weeks.push({ t, key: iso(t), n: 0, by: {} });
  const idx = Object.fromEntries(weeks.map((w, i) => [w.key, i]));
  list.filter(v => v.date).forEach(v => { const w = weeks[idx[iso(monday(v.date))]]; w.n++; w.by[v.media] = (w.by[v.media] || 0) + 1; });
  const max = Math.max(1, ...weeks.map(w => w.n));
  const W = 1000, H = 170, top = 14, bottom = 26, left = 34, plotH = H - top - bottom;
  const bw = (W - left) / weeks.length, gap = Math.min(2, bw * .25), y = n => top + plotH - n / max * plotH;
  const f = $('from').value, to = $('to').value, ranged = !!(f || to);
  const inRange = w => (!f || iso(new Date(+w.t + 6 * DAY)) >= f) && (!to || w.key <= to);
  const step = max <= 5 ? 1 : Math.ceil(max / 4);
  let svg = '';
  for (let g = step; g <= max; g += step)
    svg += `<line x1="${left}" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="tl-grid"/><text x="${left - 6}" y="${y(g) + 3}" class="tl-ax" text-anchor="end">${g}</text>`;
  svg += `<line x1="${left}" x2="${W}" y1="${top + plotH}" y2="${top + plotH}" class="tl-base"/>`;
  let lastMonth = -1;
  weeks.forEach((w, i) => {
    const x = left + i * bw;
    const m = new Date(+w.t + 3 * DAY).getUTCMonth();
    if (m !== lastMonth) {
      const lbl = new Date(+w.t + 3 * DAY).toLocaleDateString('fr-CA', { month: 'short', year: m === 0 || lastMonth === -1 ? 'numeric' : undefined, timeZone: 'UTC' });
      svg += `<text x="${x + 1}" y="${H - 6}" class="tl-ax">${lbl}</text>`; lastMonth = m;
    }
    let acc = 0;
    const segs = MEDIAS.filter(md => w.by[md]);
    segs.forEach((md, k) => {
      const n = w.by[md], y0 = y(acc + n), h = Math.max(1, y(acc) - y(acc + n) - (k ? 2 : 0));
      const r = k === segs.length - 1 ? Math.min(4, (bw - gap) / 2) : 0;
      const bx = x + gap / 2, bwid = Math.max(1, bw - gap);
      svg += r ? `<path d="M${bx},${y0 + h} V${y0 + r} Q${bx},${y0} ${bx + r},${y0} H${bx + bwid - r} Q${bx + bwid},${y0} ${bx + bwid},${y0 + r} V${y0 + h} Z" fill="${mediaColor[md]}" class="${ranged && !inRange(w) ? 'tl-dim' : ''}"/>`
               : `<rect x="${bx}" y="${y0}" width="${bwid}" height="${h}" fill="${mediaColor[md]}" class="${ranged && !inRange(w) ? 'tl-dim' : ''}"/>`;
      acc += n;
    });
    svg += `<rect x="${x}" y="${top}" width="${bw}" height="${plotH}" class="tl-hit" data-week="${i}"/>`;
  });
  $('timeline').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Nombre d’épisodes par semaine, de ${short(start)} à ${short(end)}">${svg}</svg>`;
  const present = MEDIAS.filter(md => list.some(v => v.media === md));
  $('tlLegend').innerHTML = present.length > 1 ? present.map(md => `<span><i style="background:${mediaColor[md]}"></i>${esc(md)}</span>`).join('') : '';
  const tip = $('tlTip'), box = $('timeline');
  box.querySelectorAll('.tl-hit').forEach(r => {
    const w = weeks[+r.dataset.week];
    r.onmousemove = ev => {
      const b = tip.parentElement.getBoundingClientRect();
      tip.hidden = false;
      tip.innerHTML = `<strong>Semaine du ${short(w.t)} au ${short(new Date(+w.t + 6 * DAY))} ${w.t.getUTCFullYear()}</strong><div>${w.n} épisode(s)</div>` +
        MEDIAS.filter(md => w.by[md]).map(md => `<div class="tl-row"><i style="background:${mediaColor[md]}"></i>${esc(md)}<b>${w.by[md]}</b></div>`).join('');
      const x = Math.min(ev.clientX - b.left + 12, b.width - tip.offsetWidth - 4);
      tip.style.left = Math.max(0, x) + 'px'; tip.style.top = (ev.clientY - b.top + 14) + "px";
      r.classList.add('hover');
    };
    r.onmouseleave = () => { tip.hidden = true; r.classList.remove('hover'); };
    r.onclick = () => {
      const a = w.key, z = iso(new Date(+w.t + 6 * DAY));
      const same = $('from').value === a && $('to').value === z;
      $('from').value = same ? '' : a; $('to').value = same ? '' : z;
      tip.hidden = true; page = 40; render();
    };
  });
}
