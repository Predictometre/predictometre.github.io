// Page « Émissions analysées » : lit videos.json, exporté de Fabric par exporter_site.py.
let V, page = 40;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const NO_SHOW = 'Émission non précisée';
const PALETTE = ['#087f77', '#3d5a99', '#a3562b', '#7a4e9c', '#2f7d3a', '#9c3d5f'];
let mediaColor = {};

function fmtDate(d) {
  if (!d) return 'Date inconnue';
  return new Date(d + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
}
const name = id => V.personnes[id] || id;
const show = v => v.emission || NO_SHOW;

function filtered() {
  const q = norm($('q').value), m = $('media').value, e = $('emission').value, p = $('person').value, f = $('from').value, t = $('to').value;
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
    <div class="detail-sub">${list.length} vidéo(s) dans la sélection${dates.length ? ` · du ${fmtDate(dates[0])} au ${fmtDate(dates.at(-1))}` : ''}</div>
    <div class="person-grid"><div><strong>Émissions</strong>${shows.map(([k, n]) => `<div class="status-row"><span>${esc(k)}</span><strong>${n}</strong></div>`).join('')}</div>
    <div><strong>Rôle</strong>${roles.map(([k, n]) => `<div class="status-row"><span>${esc(k)}</span><strong>${n}</strong></div>`).join('')}</div></div>`;
}

function render() {
  const list = filtered();
  const people = new Set(list.flatMap(v => v.participants.map(x => x.id)));
  $('metrics').innerHTML = [
    ['Vidéos', list.length, 'Dans la sélection'],
    ['Médias', new Set(list.map(v => v.media)).size, 'Chaînes diffusant ces vidéos'],
    ['Émissions', new Set(list.filter(v => v.emission).map(v => v.media + v.emission)).size, `${list.filter(v => !v.emission).length} vidéo(s) sans émission précisée`],
    ['Personnes identifiées', people.size, `${list.reduce((s, v) => s + v.predictions, 0)} prédiction(s) validée(s) relevée(s)`]
  ].map(([t, v, n]) => `<div class="metric"><label>${t}</label><strong>${v}</strong><small>${n}</small></div>`).join('');
  personPanel(list);
  $('listTitle').textContent = $('person').value ? `Les émissions de ${name($('person').value)}` : 'Toutes les vidéos';
  $('listCount').textContent = `${list.length} vidéo(s)`;
  const sel = $('person').value;
  $('videos').innerHTML = (list.length ? '' : '<div class="empty">Aucune vidéo ne correspond à ces filtres.</div>') +
    list.slice(0, page).map(v => `<article class="video">
      <div class="video-date"><strong>${esc(fmtDate(v.date))}</strong><small>${v.duree_min} min</small></div>
      <div class="video-body">
        <div class="video-source"><span class="media-badge" style="--c:${mediaColor[v.media]}">${esc(v.media)}</span><span class="show ${v.emission ? '' : 'unknown'}">${esc(show(v))}</span></div>
        <h3><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.titre)}</a></h3>
        <div class="people">${v.participants.length ? v.participants.map(x => `<button class="chip ${x.id === sel ? 'on' : ''}" data-person="${esc(x.id)}">${esc(name(x.id))}<small>${esc(x.role)}</small></button>`).join('') : '<span class="muted">Participants non identifiés</span>'}</div>
        ${v.predictions ? `<div class="video-preds">${v.predictions} prédiction(s) validée(s) relevée(s) dans cette vidéo</div>` : ''}
      </div></article>`).join('') +
    (list.length > page ? '<button id="more" class="more">Afficher 40 vidéos de plus</button>' : '');
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => {
    $('person').value = $('person').value === b.dataset.person ? '' : b.dataset.person; page = 40; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  if ($('more')) $('more').onclick = () => { page += 40; render(); };
}

fetch('videos.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw Error(); return r.json(); }).then(d => {
  V = d;
  const medias = count(V.videos, v => v.media).map(([k]) => k);
  medias.forEach((m, i) => { mediaColor[m] = PALETTE[i % PALETTE.length]; $('media').add(new Option(m, m)); });
  const shows = count(V.videos, v => show(v)).map(([k]) => k).filter(k => k !== NO_SHOW).sort((a, b) => a.localeCompare(b, 'fr'));
  [...shows, NO_SHOW].forEach(s => $('emission').add(new Option(s, s)));
  const present = new Set(V.videos.flatMap(v => v.participants.map(x => x.id)));
  Object.entries(V.personnes).filter(([id]) => present.has(id)).forEach(([id, n]) => $('person').add(new Option(n, id)));
  $('videoCount').textContent = `${V.videos.length} vidéos analysées`;
  $('syncDate').textContent = V.metadata?.updated_at ? 'Données Fabric exportées le ' + new Date(V.metadata.updated_at).toLocaleString('fr-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' }) + ' (Montréal)' : '';
  $('footerSource').textContent = `Source : ${V.metadata?.source_label || 'Fabric'} · ${V.videos.length} vidéos`;
  ['q', 'media', 'emission', 'person', 'from', 'to'].forEach(id => $(id).addEventListener(id === 'q' ? 'input' : 'change', () => { page = 40; render(); }));
  $('reset').onclick = () => { ['q', 'media', 'emission', 'person', 'from', 'to'].forEach(id => $(id).value = ''); page = 40; render(); };
  const p = new URLSearchParams(location.search).get('personne');
  if (p && V.personnes[p]) $('person').value = p;
  render();
}).catch(() => { $('videos').innerHTML = '<p class="empty">Le fichier des vidéos n’a pas pu être chargé. Rechargez la page.</p>'; });
