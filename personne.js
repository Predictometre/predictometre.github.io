// Fiche personne : ?nom=Anne%20Nguyen (ou ?id=anne-nguyen). Lit personnes/index.json, personnes/<id>.json et videos.json.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fmtDate = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Date inconnue';
const fmtT = t => { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ' h ' : '') + String(m).padStart(h ? 2 : 1, '0') + ' min ' + String(s).padStart(2, '0') + ' s'; };
let IX = [], VIDS = null, F = null, shown = 30;

function isoDaysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
function defaultPeriod() { $('from').value = isoDaysAgo(365); $('to').value = new Date().toISOString().slice(0, 10); }

async function loadVideos() {
  if (!VIDS) { const v = await (await fetch('videos.json', { cache: 'no-cache' })).json(); VIDS = Object.fromEntries(v.videos.map(x => [x.video_id, x])); }
  return VIDS;
}

function suggest() {
  const q = norm($('personQ').value), box = $('personSug');
  if (q.length < 2) { box.hidden = true; return; }
  const hits = IX.filter(p => p.k.includes(q)).sort((a, b) => (b.p + b.m) - (a.p + a.m)).slice(0, 12);
  box.innerHTML = hits.map(p => `<button type="button" role="option" data-id="${esc(p.id)}">${esc(p.nom)} <small>${p.p} participation(s) · ${p.m} émission(s) où mentionné(e)</small></button>`).join('');
  box.hidden = !hits.length;
}

async function open(id, push = true) {
  $('personSug').hidden = true; $('choix').hidden = true;
  const p = IX.find(x => x.id === id); if (!p) return;
  if (push) history.pushState(null, '', '?nom=' + encodeURIComponent(p.nom));
  $('personQ').value = p.nom;
  $('pNom').innerHTML = esc(p.nom); $('pSous').textContent = 'Chargement de la fiche…';
  const [f] = await Promise.all([fetch('personnes/' + encodeURIComponent(id) + '.json', { cache: 'no-cache' }).then(r => r.json()), loadVideos()]);
  F = f; shown = 30;
  $('pSous').textContent = [f.fonctions, f.type].filter(x => x && x !== 'autre').join(' · ') || ' ';
  const medias = new Set([...f.participations, ...f.mentions].map(x => (VIDS[x.video_id] || {}).media).filter(Boolean));
  const cur = $('media').value;
  $('media').innerHTML = '<option value="">Tous les médias</option>' + [...medias].sort((a, b) => a.localeCompare(b, 'fr')).map(m => `<option${m === cur ? ' selected' : ''}>${esc(m)}</option>`).join('');
  render();
}

function resolve(nom) {
  const q = norm(nom); if (!q) return;
  const exact = IX.filter(p => p.k === q);
  if (exact.length === 1) return open(exact[0].id, false);
  const cands = exact.length ? exact : IX.filter(p => p.k.includes(q)).sort((a, b) => (b.p + b.m) - (a.p + a.m)).slice(0, 20);
  const el = $('choix'); el.hidden = false;
  el.innerHTML = cands.length
    ? `<div class="eyebrow">${exact.length ? 'HOMONYMES' : 'AUCUNE CORRESPONDANCE EXACTE'}</div><h2>Choisissez une personne pour « ${esc(nom)} »</h2>` + cands.map(p => `<button type="button" class="chip" data-id="${esc(p.id)}">${esc(p.nom)} <small>(${p.p} · ${p.m})</small></button>`).join(' ')
    : `<div class="eyebrow">AUCUN RÉSULTAT</div><h2>Personne ne correspond à « ${esc(nom)} »</h2><p class="muted">La fiche n’existe que pour les personnes du registre qui participent à une émission ou y sont nommées.</p>`;
}

function keep(vid) {
  const v = VIDS[vid] || {}, m = $('media').value, a = $('from').value, b = $('to').value;
  return (!m || v.media === m) && (!a || (v.date || '') >= a) && (!b || (v.date || '') <= b);
}

function head(v) {
  return `<div class="ep-head"><span class="date">${fmtDate(v.date)}</span> <span class="badge">${esc(v.media || '')}</span> ${v.emission ? `<span class="muted">${esc(v.emission)}</span>` : ''}</div>
    <div class="ep-title">${v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.titre || 'Épisode')}</a>` : esc(v.titre || 'Épisode')}</div>`;
}

function mark(t) {
  const parts = norm(F.nom).split(' ').filter(w => w.length > 2);
  return esc(t).replace(/[^\s,.;:!?«»"'’()]+/g, tok => parts.includes(norm(tok)) ? `<mark>${tok}</mark>` : tok);
}

function render() {
  if (!F) { $('metrics').innerHTML = ''; return; }
  const t = $('type').value;
  const P = F.participations.filter(x => keep(x.video_id));
  const M = F.mentions.filter(x => keep(x.video_id));
  const medias = new Set([...P, ...M].map(x => VIDS[x.video_id]?.media));
  $('metrics').innerHTML = [
    ['Participations', P.length, 'Entrevues et émissions où la personne prend la parole'],
    ['Émissions où elle est mentionnée', M.length, 'Épisodes où son nom est prononcé par d’autres'],
    ['Mentions', M.reduce((s, x) => s + x.n, 0), 'Passages où le nom revient'],
    ['Médias', medias.size, 'Diffuseurs concernés dans la période']
  ].map(([a, b, c]) => `<div class="metric"><label>${a}</label><strong>${b}</strong><small>${c}</small></div>`).join('');
  $('secP').hidden = t === 'm'; $('secM').hidden = t === 'p';
  $('countP').textContent = P.length + ' épisode(s)';
  $('listP').innerHTML = P.length ? P.map(x => `<article class="ep">${head(VIDS[x.video_id] || {})}<div class="muted">Rôle : ${esc(x.role)}</div></article>`).join('') : '<p class="muted">Aucune participation dans la période.</p>';
  $('countM').textContent = M.length + ' émission(s)';
  $('listM').innerHTML = M.length ? M.slice(0, shown).map(x => `<article class="ep">${head(VIDS[x.video_id] || {})}
      <div class="muted">${x.n} mention(s)${x.extraits.length < x.n ? ` · ${x.extraits.length ? 'premiers passages' : 'passages non affichés'}` : ''}</div>
      ${x.extraits.map(e => `<blockquote class="extrait"><div class="ex-head"><a class="t" href="${esc(e.url)}" target="_blank" rel="noopener">▶ Écouter à ${fmtT(e.t)}</a>${e.forme === 'nom de famille' ? ' <small class="muted">(nom de famille seul)</small>' : ''}</div>
        ${e.avant ? `<p class="ctx">${e.qui_avant ? `<strong>${esc(e.qui_avant)}</strong> : ` : ''}${mark(e.avant)}</p>` : ''}
        <p class="main">${e.qui ? `<strong>${esc(e.qui)}</strong> : ` : ''}${mark(e.texte)}</p>
        ${e.apres ? `<p class="ctx">${e.qui_apres ? `<strong>${esc(e.qui_apres)}</strong> : ` : ''}${mark(e.apres)}</p>` : ''}</blockquote>`).join('')}</article>`).join('')
    : '<p class="muted">Aucune mention dans la période.</p>';
  $('plus').hidden = M.length <= shown;
}

async function init() {
  defaultPeriod();
  const ix = await (await fetch('personnes/index.json', { cache: 'no-cache' })).json();
  IX = ix.personnes.map(p => ({ ...p, k: norm(p.nom) }));
  $('pIndex').textContent = IX.length.toLocaleString('fr-CA') + ' personnes';
  $('syncDate').textContent = 'Mis à jour le ' + new Date(ix.maj).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' });
  $('personQ').addEventListener('input', suggest);
  $('personQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); resolve($('personQ').value); } });
  document.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) open(b.dataset.id); else if (!e.target.closest('.person-pick')) $('personSug').hidden = true; });
  ['media', 'type', 'from', 'to'].forEach(id => $(id).addEventListener('change', () => { shown = 30; render(); }));
  $('reset').addEventListener('click', () => { defaultPeriod(); $('media').value = ''; $('type').value = ''; render(); });
  $('plus').addEventListener('click', () => { shown += 30; render(); });
  window.addEventListener('popstate', start);
  start();
}
function start() {
  const u = new URLSearchParams(location.search);
  if (u.get('id')) open(u.get('id'), false); else if (u.get('nom')) resolve(u.get('nom'));
}
init();
