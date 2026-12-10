// Source des données du Prédictomètre : data.json, exporté de Fabric (base ref_predictometre)
// par exporter_site.py. Le fichier est régénéré puis poussé sur GitHub à chaque mise à jour.
async function loadData() {
  const r = await fetch('data.json', { cache: 'no-store' });
  if (!r.ok) throw Error('Chargement');
  return r.json();
}
