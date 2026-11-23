// Source des données du Prédictomètre : lecture en direct du Google Sheet « Prédictions ».
// La feuille doit rester partagée en lecture (« Toute personne disposant du lien »).
// En cas d'échec (réseau, partage retiré), le site se rabat sur la copie data.json.
const SHEET_ID = '1NwhxSnRQ8mZaJW4nwqRazd_Y4UAiIU25tD5uISY-oCw';
const SHEET_TABS = {
  predictions: { gid: 0,    id: 'prediction_id' },   // Prédictions
  evaluations: { gid: 1002, id: 'evaluation_id' },   // Évaluations
  sources:     { gid: 1003, id: 'source_id' },       // Sources
  proofs:      { gid: 1004, id: 'preuve_id' },       // Preuves
  authors:     { gid: 1005, id: 'intervenant_id' },  // Intervenants
  media:       { gid: 1006, id: 'media_id' }         // Médias
};

// Analyseur CSV (RFC 4180) : guillemets, virgules et retours de ligne dans les cellules.
function parseCSV(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function toObjects(text, idColumn) {
  const [header, ...rows] = parseCSV(text.replace(/^﻿/, ''));
  const cols = header.map(h => h.trim());
  return rows
    .map(r => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? '').trim()])))
    .filter(o => o[idColumn]);
}

async function loadFromSheet() {
  const entries = await Promise.all(Object.entries(SHEET_TABS).map(async ([key, t]) => {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${t.gid}`, { cache: 'no-store' });
    if (!r.ok) throw Error(`Onglet ${key} : HTTP ${r.status}`);
    const text = await r.text();
    if (text.trimStart().startsWith('<')) throw Error(`Onglet ${key} : la feuille n’est pas accessible publiquement`);
    return [key, toObjects(text, t.id)];
  }));
  const d = Object.fromEntries(entries);
  d.metadata = { updated_at: new Date().toISOString(), source_spreadsheet_id: SHEET_ID, source_label: 'Google Sheets · Prédictions (en direct)', live: true };
  return d;
}

async function loadData() {
  try {
    return await loadFromSheet();
  } catch (e) {
    console.warn('Prédictomètre : lecture du Google Sheet impossible, utilisation de data.json.', e);
    const r = await fetch('data.json');
    if (!r.ok) throw Error('Chargement');
    const d = await r.json();
    d.metadata = { ...(d.metadata || {}), live: false };
    return d;
  }
}
