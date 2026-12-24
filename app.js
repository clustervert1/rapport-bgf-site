/* Rapport d'analyse BGF III : saisie par feuille, comme dans le classeur de collecte */
const $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const F = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const SITES = ['SK', 'MAN', 'TSH', 'KIN'], NOMS = ['Sud-Kivu', 'Maniema', 'Tshopo', 'Kinshasa'];
const STATUTS = ['En bonne voie', 'En retard', 'Pas encore démarré', 'Donnée non disponible'];
const CLE = 'rapport-bgf3';

/* Juin à décembre 2026, puis un trimestre à la fois jusqu'à mars 2029 */
const PERIODES = ['Juin à décembre 2026'];
for (let a = 2027; a < 2030; a++) for (const t of ['Janvier à mars', 'Avril à juin', 'Juillet à septembre', 'Octobre à décembre'])
  if (a < 2029 || t === 'Janvier à mars') PERIODES.push(t + ' ' + a);

/* Catégories de bénéficiaires : avec les trois niveaux d'autorités */
const NB = 'Nouveaux bénéficiaires';
const CATS = ['Ménages', 'Institution universitaire', 'Institution étatique', 'Autorités locales', 'Autorités provinciales', 'Autorités nationales', 'ONG locale', 'Secteur privé', 'Autre'];
/* Types d'activité */
const TACT = ['Formation', 'Sensibilisation', 'Enquête', 'Réunion / Ateliers', 'Appui matériel', 'Collecte de données', 'Suivi partenaires', 'Autre'];
const VIA = ['Subvention locale', 'Partenaire local', 'Activité directe du projet'];
const AUCUN = 'Aucun nouveau bénéficiaire';
const DONT = ['h', 'f', 'j', 'pa'];
const LISTES = {
  'Activités clés': { titre: 'Activités clés menées sur la période', cols: [['sortie', 'Sortie', 230], ['resp', 'Contributeur', 130], ['act', 'Activité', 350], ['ind', 'Indicateurs', 130], ['tact', "Type d'activité", 170, TACT], ['lieux', 'Lieu', 190], ['date', 'Date', 140], ['liens', 'Liens utiles', 210]] },
  'Succès et défis': { titre: 'Ce qui a bien fonctionné et les défis rencontrés', cols: [['sortie', 'Sortie', 230], ['resp', 'Contributeur', 130], ['succes', 'Ce qui a bien fonctionné', 430], ['defi', 'Défis', 430], ['prov', 'Province (site)', 130]] },
  'Priorités': { titre: 'Priorités de la prochaine période et appui attendu', cols: [['sortie', 'Sortie', 230], ['resp', 'Contributeur', 130], ['prio', 'Priorité', 430], ['appui', 'Appui attendu', 430], ['prov', 'Province (site)', 130]] },
  'Recommandations': { titre: "Points d'attention et recommandations", cols: [['par', 'Contributeur', 130], ['constat', 'Constat', 440], ['action', 'Action proposée', 440], ['prov', 'Province (site)', 130], ['resp', "Responsable de l'action", 140], ['ech', 'Échéance', 130]] },
  /* 4e élément d'une colonne : liste de choix, ou 'n' pour un nombre */
  [NB]: { titre: 'Nouveaux bénéficiaires de la période', cols: [['sortie', 'Sortie', 220], ['resp', 'Contributeur', 120], ['prov', 'Province (site)', 110, ['Sud-Kivu', 'Maniema', 'Tshopo', 'Kinshasa']], ['via', 'À travers', 180, VIA], ['tact', "Type d'activité", 170, TACT], ['nomvia', 'Nom de la subvention ou du partenaire', 180], ['cat', 'Catégorie', 190, CATS], ['groupe', 'Groupe', 190], ['total', 'Nombre', 76, 'n'], ['h', 'Hommes', 76, 'n'], ['f', 'Femmes', 76, 'n'], ['j', 'Jeunes', 76, 'n'], ['pa', 'Peuples autochtones', 96, 'n'], ['liens', 'Liens utiles', 170]] }
};
const LIGNE = Object.fromEntries(FEUILLES.flatMap(f => f.lignes.filter(l => l.id).map(l => [l.id, l])));
/* Un indicateur et ses sous-lignes « dont » */
const code = id => id.split('#')[0];
const BLOC = {};
for (const id in LIGNE) (BLOC[code(id)] ||= []).push(id);
/* Une part ou un pourcentage ne s'additionne pas */
const part = id => /^part |part attribuable/.test(LIGNE[id].lib);

/* ---- Données ---- */
/* Chaque période : k = contributions par indicateur, st = statuts, c = commentaires généraux, t = listes */
const vide = () => ({ k: {}, st: {}, c: {}, t: Object.fromEntries(Object.keys(LISTES).map(k => [k, []])) });
/* Colonnes qui portent plusieurs valeurs */
const PLUSIEURS = ['liens', 'ind', 'lieux'];
/* Un lieu écrit en toutes lettres devient province et territoire. Ce qui n'est pas reconnu reste affiché (lieuDit). */
function lieuxDuTexte(x) {
  const N = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-\s]+/g, ' ').trim(), mots = s => String(s || '').split(/,|;|\/|\bet\b/).map(m => m.trim()).filter(Boolean);
  const pr = m => Object.keys(GEO).find(p => N(p) === N(m)), l = [], reste = [], base = mots(x.prov).map(pr).filter(Boolean);
  const mettre = (prov, terr) => { if (!l.some(y => y.prov === prov && y.terr === terr)) l.push({ pays: PAYS[0], prov, terr }); };
  for (const m of mots(x.lieu)) {
    if (pr(m)) { mettre(pr(m), ''); continue; }
    const ou = Object.keys(GEO).filter(p => GEO[p].some(t => N(t) === N(m))), p = base.find(b => ou.includes(b)) || (ou.length === 1 ? ou[0] : '');
    if (p) mettre(p, GEO[p].find(t => N(t) === N(m))); else reste.push(m);
  }
  for (const p of base) if (!l.some(y => y.prov === p)) mettre(p, '');
  if (reste.length) x.lieuDit = reste.join(', ');
  return l;
}
/* Tshopo : Opala, Isangi */
const lieuxTexte = l => [...new Set((l || []).map(x => x.prov))].map(p => { const t = l.filter(x => x.prov === p && x.terr).map(x => x.terr); return t.length ? `${p} : ${t.join(', ')}` : p; });
/* Une sauvegarde d'avant l'ajout d'une liste reste lisible */
const completer = d => { for (const p of Object.values(d.per)) for (const k in LISTES) { p.t[k] ||= []; for (const x of p.t[k]) for (const [c] of LISTES[k].cols) x[c] ??= c === 'lieux' ? lieuxDuTexte(x) : PLUSIEURS.includes(c) ? [] : ''; } return d; };
let S, U = { p: 0, f: 'Programme', so: '', moi: '', mode: 'tableau', fi: '' }, FO = null;
const neuf = () => completer({ version: 2, per: { 0: JSON.parse(JSON.stringify(DEPART)) }, ref: {}, bi: '', sauve: '' });
const valable = d => d && d.version === 2 && d.per && d.ref && Object.values(d.per).every(p => p.k && p.st && p.c && p.t);
/* Première version : une seule valeur par indicateur. Elle devient la contribution du responsable. */
function convertir(d) {
  if (!d || d.version !== 1 || !d.per || !d.ref || !Object.values(d.per).every(p => p.v && p.st && p.c && p.l && p.t)) return d;
  for (const p of Object.values(d.per)) {
    p.k = {};
    for (const c in BLOC) {
      const v = {}, l = []; let com = '';
      for (const id of BLOC[c]) { if (p.v[id]) v[id] = p.v[id]; if (p.l[id]) l.push(...p.l[id]); }
      if (DEPART.k[c] && p.c[c]) { com = p.c[c]; delete p.c[c]; }
      if (Object.keys(v).length || l.length || com) p.k[c] = [{ qui: d.ref[c]?.resp ?? LIGNE[c].resp ?? '', v, c: com, l, le: '' }];
    }
    delete p.v; delete p.l;
  }
  d.version = 2; return d;
}
/* per().fin : date à laquelle le rapport de la période a été terminé. Les envois sont alors bloqués. */
const per = (p = U.p) => S.per[p] || (S.per[p] = vide());
const champ = (id, k) => S.ref[id]?.[k] ?? LIGNE[id][k] ?? '';

/* Un texte n'est jamais compté comme un nombre ; une cellule vide n'est pas un zéro */
function nombre(x) {
  if (typeof x === 'number') return x;
  const s = String(x ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  return s !== '' && isFinite(s) ? Number(s) : null;
}
const contribs = (c, p = U.p) => S.per[p]?.k[c] || [];
const somme = l => { const n = l.map(nombre).filter(x => x !== null); return n.length ? Math.round(n.reduce((a, b) => a + b, 0) * 1e6) / 1e6 : null; };
const site = (id, n, p = U.p) => somme(contribs(code(id), p).map(x => x.v[id]?.[n]));
const siteTexte = (id, n) => { if (!part(id)) { const x = site(id, n); return x === null ? '' : x; } const v = contribs(code(id)).map(x => x.v[id]?.[n]).filter(x => x !== undefined && x !== ''); return v.length === 1 ? v[0] : v.join(' ; '); };
const total = (id, p = U.p) => part(id) ? null : somme(contribs(code(id), p).flatMap(x => x.v[id] || []));
/* Ce qui a été atteint avant la période affichée */
function avant(id) {
  let t = null;
  for (let p = 0; p < U.p; p++) { const x = total(id, p); if (x !== null) t = (t || 0) + x; }
  return t;
}
function taux(id) {
  const c = nombre(champ(id, 'cib')), r = nombre(champ(id, 'ref')), a = avant(id), t = total(id);
  return c === null || r === null || c === r || (a === null && t === null) ? null : ((a || 0) + (t || 0)) / (c - r);
}
const pct = x => x === null ? '' : (x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' %';

/* ---- Enregistrement ---- */
function ecrire() {
  clearTimeout(ecrire.t); ecrire.t = 0;
  if (window.EL) return EL.ecrire();
  try {
    localStorage.setItem(CLE, JSON.stringify(S));
    localStorage.setItem(CLE + '-ecran', JSON.stringify(U));
    $('etat').className = ''; $('etat').textContent = 'Enregistré à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + (S.sauve ? ', dernière sauvegarde le ' + S.sauve : ', aucune sauvegarde encore');
  } catch { $('etat').className = 'mal'; $('etat').textContent = 'Enregistrement impossible : faites une sauvegarde maintenant'; }
}
const garder = () => { clearTimeout(ecrire.t); ecrire.t = setTimeout(ecrire, window.EL ? 900 : 300); };
function lire() {
  const brut = localStorage.getItem(CLE);
  try { const d = JSON.parse(brut); if (d?.version === 1) localStorage.setItem(CLE + '-v1', brut); const n = convertir(d); S = valable(n) ? completer(n) : neuf(); } catch { S = neuf(); }
  try { const u = JSON.parse(localStorage.getItem(CLE + '-ecran')); if (u && PERIODES[u.p] && (LISTES[u.f] || FEUILLES.some(f => f.id === u.f))) U = { ...U, ...u, fi: '' }; } catch { }
}
function dire(t, annuler) {
  const m = $('message'); m.textContent = t; m.className = 'on';
  if (annuler) { const b = document.createElement('button'); b.textContent = 'Annuler'; b.onclick = () => { m.className = ''; annuler(); }; m.append(b); }
  clearTimeout(dire.t); dire.t = setTimeout(() => m.className = '', annuler ? 9000 : 4500);
}
function telecharger(blob, nom) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---- Affichage ---- */
const web = u => /^https?:\/\//i.test(u || '');
const nomLien = l => { if (l.n) return l.n; try { const p = new URL(l.u); const s = decodeURIComponent(p.pathname.split('/').filter(Boolean).pop() || ''); return /\s|\./.test(s) || s.length < 30 && s ? s : p.hostname; } catch { return l.u; } };
const cellLiens = (l, k) => `<td class="liens">${listeLiens(l)}<button class="lien" data-liens="${E(k)}">${l?.length ? 'Modifier' : 'Ajouter un lien'}</button></td>`;
const zone = (k, v, l) => `<textarea rows="1" data-${k} aria-label="${E(l)}">${E(v)}</textarea>`;

/* Qui a envoyé une contribution sans figurer dans le nom prévu */
const envoyeurs = i => { const p = String(champ(i, 'resp') || '').toLowerCase(); return [...new Set(contribs(code(i)).map(x => x.qui))].filter(q => q && !p.includes(q.trim().toLowerCase())); };
/* ---- Lieu en cascade et indicateurs d'une activité ---- */
const optTerr = (p, c) => `<option value="">${p ? 'Choisir' : "Choisir d'abord la province"}</option>${(GEO[p] || []).map(t => `<option${t === c ? ' selected' : ''}>${E(t)}</option>`).join('')}`;
function champLieu(x = {}) {
  const o = l => l.map(p => `<option${p === x.prov ? ' selected' : ''}>${E(p)}</option>`).join(''), autres = Object.keys(GEO).filter(p => !NOMS.includes(p));
  return `<div class="lx"><label>Pays<select>${PAYS.map(p => `<option>${E(p)}</option>`).join('')}</select></label><label>Province<select data-cprov="1"><option value="">Choisir</option><optgroup label="Sites du projet">${o(NOMS)}</optgroup><optgroup label="Autres provinces">${o(autres)}</optgroup></select></label><label>Territoire<select${x.prov ? '' : ' disabled'}>${optTerr(x.prov, x.terr)}</select></label><button type="button" class="lien" data-oterlieu="1">Retirer</button></div>`;
}
const zoneLieux = (l, id) => `<div id="${id}">${(l?.length ? l : [{}]).map(champLieu).join('')}</div><button type="button" class="lien" data-pluslieu="${id}">Ajouter un autre lieu</button>`;
const lireLieux = z => [...z.querySelectorAll('.lx')].map(x => { const [a, b, c] = [...x.querySelectorAll('select')].map(s => s.value); return { pays: a, prov: b, terr: c }; }).filter((x, n, l) => x.prov && l.findIndex(y => y.prov === x.prov && y.terr === x.terr) === n);
const ligneInd = i => `<div class="ix" data-ind="${i}"><span><b>${E(LIGNE[i].code)}</b> ${E(LIGNE[i].lib)}</span><button type="button" class="lien" data-oterind="1">Retirer</button></div>`;
/* La sortie de l'activité vient en premier dans la liste */
function optInd(sortie) {
  const g = []; for (const f of FEUILLES) { let c = null; for (const l of f.lignes) { if (l.g || !c) g.push(c = [l.g || f.titre, []]); if (l.code) c[1].push(l); } }
  return `<option value="">Ajouter un indicateur</option>` + g.filter(x => x[1].length).sort((a, b) => (b[0] === sortie) - (a[0] === sortie)).map(([t, l]) => `<optgroup label="${E(t)}">${l.map(x => `<option value="${x.id}">${E(x.code)} : ${E(x.lib)}</option>`).join('')}</optgroup>`).join('');
}
const zoneInds = (l, id, sortie) => `<div id="${id}">${(l || []).filter(i => LIGNE[i]).map(ligneInd).join('')}</div><select data-plusind="${id}" aria-label="Ajouter un indicateur">${optInd(sortie)}</select>`;
const lireInds = z => [...z.querySelectorAll('[data-ind]')].map(x => x.dataset.ind);
const liees = c => per().t['Activités clés'].filter(x => x.ind.includes(c));
/* Valeur d'une colonne en texte */
const texteCol = (k, x) => k === 'ind' ? x.ind.map(i => LIGNE[i]?.code).filter(Boolean).join(', ') : k === 'lieux' ? [...lieuxTexte(x.lieux), x.lieuDit].filter(Boolean).join(' ; ') : x[k] ?? '';
const jour = d => d ? 'le ' + d.split('-').reverse().join('/') : '';
const val = x => typeof x === 'number' ? F(x) : x ?? '';
const listeLiens = l => (l || []).map(x => web(x.u) ? `<a href="${E(x.u)}" target="_blank" rel="noopener noreferrer">${E(nomLien(x))}</a>` : `<span>${E(x.n || x.u)}</span>`).join('');
const champLien = (x = {}) => `<div class="li"><input aria-label="Nom du lien" placeholder="Nom du document" value="${E(x.n)}"><input aria-label="Adresse du lien" placeholder="https://" value="${E(x.u)}"></div>`;
const lireLiens = z => [...z.querySelectorAll('.li')].map(x => { const [n, u] = x.querySelectorAll('input'); return { n: n.value.trim(), u: adresse(u.value) }; }).filter(x => x.n || x.u);

/* Taux et sa barre, limitée à la largeur de la cellule */
const jauge = i => { const x = taux(i); return x === null || x === undefined || x === '' ? '' : `<b>${pct(x)}</b><i><u style="width:${Math.max(0, Math.min(100, x * 100))}%"></u></i>`; };
/* Fiche d'un indicateur : contributeurs, puis leurs contributions, puis le contenu. En lecture. */
/* MO : contribution en cours de correction dans la fiche ; OUV : celle qui reste dépliée */
let MO = null, OUV = -1;
const aujourdhui = () => { const m = new Date(); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`; };
function saisieFiche(c) {
  const x = MO.x;
  return `<table class="corr"><thead><tr><th></th>${NOMS.map(s => `<th>${s}</th>`).join('')}<th>Total</th></tr></thead><tbody>${BLOC[c].map(id => `<tr><td>${E(id === c ? LIGNE[c].unite || 'Nombre' : LIGNE[id].lib)}</td>${NOMS.map((s, n) => { const y = x.v[id]?.[n] ?? ''; return `<td><input inputmode="decimal" autocomplete="off" data-m="${id}|${n}" aria-label="${E(LIGNE[id].lib)}, ${s}" value="${E(typeof y === 'number' ? String(y).replace('.', ',') : y)}"${y !== '' && nombre(y) === null ? ' class="texte"' : ''}></td>`; }).join('')}<td><b id="m-${id}">${part(id) ? '' : val(somme(x.v[id] || []) ?? '')}</b></td></tr>`).join('')}</tbody></table>
<h4>Commentaire</h4><textarea id="mcom" rows="3" aria-label="Commentaire">${E(x.c)}</textarea><h4>Liens utiles</h4><div id="mlis">${[...x.l, {}].map(champLien).join('')}</div><button type="button" class="lien" data-pluslien="mlis">Ajouter un autre lien</button>
<div class="pied"><button class="btn" id="mok">Enregistrer</button><button class="btn clair" id="mnon">Annuler</button></div>`;
}
/* Vrai si une correction attend : on ne quitte pas la fiche sans l'enregistrer ou l'annuler */
function retenu() {
  if (!MO) return false;
  if (!MO.change) { MO = null; return false; }
  dire("Enregistrez ou annulez d'abord la correction en cours."); $('mok')?.scrollIntoView({ block: 'center' }); return true;
}
function corriger(n) {
  if (retenu()) return; const c = U.fi;
  if ([FO, ...Object.values(FOS)].some(f => f?.n >= 0 && f.c === c)) return dire('Cet indicateur est déjà en cours de correction dans « Remplir ».');
  MO = { n, change: false, x: JSON.parse(JSON.stringify(contribs(c)[n])) }; OUV = n; redessiner(); document.querySelector('[data-m]').focus({ preventScroll: true });
}
function enregistrerFiche() {
  const x = MO.x; x.c = $('mcom').value.trim(); x.l = lireLiens($('mlis'));
  if (!Object.keys(x.v).length && !x.c && !x.l.length) return dire('Gardez au moins un chiffre, un commentaire ou un lien.');
  x.co = aujourdhui(); per().k[U.fi][MO.n] = x; MO = null; redessiner(); garder(); (window.EL ? EL.confirmer : dire)('Correction enregistrée.');
}
/* Redessine la fiche sans refermer ce qui est ouvert ni bouger la page */
function redessiner() {
  const p = document.querySelector('.fi'), h = p?.scrollTop, o = [...document.querySelectorAll('.fi details')].map(d => d.open); rendre();
  document.querySelectorAll('.fi details').forEach((d, i) => { if (o[i]) d.open = true; }); const q = document.querySelector('.fi'); if (q) q.scrollTop = h || 0;
}
function vueFiche(c) {
  const f = FEUILLES.find(f => f.lignes.some(l => l.id === c)), l = LIGNE[c], par = new Map();
  const rang = new Map(contribs(c).map((x, n) => [x, n]));
  for (const x of contribs(c)) { const k = String(x.qui).trim().toLowerCase(); if (!par.has(k)) par.set(k, []); par.get(k).push(x); }
  const chiffre = (t, v) => `<div><span>${t}</span><b>${v === '' || v === null || v === undefined ? '-' : E(v)}</b></div>`;
  const sites = x => SITES.map((_, n) => n).filter(n => BLOC[c].some(id => (x.v[id]?.[n] ?? '') !== ''));
  const contenu = x => {
    if (MO && MO.n === rang.get(x)) return saisieFiche(c);
    const s = sites(x), ids = BLOC[c].filter(id => x.v[id]);
    return (ids.length ? `<table><thead><tr><th></th>${s.map(n => `<th>${NOMS[n]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${ids.map(id => `<tr><td>${E(id === c ? l.unite || 'Nombre' : LIGNE[id].lib)}</td>${s.map(n => `<td>${E(val(x.v[id][n]))}</td>`).join('')}<td><b>${part(id) ? '' : val(somme(x.v[id]) ?? '')}</b></td></tr>`).join('')}</tbody></table>` : '<p>Aucun chiffre.</p>')
      + `<h4>Commentaire</h4><p class="com">${E(x.c) || '-'}</p><h4>Liens utiles</h4><div class="liens">${listeLiens(x.l) || '-'}</div><div class="pied"><button class="btn" data-corriger="${rang.get(x)}">Modifier</button></div>`;
  };
  const uneSeule = contribs(c).length === 1;
  return `<div class="barre"><button class="btn clair" id="retour">Retour au tableau</button><h2>${E(f.titre)}</h2></div><div class="page fi"><section class="carte"><p class="code">${E(l.code)}</p><h3>${E(l.lib)}</h3><div class="chiffres">${f.court ? '' : chiffre('Cible 2029', val(champ(c, 'cib'))) + chiffre('Référence 2026', val(champ(c, 'ref')))}${SITES.map((_, n) => chiffre(NOMS[n], val(siteTexte(c, n)))).join('')}${chiffre('Total', val(total(c) ?? ''))}${f.court ? '' : chiffre('Taux', pct(taux(c)))}</div></section>
<section class="carte"><h2>Contributeurs${par.size ? ` (${par.size})` : ''}</h2>${par.size ? [...par.values()].map(k => `<details class="qui"${par.size === 1 || k.some(x => rang.get(x) === OUV) ? ' open' : ''}><summary><b>${E(k[0].qui || 'Contributeur non précisé')}</b><span>${k.length} contribution${k.length > 1 ? 's' : ''}${part(c) || somme(k.flatMap(x => x.v[c] || [])) === null ? '' : ', total ' + val(somme(k.flatMap(x => x.v[c] || [])))}</span></summary>${k.map((x, n) => `<details class="une"${uneSeule || rang.get(x) === OUV ? ' open' : ''}><summary><b>Contribution ${n + 1}</b><span>${[sites(x).map(n => NOMS[n]).join(', '), jour(x.le), x.co ? 'corrigée ' + jour(x.co) : ''].filter(Boolean).join(', ')}</span></summary><div class="contenu">${contenu(x)}</div></details>`).join('')}</details>`).join('') : '<p class="rien">Aucune contribution pour cette période.</p>'}</section>
<section class="carte"><h2>Activités clés rattachées${liees(c).length ? ` (${liees(c).length})` : ''}</h2>${liees(c).map(x => `<article class="liee"><p class="com">${E(x.act)}</p><small>${E([auteur(x), x.tact, ...lieuxTexte(x.lieux), x.date].filter(Boolean).join(', '))}</small>${x.liens.length ? `<div class="liens">${listeLiens(x.liens)}</div>` : ''}</article>`).join('') || '<p class="rien">Aucune activité rattachée pour cette période.</p>'}</section></div>`;
}
function vueIndicateurs(f) {
  const d = per(), larg = f.court ? [58, 400, 66, 66, 66, 66, 80, 130, 280, 200] : [58, 262, 82, 82, 58, 58, 58, 58, 66, 58, 136, 112, 204, 146];
  const h = (t, x = '') => `<th rowspan="2" ${x}>${t}</th>`;
  const tete = `<tr>${h('Code', 'class="col1"')}${h('Indicateur', 'class="col2"')}${f.court ? '' : h('Cible 2029') + h('Référence 2026')}<th colspan="4" class="c">${f.court ? 'Réalisé' : 'Atteint'} sur la période</th>${h('Total')}${f.court ? '' : h('Taux') + h('Statut')}${h('Contributeur')}${h('Commentaire')}${h('Liens utiles')}</tr><tr>${SITES.map((s, n) => `<th class="c" title="${NOMS[n]}">${s}</th>`).join('')}</tr>`;
  /* Au survol d'un chiffre : qui a envoyé quoi */
  const detail = (i, n) => contribs(code(i)).filter(x => (x.v[i]?.[n] ?? '') !== '').map(x => `${x.qui} : ${val(x.v[i][n])}`).join('\n');
  const calcs = i => SITES.map((_, n) => `<td class="site" title="${E(detail(i, n))}">${E(val(siteTexte(i, n)))}</td>`).join('') + `<td class="calc">${val(total(i) ?? '')}</td>` + (f.court ? '' : `<td class="taux" id="x-${i}">${jauge(i)}</td>`);
  const corps = f.lignes.map(l => {
    if (l.g) return `<tr class="groupe"><td colspan="${larg.length}"><span>${E(l.g)}</span></td></tr>`;
    const i = l.id, st = d.st[i] || '', nom = l.code || l.lib, k = l.code ? contribs(i) : [];
    const notes = k.filter(x => x.c).map(x => `<p>${E(x.c.replace(/\n{2,}/g, '\n'))}<small>${E(x.qui)}</small></p>`).join('');
    return `<tr class="${l.code ? 'princ' : 'sous'}"><td class="t col1">${l.code ? `<button class="nomind" data-fiche="${i}">${E(l.code)}</button>` : ''}</td><td class="t col2">${l.code ? `<button class="nomind" data-fiche="${i}">${E(l.lib)}</button>` : E(l.lib)}${l.unite ? `<small>${E(l.unite)}</small>` : ''}</td>`
      + (f.court ? '' : `<td class="n">${zone(`ref="${i}|cib"`, champ(i, 'cib'), 'Cible ' + nom)}</td><td class="n">${zone(`ref="${i}|ref"`, champ(i, 'ref'), 'Référence ' + nom)}</td>`)
      + calcs(i)
      + (f.court ? '' : `<td class="s${STATUTS.indexOf(st) + 1}"><select data-st="${i}" aria-label="Statut ${E(nom)}"><option></option>${STATUTS.map(s => `<option${s === st ? ' selected' : ''}>${s}</option>`).join('')}</select></td>`)
      + `<td>${zone(`ref="${i}|resp"`, champ(i, 'resp'), 'Contributeur ' + nom)}${l.code && envoyeurs(i).length ? `<div class="notes">${envoyeurs(i).map(q => `<p>${E(q)}</p>`).join('')}</div>` : ''}</td><td>${zone(`c="${i}"`, d.c[i], 'Commentaire ' + nom)}${notes ? `<div class="notes">${notes}</div>` : ''}</td><td class="liens">${listeLiens(k.flatMap(x => x.l))}</td></tr>`;
  }).join('');
  return `<div class="barre"><h2>${E(f.titre)}</h2></div><div class="grille"><table style="min-width:${larg.reduce((a, b) => a + b)}px"><colgroup>${larg.map(x => `<col style="width:${x}px">`).join('')}</colgroup><thead>${tete}</thead><tbody>${corps}</tbody></table></div>`;
}
/* ---- Fiche : une personne, un indicateur, un site, puis Envoyer ---- */
/* g : une feuille d'indicateurs ou une liste. Un brouillon est gardé par rubrique. */
const estInd = g => FEUILLES.some(f => f.id === g);
const RUB = { Programme: 'Indicateur programme', Module: 'Indicateur module', Sortie: 'Indicateur sortie', 'Activité': 'Indicateur activité' };
const nomRub = g => RUB[g] || g;
let FOS = {};
const neufFO = (g = FEUILLES[0].id) => ({ g, nom: FO?.nom ?? U.moi, c: '', n: -1, s: -1, change: false, x: estInd(g) ? { qui: '', v: {}, c: '', l: [], le: '' } : { ...Object.fromEntries(LISTES[g].cols.map(c => [c[0], PLUSIEURS.includes(c[0]) ? [] : ''])), l: [], par: '', ...(g === NB ? { oui: '', gr: [{}] } : {}) } });
const enCours = () => MO?.change || [FO, ...Object.values(FOS)].some(f => f?.change);
const auteur = x => x.par || x.resp;
const siens = g => !FO.nom.trim() ? [] : estInd(g) ? FEUILLES.find(f => f.id === g).lignes.filter(l => l.code).map(l => l.id).flatMap(c => contribs(c).map((x, n) => [c, n, x])).filter(([, , x]) => memeNom(x.qui, FO.nom)) : per().t[g].map((x, n) => [g, n, x]).filter(([, , x]) => memeNom(auteur(x), FO.nom));
/* Range une ligne à la suite des autres de sa sortie */
function placer(t, x) { const g = SORTIES.indexOf(x.sortie), n = g < 0 ? t.length : t.reduce((a, y, k) => y.sortie && SORTIES.indexOf(y.sortie) <= g ? k + 1 : a, 0); t.splice(n, 0, x); return n; }
/* En ligne, un contributeur ne reçoit que ses propres envois */
const memeNom = (a, b) => window.EL?.role === 'contributeur' || String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
function vueRemplir() {
  FO ||= neufFO();
  const ind = estInd(FO.g), pret = ind ? FO.c : FO.g !== NB || FO.x.oui;
  const liens = `<fieldset><legend>Liens utiles</legend><div id="flis">${[...FO.x.l, {}].map(champLien).join('')}</div><button type="button" class="lien" data-pluslien="flis">Ajouter un autre lien</button></fieldset>`;
  return `<div class="page"><section class="carte tete"><label class="bl">Votre nom<input id="fqui" list="personnes" autocomplete="off" value="${E(FO.nom)}"></label>
<fieldset><legend>Rubrique</legend><div class="rubriques" id="rubriques">${vueRubriques()}</div></fieldset></section>
<section class="carte"><h2>${E(nomRub(FO.g))}</h2>${per().fin ? `<p class="termine">Le rapport de cette période est terminé depuis ${jour(per().fin)}. Les envois ne sont plus modifiables.</p>` : (ind ? champsIndicateur(liens) : FO.g === NB ? champsNB(liens) : champsListe(liens)) + (pret ? `<div class="pied"><button class="btn" id="envoyer">${FO.n < 0 ? 'Envoyer' : 'Enregistrer la correction'}</button><button class="btn clair" id="abandon">${FO.n < 0 ? 'Effacer' : 'Annuler'}</button></div>` : '')}</section><section class="carte" id="envois">${vueEnvois()}</section></div>`;
}
const vueRubriques = () => [...FEUILLES.map(f => f.id), ...Object.keys(LISTES)].map(g => { const n = siens(g).length; return `<button type="button" data-rub="${E(g)}" class="${g === FO.g ? 'on' : ''}" aria-pressed="${g === FO.g}">${E(nomRub(g))}${n ? ` (${n})` : ''}</button>`; }).join('');
function champsIndicateur(liens) {
  const x = FO.x, groupes = [];
  { let g = null; for (const l of FEUILLES.find(f => f.id === FO.g).lignes) { if (l.g || !g) groupes.push(g = [l.g || '', []]); if (l.code) g[1].push(l); } }
  return `<label class="bl">Indicateur<select id="find"${FO.n < 0 ? '' : ' disabled'}><option value="">Choisir un indicateur</option>${groupes.filter(g => g[1].length).map(g => { const o = g[1].map(l => `<option value="${l.id}"${l.id === FO.c ? ' selected' : ''}>${E(l.code)} : ${E(l.lib)}</option>`).join(''); return g[0] ? `<optgroup label="${E(g[0])}">${o}</optgroup>` : o; }).join('')}</select></label>`
    + (!FO.c ? '' : `<p class="lib">${E(LIGNE[FO.c].lib)}</p><fieldset><legend>Site</legend><div class="sites">${NOMS.map((s, n) => `<button type="button" data-site="${n}" class="${FO.s === n ? 'on' : ''}" aria-pressed="${FO.s === n}">${s}</button>`).join('')}</div></fieldset>`
      + (FO.s < 0 ? '' : `<fieldset><legend>Chiffres, ${NOMS[FO.s]}</legend>${BLOC[FO.c].map((id, r) => { const y = x.v[id]?.[FO.s] ?? ''; return `<label class="ch${r ? '' : ' un'}"><span>${E(r ? LIGNE[id].lib : LIGNE[id].unite || 'Nombre')}</span><input inputmode="decimal" autocomplete="off" data-q="${id}" value="${E(typeof y === 'number' ? String(y).replace('.', ',') : y)}"${y !== '' && nombre(y) === null ? ' class="texte"' : ''}></label>`; }).join('')}</fieldset>`)
      + `<label class="bl">Commentaire<textarea id="fcom" rows="3">${E(x.c)}</textarea></label>${liens}`);
}
function champsListe(liens) {
  return LISTES[FO.g].cols.map(([k, t, l, o]) => k === 'liens' ? liens : k === 'ind' ? `<fieldset><legend>Indicateurs auxquels l'activité contribue</legend>${zoneInds(FO.x.ind, 'finds', FO.x.sortie)}</fieldset>` : k === 'lieux' ? `<fieldset><legend>Lieu</legend>${zoneLieux(FO.x.lieux, 'flieux')}</fieldset>` : k === 'par' || k === 'resp' && FO.g !== 'Recommandations' ? ''
    : o ? `<label class="bl">${t}<select data-w="${k}"><option value="">Choisir</option>${o.map(s => `<option${s === FO.x[k] ? ' selected' : ''}>${E(s)}</option>`).join('')}</select></label>`
    : `<label class="bl">${t}${k === 'sortie' ? `<select data-w="sortie"><option value="">Choisir une sortie</option>${SORTIES.map(s => `<option${s === FO.x.sortie ? ' selected' : ''}>${E(s)}</option>`).join('')}</select>`
      : l >= 300 ? `<textarea rows="3" data-w="${k}">${E(FO.x[k])}</textarea>` : `<input data-w="${k}" autocomplete="off"${k === 'prov' ? ' list="provinces"' : k === 'resp' ? ' list="personnes"' : ''} value="${E(FO.x[k])}">`}</label>`).join('');
}
/* Nouveaux bénéficiaires : oui ou non, puis un ou plusieurs groupes. Chaque groupe devient une ligne du tableau. */
function champsNB(liens) {
  const x = FO.x, C = Object.fromEntries(LISTES[NB].cols.map(c => [c[0], c]));
  const choix = (k, l, v, a) => `<select ${a}><option value="">Choisir</option>${l.map(s => `<option${s === v ? ' selected' : ''}>${E(s)}</option>`).join('')}</select>`;
  const oui = `<fieldset><legend>${U.p ? 'De nouveaux bénéficiaires ce trimestre ?' : 'De nouveaux bénéficiaires sur la période ?'}</legend><div class="sites deux">${['Oui', 'Non'].map(o => `<button type="button" data-oui="${o}" class="${x.oui === o ? 'on' : ''}" aria-pressed="${x.oui === o}">${o}</button>`).join('')}</div></fieldset>`;
  if (x.oui !== 'Oui') return oui;
  return oui + `<label class="bl">Sortie${choix('sortie', SORTIES, x.sortie, 'data-w="sortie"')}</label><div class="duo"><label class="bl">${C.prov[1]}${choix('prov', C.prov[3], x.prov, 'data-w="prov"')}</label><label class="bl">${C.via[1]}${choix('via', VIA, x.via, 'data-w="via"')}</label></div>
<div class="duo"><label class="bl">${C.nomvia[1]}<input data-w="nomvia" autocomplete="off" value="${E(x.nomvia)}"></label><label class="bl">${C.tact[1]}${choix('tact', TACT, x.tact, 'data-w="tact"')}</label></div>`
    + x.gr.map((y, n) => `<fieldset class="grp"><legend>Groupe ${n + 1}</legend>${x.gr.length > 1 ? `<button type="button" class="lien" data-otergr="${n}">Retirer ce groupe</button>` : ''}<div class="duo"><label class="bl">Catégorie${choix('cat', CATS, y.cat, `data-g="${n}|cat"`)}</label><label class="bl">Nom du groupe<input data-g="${n}|groupe" autocomplete="off" placeholder="Association villageoise d'épargne et de crédit" value="${E(y.groupe)}"></label></div>
<div class="nbs">${['total', ...DONT].map(k => `<label>${C[k][1]}<input inputmode="numeric" autocomplete="off" data-g="${n}|${k}" value="${E(y[k])}"></label>`).join('')}</div></fieldset>`).join('')
    + `<button type="button" class="btn clair plus" id="plusgr">Ajouter un groupe</button>${liens}`;
}
/* Vérifie la fiche et rend une ligne par groupe, ou null avec un message */
function lignesNB(x, base) {
  const vide = { ...Object.fromEntries(LISTES[NB].cols.map(c => [c[0], ''])), ...base, liens: x.l };
  if (x.oui === 'Non') return [{ ...vide, groupe: AUCUN, total: 0, liens: [] }];
  const stop = (m, s) => { dire(m); document.querySelector(s)?.focus(); return null; };
  for (const [k, t] of [['sortie', 'Sortie'], ['prov', 'Province (site)'], ['via', 'À travers'], ['tact', "Type d'activité"]]) if (!x[k]) return stop(`Choisissez « ${t} ».`, `[data-w="${k}"]`);
  const L = [];
  for (const [n, g] of x.gr.entries()) {
    const y = { ...vide, sortie: x.sortie, prov: x.prov, via: x.via, tact: x.tact, nomvia: x.nomvia, cat: g.cat || '', groupe: g.groupe || '' }, ici = k => `[data-g="${n}|${k}"]`, G = `Groupe ${n + 1} : `;
    if (!y.cat) return stop(G + 'choisissez la catégorie.', ici('cat'));
    if (!y.groupe) return stop(G + 'indiquez son nom.', ici('groupe'));
    for (const k of ['total', ...DONT]) if ((g[k] ?? '') !== '') { const v = nombre(g[k]); if (v === null || v < 0 || !Number.isInteger(v)) return stop(G + 'mettez un nombre entier.', ici(k)); y[k] = v; }
    if (y.total === '' && y.h !== '' && y.f !== '') y.total = y.h + y.f;
    if (!y.total) return stop(G + 'indiquez le nombre.', ici('total'));
    for (const k of DONT) if (y[k] > y.total) return stop(G + `« ${LISTES[NB].cols.find(c => c[0] === k)[1]} » dépasse le nombre total.`, ici(k));
    if (y.h !== '' && y.f !== '' && y.h + y.f !== y.total) return stop(G + `hommes et femmes font ${F(y.h + y.f)}, pas ${F(y.total)}.`, ici('h'));
    if ((y.h || 0) + (y.f || 0) > y.total) return stop(G + 'hommes et femmes dépassent le nombre total.', ici('h'));
    L.push(y);
  }
  return L;
}
/* Seulement ce que la personne a envoyé, jamais les lignes des autres */
function vueEnvois() {
  const ind = estInd(FO.g), l = siens(FO.g);
  return `<h2>Mes envois : ${E(nomRub(FO.g))}</h2>${l.length ? l.map(([c, n, x]) => `<article>${ind ? `<b>${E(LIGNE[c].code)}</b> ${E(LIGNE[c].lib)}<ul>${SITES.flatMap((_, s) => BLOC[c].filter(id => (x.v[id]?.[s] ?? '') !== '').map(id => `<li>${NOMS[s]}${id === c ? '' : ', ' + E(LIGNE[id].lib)} : <b>${E(val(x.v[id][s]))}</b></li>`)).join('')}</ul>${x.c ? `<p class="com">${E(x.c)}</p>` : ''}`
    : LISTES[c].cols.filter(([k]) => k !== 'liens' && k !== 'par' && (k !== 'resp' || FO.g === 'Recommandations') && texteCol(k, x) !== '').map(([k, t]) => k === 'sortie' ? `<b>${E(x[k].split(' :')[0])}</b>` : `<p class="com"><span>${t} : </span>${E(texteCol(k, x))}</p>`).join('')}<div class="liens">${listeLiens(ind ? x.l : x.liens)}</div><small${window.EL?.refuse(x) ? ' class="mal"' : ''}>${window.EL?.refuse(x) ? 'Non enregistré' : x.le ? 'Envoyé ' + jour(x.le) : ''}${x.co ? ', corrigé ' + jour(x.co) : ''}</small>${per().fin ? '' : ` <button class="lien" data-mod="${E(c)}|${n}">Modifier</button> <button class="lien" data-oter="${E(c)}|${n}">Retirer</button>`}</article>`).join('') : '<p class="rien">Aucun envoi pour cette période.</p>'}`;
}
function releverFO() {
  if (!FO || !$('fqui')) return;
  FO.nom = $('fqui').value.trim(); if ($('fcom')) FO.x.c = $('fcom').value.trim(); if ($('flis')) FO.x.l = lireLiens($('flis')); if ($('finds')) FO.x.ind = lireInds($('finds')); if ($('flieux')) FO.x.lieux = lireLieux($('flieux'));
  document.querySelectorAll('[data-w]').forEach(e => FO.x[e.dataset.w] = e.value.trim());
  document.querySelectorAll('[data-g]').forEach(e => { const [n, k] = e.dataset.g.split('|'); FO.x.gr[n][k] = e.value.trim(); });
}
function rubrique(g) { releverFO(); const nom = FO.nom; FOS[FO.g] = FO; FO = FOS[g] || neufFO(g); FO.nom = nom; delete FOS[g]; }
/* Changer de site déplace les chiffres déjà tapés, sauf si l'envoi couvre plusieurs sites */
function choisirSite(s) {
  releverFO(); const v = FO.x.v, a = FO.s, pris = new Set(Object.values(v).flatMap(t => t.map((y, n) => y === '' ? -1 : n)).filter(n => n >= 0));
  if (a >= 0 && pris.size === 1 && pris.has(a)) for (const id in v) { v[id][s] = v[id][a]; if (s !== a) v[id][a] = ''; }
  FO.s = s; refaire(); document.querySelector('[data-q]')?.focus();
}
/* Termine ou rouvre le rapport de la période affichée */
function terminer() {
  if (retenu()) return; const p = U.p, avant = per(p).fin || '';
  const poser = v => { if (v) per(p).fin = v; else delete per(p).fin; refaire(); garder(); };
  /* Une correction restée ouverte dans « Remplir » n'a plus lieu d'être */
  if (!avant) { for (const g in FOS) if (FOS[g].n >= 0) delete FOS[g]; if (FO?.n >= 0) FO = neufFO(FO.g); }
  poser(avant ? '' : aujourdhui()); dire(avant ? 'Rapport rouvert : les envois sont de nouveau modifiables.' : 'Rapport terminé : les envois de cette période sont bloqués.', () => poser(avant));
}
function envoyer() {
  if (per().fin) return refaire();
  releverFO(); const x = FO.x, g = FO.g, m = new Date(), corr = FO.n >= 0;
  if (!FO.nom) { dire('Indiquez votre nom.'); return $('fqui').focus(); }
  const le = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
  if (estInd(g)) {
    if (!Object.keys(x.v).length && !x.c && !x.l.length) return dire('Ajoutez au moins un chiffre, un commentaire ou un lien.');
    x.qui = FO.nom; x.le = le; const l = per().k[FO.c] ||= []; if (corr) l[FO.n] = x; else l.push(x);
  } else if (g === NB) {
    const L = lignesNB(x, { le, par: FO.nom, resp: FO.nom }); if (!L) return;
    const t = per().t[NB]; if (corr) { const [a] = t.splice(FO.n, 1); if (a.sortie === L[0].sortie) { t.splice(FO.n, 0, ...L); L.length = 0; } } L.forEach(y => placer(t, y));
  } else {
    const L = LISTES[g].cols, y = { ...x, le, par: FO.nom }; delete y.l;
    if ('sortie' in x && !x.sortie) { dire('Choisissez la sortie.'); return document.querySelector('[data-w="sortie"]').focus(); }
    if (!L.some(([k, , w]) => w >= 300 && x[k])) return dire(`Remplissez « ${L.find(c => c[2] >= 300)[1]} ».`);
    for (const [k, t, , o] of L) if (o && !x[k]) { dire(`Choisissez « ${t} ».`); return document.querySelector(`[data-w="${k}"]`).focus(); }
    if (L.some(c => c[0] === 'liens')) y.liens = x.l; if (g !== 'Recommandations' && !corr) y.resp = FO.nom;
    const t = per().t[g]; if (corr) { const [a] = t.splice(FO.n, 1); if (a.sortie === y.sortie) t.splice(FO.n, 0, y); else placer(t, y); } else placer(t, y);
  }
  U.moi = FO.nom; const c = FO.c, so = x.sortie; FO = neufFO(g);
  /* On reste sur le même indicateur ou la même sortie pour enchaîner */
  if (!corr) { FO.c = c; if (so) FO.x.sortie = so; }
  refaire(); $('vue').scrollTop = 0; garder();
  (window.EL ? EL.confirmer : dire)(corr ? 'Correction enregistrée.' : estInd(g) ? 'Envoyé, merci. Vous pouvez continuer avec un autre site.' : 'Envoyé, merci.');
}
/* Bas de tableau : activités par type ; bénéficiaires par type d'activité, par catégorie, puis total */
function pied(nom) {
  const c = LISTES[nom].cols, d = per().t[nom].filter(x => (!U.so || x.sortie === U.so) && x.groupe !== AUCUN); if (!d.length) return '';
  const par = (k, l) => [...l, ''].map(t => [t, d.filter(x => (x[k] || '') === t)]).filter(([, l]) => l.length);
  if (nom === 'Activités clés') return `<tr class="tot"><td class="t col2" colspan="${c.length + 1}">Activités par type : ${par('tact', TACT).map(([t, l]) => `${t || 'type à préciser'} ${l.length}`).join(', ')}</td></tr>`;
  const i = c.findIndex(x => x[0] === 'total');
  const ligne = (t, l) => `<tr class="tot"><td class="t col2" colspan="${i}">${t}, ${l.length} groupe${l.length > 1 ? 's' : ''}</td>${c.slice(i).map(([k, , , o]) => `<td class="calc">${o === 'n' ? val(somme(l.map(x => x[k])) ?? '') : ''}</td>`).join('')}<td></td></tr>`;
  const bloc = (t, k, l) => `<tr class="groupe"><td colspan="${c.length + 1}"><span>${t}</span></td></tr>` + par(k, l).map(([t, l]) => ligne(t || 'À préciser', l)).join('');
  return bloc("Par type d'activité", 'tact', TACT) + bloc('Par catégorie', 'cat', CATS) + ligne('Total', d);
}
function vueListe(nom) {
  const L = LISTES[nom], d = per().t[nom], so = L.cols[0][0] === 'sortie', larg = L.cols.reduce((a, c) => a + c[2], 80);
  const lignes = d.map((x, n) => [x, n]).filter(([x]) => !so || !U.so || x.sortie === U.so);
  return `<div class="barre"><h2>${E(L.titre)}</h2>${so ? `<select id="filtre" aria-label="Filtrer par sortie"><option value="">Toutes les sorties</option>${SORTIES.map(s => `<option${s === U.so ? ' selected' : ''}>${E(s)}</option>`).join('')}</select>` : ''}<button class="btn" id="ajout">Ajouter une ligne</button></div>
<div class="grille"><table style="min-width:${larg}px"><colgroup>${L.cols.map(c => `<col style="width:${c[2]}px">`).join('')}<col style="width:80px"></colgroup><thead><tr>${L.cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>${lignes.map(([x, n]) => `<tr>${L.cols.map(([k, t, , o]) => k === 'liens' ? cellLiens(x.liens, 'a|' + n)
    : k === 'ind' ? `<td class="cind">${x.ind.filter(i => LIGNE[i]).map(i => `<button class="nomind" data-fiche="${i}" title="${E(LIGNE[i].lib)}">${E(LIGNE[i].code)}</button>`).join('')}<button class="lien" data-inds="${n}">${x.ind.length ? 'Modifier' : 'Rattacher'}</button></td>`
    : k === 'lieux' ? `<td class="clieu">${lieuxTexte(x.lieux).map(y => `<p>${E(y)}</p>`).join('')}${x.lieuDit ? `<small>${E(x.lieuDit)}</small>` : ''}<button class="lien" data-lieux="${n}">${x.lieux.length ? 'Modifier' : 'Ajouter un lieu'}</button></td>`
    : k === 'sortie' ? `<td><select data-l="${n}|sortie" aria-label="Sortie"><option></option>${SORTIES.map(s => `<option${s === x.sortie ? ' selected' : ''}>${E(s)}</option>`).join('')}</select></td>`
      : o === 'n' ? `<td class="n"><input inputmode="numeric" autocomplete="off" data-l="${n}|${k}" aria-label="${t}" value="${E(x[k])}"></td>`
      : o ? `<td><select data-l="${n}|${k}" aria-label="${t}"><option></option>${o.map(s => `<option${s === x[k] ? ' selected' : ''}>${E(s)}</option>`).join('')}</select></td>`
      : k === 'prov' ? `<td><input list="provinces" data-l="${n}|prov" aria-label="${t}" value="${E(x.prov)}"></td>`
        : `<td>${zone(`l="${n}|${k}"`, x[k], t)}</td>`).join('')}<td class="t"><button class="lien" data-retirer="${n}">Retirer</button></td></tr>`).join('')}</tbody>${L.cols.some(c => c[0] === 'tact') ? `<tfoot id="pied">${pied(nom)}</tfoot>` : ''}</table>${lignes.length ? '' : '<p class="vide">Aucune ligne pour cette période.</p>'}</div>`;
}
function rendre() {
  $('periode').innerHTML = PERIODES.map((p, n) => `<option value="${n}"${n === U.p ? ' selected' : ''}>${p}</option>`).join('');
  $('onglets').innerHTML = [...FEUILLES.map(f => f.id), ...Object.keys(LISTES)].map(f => `<button data-f="${E(f)}" class="${f === U.f ? 'on' : ''}"${f === U.f ? ' aria-current="page"' : ''}>${E(f)}</button>`).join('');
  $('bi').innerHTML = web(S.bi) ? `<a href="${E(S.bi)}" target="_blank" rel="noopener noreferrer">Dashboard Power BI</a><button data-bi="1">Modifier</button>` : '<button data-bi="1">Dashboard Power BI</button>';
  $('fin').innerHTML = per().fin ? `<span>Terminé ${jour(per().fin)}</span><button id="terminer">Rouvrir le rapport</button>` : '<button id="terminer">Rapport terminé</button>';
  const fiche = U.mode === 'remplir'; document.body.classList.toggle('fiche-seule', fiche);
  $('mode').innerHTML = [['remplir', 'Remplir'], ['tableau', 'Consolidation']].map(([m, t]) => `<button data-mode="${m}" class="${U.mode === m ? 'on' : ''}" aria-pressed="${U.mode === m}">${t}</button>`).join('');
  const gens = new Set(Object.values(S.per).flatMap(p => [...Object.values(p.k).flat().map(x => x.qui), ...Object.values(p.t).flat().map(auteur)]));
  for (const id in LIGNE) { const x = champ(id, 'resp'); if (x && !/^\[/.test(x)) gens.add(x); }
  $('personnes').innerHTML = [...gens].filter(Boolean).sort((a, b) => a.localeCompare(b)).map(x => `<option>${E(x)}</option>`).join('');
  if (fiche) { $('vue').innerHTML = vueRemplir(); return; }
  const f = FEUILLES.find(x => x.id === U.f);
  $('vue').innerHTML = U.fi ? vueFiche(U.fi) : f ? vueIndicateurs(f) : vueListe(U.f);
}
/* Redessine sans perdre la position dans le tableau */
function refaire() { const g = document.querySelector('.grille'), a = g?.scrollTop, b = g?.scrollLeft; rendre(); const n = document.querySelector('.grille'); if (n) { n.scrollTop = a || 0; n.scrollLeft = b || 0; } }

/* ---- Saisie ---- */
function calculer(id) { const b = $('x-' + id); if (b) b.innerHTML = jauge(id); }

document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.closest('.fi')) {
    if (!MO) return; MO.change = true; if (!d.m) return;
    const [i, n] = d.m.split('|'), x = t.value.trim(), k = nombre(x), v = MO.x.v[i] || ['', '', '', '']; v[n] = x === '' ? '' : k === null ? x : k;
    if (v.every(y => y === '')) delete MO.x.v[i]; else MO.x.v[i] = v;
    t.className = x !== '' && k === null ? 'texte' : ''; $('m-' + i).textContent = part(i) ? '' : val(somme(v) ?? ''); return;
  }
  if (d.q) {
    const x = t.value.trim(), k = nombre(x), v = FO.x.v[d.q] || ['', '', '', '']; v[FO.s] = x === '' ? '' : k === null ? x : k; FO.change = true;
    if (v.every(y => y === '')) delete FO.x.v[d.q]; else FO.x.v[d.q] = v; t.className = x !== '' && k === null ? 'texte' : ''; return;
  }
  else if (t.id === 'fqui') { FO.nom = t.value; $('envois').innerHTML = vueEnvois(); $('rubriques').innerHTML = vueRubriques(); return; }
  else if (t.closest('.page')) { if (t.id !== 'find') FO.change = true; return; }
  else if (d.ref) { const [i, k] = d.ref.split('|'), x = t.value.trim(), n = nombre(x); (S.ref[i] ||= {})[k] = k !== 'resp' && n !== null ? n : x; if (k !== 'resp') calculer(i); }
  else if (d.c) { if (t.value.trim()) per().c[d.c] = t.value; else delete per().c[d.c]; }
  else if (d.st) { if (t.value) per().st[d.st] = t.value; else delete per().st[d.st]; t.parentElement.className = 's' + (STATUTS.indexOf(t.value) + 1); }
  else if (d.l) { const [n, k] = d.l.split('|'); per().t[U.f][n][k] = t.value; if ($('pied')) $('pied').innerHTML = pied(U.f); }
  else return;
  garder();
});
document.addEventListener('change', e => {
  const s = e.target.dataset;
  if (s.cprov) { const t = e.target.closest('.lx').querySelectorAll('select')[2]; t.innerHTML = optTerr(e.target.value); t.disabled = !e.target.value; return; }
  if (s.plusind) { const z = $(s.plusind), i = e.target.value; if (i && !lireInds(z).includes(i)) z.insertAdjacentHTML('beforeend', ligneInd(i)); e.target.value = ''; return; }
  if (s.w === 'sortie' && $('finds')) document.querySelector('[data-plusind="finds"]').innerHTML = optInd(e.target.value);
  if (e.target.id === 'periode') { if (retenu()) { e.target.value = U.p; return; } OUV = -1; releverFO(); for (const g in FOS) if (FOS[g].n >= 0) delete FOS[g]; if (FO?.n >= 0) FO = neufFO(FO.g); U.p = +e.target.value; rendre(); garder(); }
  else if (e.target.id === 'find') { releverFO(); FO.c = e.target.value; FO.x.v = {}; refaire(); }
  else if (e.target.id === 'filtre') { U.so = e.target.value; rendre(); garder(); }
  else if (e.target.id === 'fichier') restaurer(e.target);
});
/* Ferme la fiche et retrouve la même place dans le tableau */
function retour() {
  if (retenu()) return;
  U.fi = ''; rendre(); const g = document.querySelector('.grille'), [a, b, i] = retour.pos || [0, 0, '']; g.scrollTop = a; g.scrollLeft = b;
  document.querySelector(`[data-fiche="${i}"]`)?.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && U.fi && !$('boite').open) retour(); });
/* Entrée passe au chiffre suivant de la fiche */
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.dataset?.m) { const [, n] = e.target.dataset.m.split('|'), l = [...document.querySelectorAll(`[data-m$="|${n}"]`)]; l[l.indexOf(e.target) + 1]?.focus(); return; }
  if (!e.target.dataset?.q) return;
  const l = [...document.querySelectorAll('[data-q]')]; l[l.indexOf(e.target) + 1]?.focus();
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.corriger) corriger(+d.corriger);
  else if (b.id === 'mok') enregistrerFiche();
  else if (b.id === 'mnon') { MO = null; redessiner(); }
  else if (d.mode) { if (retenu()) return; releverFO(); U.mode = d.mode; U.fi = ''; rendre(); garder(); }
  else if (d.fiche) { OUV = -1; const g = document.querySelector('.grille'); retour.pos = [g.scrollTop, g.scrollLeft, d.fiche]; U.fi = d.fiche; rendre(); $('retour').focus(); }
  else if (b.id === 'retour') retour();
  else if (d.oui) { releverFO(); FO.x.oui = d.oui; FO.change = true; refaire(); }
  else if (b.id === 'plusgr') { releverFO(); FO.x.gr.push({}); FO.change = true; refaire(); document.querySelector(`[data-g="${FO.x.gr.length - 1}|cat"]`).focus(); }
  else if (d.otergr) { releverFO(); FO.x.gr.splice(+d.otergr, 1); FO.change = true; refaire(); }
  else if (d.site) choisirSite(+d.site);
  else if (b.id === 'envoyer') envoyer();
  else if (d.rub) { rubrique(d.rub); refaire(); }
  else if (b.id === 'abandon') { releverFO(); FO = neufFO(FO.g); refaire(); }
  else if ((d.mod || d.oter) && per().fin) refaire();
  else if (b.id === 'terminer') terminer();
  else if (d.mod) {
    releverFO(); if (FO.change) return dire("Envoyez ou effacez d'abord la fiche en cours.");
    const [c, n] = d.mod.split('|'), g = FO.g, x = JSON.parse(JSON.stringify(estInd(g) ? contribs(c)[n] : per().t[g][n])); if (!estInd(g)) x.l = x.liens || [];
    if (g === NB) { x.oui = x.groupe === AUCUN ? 'Non' : 'Oui'; x.gr = [x.oui === 'Oui' ? Object.fromEntries(['cat', 'groupe', 'total', ...DONT].map(k => [k, x[k]])) : {}]; }
    FO = { ...neufFO(g), c: estInd(g) ? c : '', n: +n, s: estInd(g) ? NOMS.findIndex((_, k) => Object.values(x.v).some(t => t[k] !== '')) : -1, x }; refaire(); $('vue').scrollTop = 0;
  }
  else if (d.oter && !estInd(FO.g)) {
    releverFO(); if (FO.n >= 0) return dire("Enregistrez ou annulez d'abord la correction en cours.");
    const [g, i] = d.oter.split('|'), p = U.p, n = +i, [x] = per().t[g].splice(n, 1); refaire(); garder();
    dire('Envoi retiré.', () => { per(p).t[g].splice(n, 0, x); releverFO(); refaire(); garder(); });
  }
  else if (d.pluslien) { const z = $(d.pluslien); z.insertAdjacentHTML('beforeend', champLien()); z.lastElementChild.querySelector('input').focus(); }
  else if (d.oter) {
    releverFO(); if ([FO, ...Object.values(FOS)].some(f => f?.n >= 0 && estInd(f.g))) return dire("Enregistrez ou annulez d'abord la correction en cours.");
    const [c, i] = d.oter.split('|'), n = +i, p = U.p, l = per().k[c], [x] = l.splice(n, 1); if (!l.length) delete per().k[c]; refaire(); garder();
    dire('Envoi retiré.', () => { (per(p).k[c] ||= []).splice(n, 0, x); refaire(); garder(); });
  }
  else if (d.f) { if (retenu()) return; U.fi = ''; U.f = d.f; rendre(); garder(); }
  else if (d.liens) boiteLiens(d.liens);
  else if (d.inds) { const x = per().t[U.f][+d.inds]; boite('Indicateurs auxquels l\'activité contribue', `<p class="com">${E(x.act)}</p>${zoneInds(x.ind, 'binds', x.sortie)}`, z => { x.ind = lireInds(z); refaire(); garder(); }); }
  else if (d.lieux) { const x = per().t[U.f][+d.lieux]; boite('Lieu', `${x.lieuDit ? `<p class="com">Écrit au départ : ${E(x.lieuDit)}</p>` : ''}${zoneLieux(x.lieux, 'blieux')}`, z => { x.lieux = lireLieux(z); refaire(); garder(); }); }
  else if (d.pluslieu) { const z = $(d.pluslieu); z.insertAdjacentHTML('beforeend', champLieu()); z.lastElementChild.querySelector('[data-cprov]').focus(); }
  else if (d.oterlieu || d.oterind) { b.closest('.lx,.ix').remove(); if (FO && !$('boite').open) FO.change = true; }
  else if (d.bi) boiteBI();
  else if (b.id === 'ajout') {
    const L = LISTES[U.f], t = per().t[U.f], x = Object.fromEntries(L.cols.map(c => [c[0], PLUSIEURS.includes(c[0]) ? [] : '']));
    if (U.so && 'sortie' in x) {
      x.sortie = U.so; const s = FEUILLES[2].lignes, r = s[s.findIndex(l => l.g === U.so) + 1]; x.resp = r ? champ(r.id, 'resp') : '';
    }
    const n = placer(t, x); refaire(); garder();
    const c = document.querySelector(`[data-l^="${n}|"]`); c?.scrollIntoView({ block: 'center' }); c?.focus();
  }
  else if (d.retirer) {
    const p = U.p, f = U.f, n = +d.retirer, [x] = per().t[f].splice(n, 1); refaire(); garder();
    dire('Ligne retirée.', () => { per(p).t[f].splice(n, 0, x); refaire(); garder(); });
  }
  else if (b.id === 'excel') { telecharger(classeur(), 'Rapport_analyse_BGF_III_' + PERIODES[U.p].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ /g, '_') + '.xlsx'); dire('Classeur Excel créé.'); }
  else if (b.id === 'sauver') {
    const m = new Date(); S.sauve = m.toLocaleDateString('fr-FR'); ecrire();
    telecharger(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), `Sauvegarde_rapport_BGF_III_${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}.json`);
    dire('Sauvegarde créée. Gardez ce fichier en lieu sûr.');
  }
  else if (b.id === 'ouvrir') { if (!retenu()) $('fichier').click(); }
  else if ('fermer' in d) $('boite').close();
});
async function restaurer(champFichier) {
  const f = champFichier.files[0]; champFichier.value = ''; if (!f) return;
  let d; try { d = convertir(JSON.parse(await f.text())); } catch { }
  if (!valable(d)) return dire("Ce fichier n'est pas une sauvegarde de cette application.");
  const ancien = S; S = completer(d); FO = MO = null; FOS = {}; U.fi = ''; rendre(); ecrire();
  dire('Sauvegarde ouverte : elle remplace ce qui était affiché.', () => { S = ancien; MO = null; U.fi = ''; rendre(); ecrire(); });
}

/* ---- Boîtes ---- */
function boite(titre, corps, valider) {
  const b = $('boite'); b.innerHTML = `<h2>${E(titre)}</h2><form method="dialog">${corps}<div class="pied"><button class="btn">Valider</button><button type="button" class="btn clair" data-fermer>Annuler</button></div></form>`;
  b.querySelector('form').onsubmit = e => { if (valider(b) === false) e.preventDefault(); }; b.showModal();
}
const adresse = u => { u = u.trim(); return u && !web(u) && /^[\w-]+(\.[\w-]+)+\//.test(u) ? 'https://' + u : u; };
function boiteLiens(k) {
  const x = per().t[U.f][k.split('|')[1]];
  boite('Liens utiles', `<div id="lib">${[...x.liens, {}].map(champLien).join('')}</div><button type="button" class="lien" data-pluslien="lib">Ajouter un autre lien</button>`, b => { x.liens = lireLiens(b); refaire(); garder(); });
}
function boiteBI() {
  boite('Dashboard Power BI', `<label>Adresse du rapport<input name="bi" value="${E(S.bi)}" placeholder="https://app.powerbi.com/"></label>`, b => {
    const u = adresse(b.querySelector('input').value); if (u && !web(u)) { dire("L'adresse doit commencer par https://"); return false; }
    S.bi = u; refaire(); garder();
  });
}

addEventListener('beforeunload', e => { if (enCours() || window.EL?.enAttente()) e.preventDefault(); });
addEventListener('pagehide', () => { if (ecrire.t) ecrire(); });
/* Appli ouverte dans deux fenêtres : la plus récente saisie est reprise partout */
addEventListener('storage', e => { if (!window.EL && e.key === CLE && !enCours()) { const u = U; lire(); U = u; refaire(); } });
if (window.EL) EL.brancher(); else { lire(); rendre(); ecrire(); }
