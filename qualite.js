// Page « Qualité des données » : lit qualite.json, exporté de Fabric par exporter_qualite.py.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n, d = 0) => n == null ? '—' : Number(n).toLocaleString('fr-CA', { minimumFractionDigits: d, maximumFractionDigits: d });
const pc = (n, d = 1) => n == null ? '—' : `${nf(n, d)} %`;
const hrs = n => n == null ? '—' : nf(n, n < 10 ? 1 : 0);
const usd = n => n == null ? '—' : `${nf(n, 2)} $`;
// Confiance : une seule teinte, du foncé (haute) au clair (basse).
const CONF = [['attr_haute', 'Haute', '#0b6e66'], ['attr_moyenne', 'Moyenne', '#5fb3a7'], ['attr_basse', 'Basse', '#c4e4de']];

// Cellule avec barre : valeur en texte, part en barre (0-100 %), infobulle native.
function bar(value, label, tip) {
  if (value == null) return `<td class="q-num">—</td>`;
  const w = Math.max(0, Math.min(100, value));
  return `<td class="q-bar" title="${esc(tip)}"><span class="q-val">${label}</span><span class="track"><span class="fill" style="width:${w}%"></span></span></td>`;
}
const num = (v, tip) => `<td class="q-num"${tip ? ` title="${esc(tip)}"` : ''}>${v}</td>`;
const nameCell = r => `<th scope="row"><span class="q-name">${esc(r.nom)}</span><small>${esc(r.media)}${r.codee ? '' : ' · non codée'}</small></th>`;
const head = cols => `<thead><tr>${cols.map((c, i) => `<th scope="col"${i ? ' class="q-num"' : ''}>${c}</th>`).join('')}</tr></thead>`;

function table(id, cols, rows, total) {
  $(id).innerHTML = head(cols) + `<tbody>${rows.map(r => `<tr${r.codee ? '' : ' class="q-off"'}>${r.cells}</tr>`).join('')}</tbody>` +
    (total ? `<tfoot><tr>${total}</tr></tfoot>` : '');
}

function render(D) {
  const S = D.sources, T = D.total;
  $('hours').textContent = `${nf(T.heures)} heures codables`;
  $('syncDate').textContent = `Mis à jour le ${new Date(D.metadata.updated_at).toLocaleString('fr-CA', { dateStyle: 'long', timeStyle: 'short' })}`;
  $('footerSource').textContent = `Source : ${D.metadata.source_label}`;
  $('metrics').innerHTML = [
    ['Temps de parole nommé', pc(T.pct_parole_nommee), 'attribué à une personne identifiée'],
    ['Interventions codées', nf(T.interventions_codees), `${pc(T.pct_nommees_codees)} des interventions nommées`],
    ['Prédictions extraites', nf(T.predictions), `${nf(T.validees)} validées · ${nf(T.pred_par_intervention, 2)} par intervention`],
    ['Citations retrouvées', pc(T.pct_citations_retrouvees), 'mot pour mot dans la transcription'],
  ].map(([t, v, n]) => `<div class="metric"><label>${t}</label><strong>${v}</strong><small>${n}</small></div>`).join('');

  // 1. Parcours
  const f = r => nameCell(r) + num(nf(r.episodes)) + num(hrs(r.heures)) + num(nf(r.interventions)) +
    bar(r.pct_interventions_nommees, pc(r.pct_interventions_nommees, 0), `${nf(r.interventions_nommees)} interventions nommées sur ${nf(r.interventions)}`) +
    (r.codee ? bar(r.pct_nommees_codees, nf(r.interventions_codees), `${nf(r.interventions_codees)} codées sur ${nf(r.interventions_nommees)} nommées (${pc(r.pct_nommees_codees)})`) : num('non codée')) +
    num(nf(r.predictions)) +
    (r.predictions ? bar(100 * r.validees / r.predictions, nf(r.validees), `${nf(r.validees)} validées sur ${nf(r.predictions)} prédictions`) : num('—'));
  table('funnel', ['Source', 'Épisodes', 'Heures', 'Interventions', 'Nommées', 'Codées', 'Prédictions', 'Validées'],
    S.map(r => ({ codee: r.codee, cells: f(r) })), f(T));

  // 2. Transcription
  const t = r => nameCell(r) + num(hrs(r.heures)) +
    bar(r.pct_parole_nommee, pc(r.pct_parole_nommee, 0), `${pc(r.pct_parole_nommee)} du temps de parole attribué à une personne nommée`) +
    num(pc(r.pct_segments_retires), 'Part des segments écartés comme répétitions') +
    num(r.attente_retranscription ? nf(r.attente_retranscription) : '—', 'Épisodes à retranscrire avec le modèle actuel ; exclus du codage en attendant');
  table('transcription', ['Source', 'Heures', 'Temps de parole nommé', 'Segments retirés', 'En attente de retranscription'],
    S.map(r => ({ codee: r.codee, cells: t(r) })), t(T));

  // 3. Identification : barre empilée 100 % par niveau de confiance
  $('confLegend').innerHTML = CONF.map(([, l, c]) => `<span><i style="background:${c}"></i>Confiance ${l.toLowerCase()}</span>`).join('');
  const stack = r => {
    const n = CONF.reduce((a, [k]) => a + (r[k] || 0), 0);
    if (!n) return `<td class="q-num">—</td>`;
    const parts = CONF.map(([k, l, c]) => `<span style="width:${100 * (r[k] || 0) / n}%;background:${c}" title="${l} : ${nf(r[k])} (${pc(100 * (r[k] || 0) / n)})"></span>`).join('');
    return `<td class="q-stack"><span class="q-stackbar">${parts}</span><small>${pc(100 * r.attr_haute / n, 0)} haute</small></td>`;
  };
  const i = r => nameCell(r) + num(nf(r.attributions)) + stack(r) +
    num(nf(r.attr_sans_nom), 'Voix rattachées à un rôle (ex. « Animateur ») sans nom de personne') +
    num(pc(r.pct_attr_validees), 'Rattachements confirmés par une personne plutôt que par la machine');
  table('identification', ['Source', 'Voix rattachées', 'Confiance', 'Sans nom', 'Validées par une personne'],
    S.map(r => ({ codee: r.codee, cells: i(r) })), i(T));

  // 4. Rendement
  $('versions').innerHTML = head(['Version', 'Interventions codées', 'Prédictions', 'Validées', 'Par intervention', 'Citations retrouvées', 'Coût estimé']) +
    `<tbody>${D.versions.map(v => `<tr><th scope="row"><span class="q-name">${esc(v.version)}</span></th>${num(nf(v.interventions_codees))}${num(nf(v.predictions))}${num(nf(v.validees))}${num(nf(v.pred_par_intervention, 2))}${num(pc(v.pct_citations_retrouvees))}${num(usd(v.cout_usd))}</tr>`).join('')}</tbody>`;
  const codees = S.filter(r => r.codee && r.interventions_codees);
  const maxPI = Math.max(...codees.map(r => r.pred_par_intervention || 0), 0.01);
  const y = r => nameCell(r) + num(nf(r.interventions_codees)) +
    bar(r.pred_par_intervention == null ? null : 100 * r.pred_par_intervention / maxPI, nf(r.pred_par_intervention, 2), `${nf(r.predictions)} prédictions pour ${nf(r.interventions_codees)} interventions codées`) +
    num(nf(r.pred_par_episode_code, 2), `${nf(r.episodes_codes)} épisodes ont au moins une intervention codée`) +
    num(pc(r.pct_citations_retrouvees)) + num(usd(r.cout_par_prediction), `Coût estimé total : ${usd(r.cout_usd)}`);
  table('rendement', ['Source', 'Interventions codées', 'Prédictions par intervention', 'Par épisode codé', 'Citations retrouvées', 'Coût par prédiction'],
    codees.map(r => ({ codee: true, cells: y(r) })), y(T));
}

fetch('qualite.json', { cache: 'no-store' }).then(r => r.json()).then(render)
  .catch(() => { $('metrics').innerHTML = '<p class="empty">Les données de qualité ne sont pas disponibles pour le moment.</p>'; });
