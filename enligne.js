/* Liaison avec la base en ligne : connexion, lecture et enregistrement.
   L'appli modifie S ; ici, on compare S à ce que la base contient et on envoie seulement les différences. */
window.EL = (() => {
  const CS = 'rapport-bgf3-session';
  let J = null, moi = null, cliche = new Map(), refus = new Map(), occupe = false, encore = false, panne = 0, promis = '';
  const pageId = i => document.getElementById(i);

  /* ---- Connexion ---- */
  const garderJeton = j => { J = j && { a: j.access_token, r: j.refresh_token, fin: Date.now() + j.expires_in * 1000, id: j.user.id, email: j.user.email }; if (J) sessionStorage.setItem(CS, JSON.stringify(J)); else sessionStorage.removeItem(CS); };
  const auth = (chemin, corps, plus = {}) => fetch(`${BASE.url}/auth/v1/${chemin}`, { method: 'POST', body: JSON.stringify(corps), ...plus, headers: { apikey: BASE.cle, 'Content-Type': 'application/json', ...plus.headers } });
  let renouvelle = null;
  async function jeton() {
    if (J && J.fin - Date.now() > 60000) return J.a;
    renouvelle ||= (async () => {
      const r = J && await auth('token?grant_type=refresh_token', { refresh_token: J.r });
      if (r?.ok) garderJeton(await r.json());
      else if (!r || r.status < 500) { const avant = J?.id || moi?.id; garderJeton(null); await demander('Votre session a expiré. Reconnectez-vous pour continuer.'); if (avant && J.id !== avant) location.reload(); }
      else throw new TypeError('serveur');
    })().finally(() => renouvelle = null);
    await renouvelle; return J.a;
  }
  /* Affiche l'écran de connexion et attend une connexion réussie */
  function demander(texte = '') {
    const z = pageId('connexion'); document.body.classList.add('ferme'); z.hidden = false;
    z.innerHTML = '<h1>Projet BGF III</h1><p>Rapport d\'analyse</p><div class="mal" role="alert"></div><form><label>Adresse e-mail<input name="email" type="email" autocomplete="username" required></label><label>Mot de passe<input name="mdp" type="password" autocomplete="current-password" required></label><button class="btn">Se connecter</button></form>';
    const mal = z.querySelector('.mal'), f = z.querySelector('form'), b = f.querySelector('button'); mal.textContent = texte; f.email.focus();
    return new Promise(ok => f.onsubmit = async e => {
      e.preventDefault(); b.disabled = true; mal.textContent = '';
      try {
        const r = await auth('token?grant_type=password', { email: f.email.value.trim(), password: f.mdp.value });
        if (r.ok) { garderJeton(await r.json()); z.hidden = true; z.innerHTML = ''; if (moi) document.body.classList.remove('ferme'); return ok(); }
        mal.textContent = r.status === 429 ? 'Trop d\'essais. Attendez quelques minutes.' : r.status < 500 ? 'Adresse ou mot de passe incorrect.' : 'Le service ne répond pas. Réessayez dans un instant.';
      } catch { mal.textContent = 'Pas de connexion internet.'; }
      b.disabled = false; f.mdp.value = '';
    });
  }
  async function sortir() { try { await auth('logout', {}, { headers: { Authorization: 'Bearer ' + J.a } }); } catch { } garderJeton(null); localStorage.removeItem(CLE + '-ecran'); cliche = etat(); location.reload(); }

  /* ---- Échanges ---- */
  async function api(chemin, methode = 'GET', corps, prefere = 'return=representation') {
    const a = await jeton(), b = corps && JSON.stringify(corps);
    const r = await fetch(`${BASE.url}/rest/v1/${chemin}`, { method: methode, body: b, keepalive: methode !== 'GET' && (b || '').length < 20000, headers: { apikey: BASE.cle, Authorization: 'Bearer ' + a, 'Content-Type': 'application/json', Prefer: prefere } });
    if (r.ok) return r.status === 204 ? [] : r.json();
    if (r.status === 401) { J.fin = 0; throw new TypeError('session'); }
    if (r.status >= 500 || r.status === 429) throw new TypeError('serveur');
    const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || 'refus'), { code: e.code || r.status });
  }
  async function toutes(table, ordre) { const l = []; for (let n = 0; ; n += 1000) { const x = await api(`${table}?select=*&order=${ordre}&limit=1000&offset=${n}`); l.push(...x); if (x.length < 1000) return l; } }

  /* ---- Référentiel, lu avant de charger l'appli ---- */
  const TITRES = { 'Programme': 'Indicateurs de programme (impact)', 'Module': 'Indicateurs de module', 'Sortie': 'Indicateurs de sortie', 'Indicateur standard': 'Indicateurs standards', 'Activité': "Indicateurs d'activité" };
  async function ouvrir() {
    try { J = JSON.parse(sessionStorage.getItem(CS)); } catch { }
    if (!J) await demander();
    for (;;) {
      [moi] = await api(`profils?select=*&id=eq.${(await jeton(), J.id)}`);
      if (moi?.actif) break;
      moi = null; garderJeton(null); await demander("Votre compte n'est pas encore activé.");
    }
    const [so, ind, re] = await Promise.all([toutes('sorties', 'id'), toutes('indicateurs', 'ordre'), toutes('reglages', 'id')]);
    window.LISEZMOI = re[0]?.lisez_moi || [];
    window.SORTIES = so.map(s => s.libelle); window.DEPART = { k: {}, st: {}, c: {}, t: {} };
    window.FEUILLES = Object.keys(TITRES).map(id => {
      const lignes = []; let g = null;
      for (const i of ind) if (i.feuille === id) {
        if (i.sortie !== null && i.sortie !== g) { g = i.sortie; lignes.push({ g: so.find(s => s.id === g).libelle }); }
        lignes.push({ id: i.id, code: i.id === i.principal ? i.id : '', lib: i.libelle, unite: i.unite, cib: i.cible ?? i.cible_texte, ref: i.reference ?? i.reference_texte, resp: i.contributeur_prevu });
      }
      return { id, titre: TITRES[id], ...(id === 'Activité' ? { court: 1 } : {}), lignes };
    });
  }

  /* ---- De la base vers l'appli, et retour ---- */
  const LI = {
    activites: ['Activités clés', { sortie: 'sortie', activite: 'act', indicateurs: 'ind', type: 'tact', lieux: 'lieux', date_texte: 'date', liens: 'liens' }],
    succes_defis: ['Succès et défis', { sortie: 'sortie', succes: 'succes', defi: 'defi', site: 'prov' }],
    priorites: ['Priorités', { sortie: 'sortie', priorite: 'prio', appui: 'appui', site: 'prov' }],
    recommandations: ['Recommandations', { constat: 'constat', action: 'action', site: 'prov', responsable_action: 'resp', echeance: 'ech' }],
    beneficiaires: ['Nouveaux bénéficiaires', { sortie: 'sortie', site: 'prov', a_travers: 'via', type: 'tact', nom_partenaire: 'nomvia', categorie: 'cat', groupe: 'groupe', total: 'total', hommes: 'h', femmes: 'f', jeunes: 'j', peuples_autochtones: 'pa', liens: 'liens' }]
  };
  const NOMBRES = ['total', 'hommes', 'femmes', 'jeunes', 'peuples_autochtones'], tout = () => moi.role === 'consolidation';
  const liensNets = l => (l || []).map(x => web(x.u) || !x.u ? { n: x.n || '', u: x.u || '' } : { n: [x.n, x.u].filter(Boolean).join(' : '), u: '' });
  const nb = x => x === '' || x === null || x === undefined ? null : nombre(x) ?? x;
  const signature = (table, x) => table === 'contributions' ? x.qui : table === 'recommandations' ? x.par : x.resp;
  const signer = (table, x, nom) => { if (table === 'contributions') x.qui = nom; else { x.par = nom; if (table !== 'recommandations') x.resp = nom; } };
  function versBase(table, x, ind) {
    const y = table === 'contributions' ? { indicateur: ind, valeurs: x.v, commentaire: x.c || '', liens: liensNets(x.l) }
      : Object.fromEntries(Object.entries(LI[table][1]).map(([b, a]) => [b, b === 'sortie' ? SORTIES.indexOf(x[a]) + 1 || null : b === 'liens' ? liensNets(x[a]) : NOMBRES.includes(b) ? nb(x[a]) : x[a] ?? '']));
    if (table === 'beneficiaires') y.aucun = x.groupe === AUCUN;
    if (tout()) y.contributeur = signature(table, x) || '';
    return y;
  }
  function versAppli(table, l) {
    const x = table === 'contributions' ? { v: l.valeurs, c: l.commentaire, l: l.liens } : Object.fromEntries(Object.entries(LI[table][1]).map(([b, a]) => [a, b === 'sortie' ? SORTIES[l[b] - 1] || '' : l[b] ?? '']));
    signer(table, x, l.contributeur); return marquer(x, l);
  }
  const marquer = (x, l) => Object.assign(x, { id: l.id, auteur: l.auteur, cl: l.corrige_le, le: (l.cree_le || '').slice(0, 10), co: (l.corrige_le || '').slice(0, 10) });
  const separer = v => ({ n: typeof v === 'number' ? v : null, t: typeof v === 'number' ? '' : v ?? '' });

  /* Tout ce qui doit être dans la base, une entrée par ligne */
  function etat() {
    const m = new Map(), mettre = (cle, e, c) => m.set(cle, { ...e, contenu: c, texte: JSON.stringify(c) });
    for (const [p, d] of Object.entries(S.per)) {
      for (const i in d.k) for (const x of d.k[i]) { x.id ||= crypto.randomUUID(); mettre('contributions|' + x.id, { table: 'contributions', x, p: +p, i }, versBase('contributions', x, i)); }
      for (const t in LI) for (const x of d.t[LI[t][0]]) { x.id ||= crypto.randomUUID(); mettre(t + '|' + x.id, { table: t, x, p: +p }, versBase(t, x)); }
      if (!tout()) continue;
      for (const i of new Set([...Object.keys(d.st), ...Object.keys(d.c)])) mettre(`suivi|${p}|${i}`, { table: 'suivi_indicateurs', p: +p, i }, { statut: d.st[i] || '', commentaire: d.c[i] || '' });
      if (d.fin) mettre('periode|' + p, { table: 'periodes', p: +p }, { fin: d.fin });
    }
    if (tout()) {
      for (const i in LIGNE) { const c = separer(champ(i, 'cib')), r = separer(champ(i, 'ref')); mettre('indicateur|' + i, { table: 'indicateurs', i }, { cible: c.n, cible_texte: c.t, reference: r.n, reference_texte: r.t, contributeur_prevu: champ(i, 'resp') || '' }); }
      mettre('reglages', { table: 'reglages' }, { lien_power_bi: S.bi || '' });
    }
    return m;
  }
  async function lireTout() {
    const s = { version: 2, per: {}, ref: {}, bi: '', sauve: '' }, p = n => s.per[n] ||= vide();
    const noms = ['contributions', ...Object.keys(LI)], large = moi.role !== 'contributeur';
    const [pe, re, ind, su, ...l] = await Promise.all([toutes('periodes', 'id'), toutes('reglages', 'id'), toutes('indicateurs', 'ordre'), large ? toutes('suivi_indicateurs', 'periode,indicateur') : [], ...noms.map(t => toutes(t, t === 'contributions' || t === 'recommandations' ? 'rang' : 'sortie.asc.nullslast,rang'))]);
    p(U.p); for (const x of pe) if (x.termine_le) p(x.id).fin = x.termine_le.slice(0, 10);
    s.bi = re[0]?.lien_power_bi || ''; for (const i of ind) s.ref[i.id] = { cib: i.cible ?? i.cible_texte, ref: i.reference ?? i.reference_texte, resp: i.contributeur_prevu };
    for (const x of su) { if (x.statut) p(x.periode).st[x.indicateur] = x.statut; if (x.commentaire) p(x.periode).c[x.indicateur] = x.commentaire; }
    noms.forEach((t, n) => { for (const x of l[n]) if (t === 'contributions') (p(x.periode).k[x.indicateur] ||= []).push(versAppli(t, x)); else p(x.periode).t[LI[t][0]].push(versAppli(t, x)); });
    return completer(s);
  }

  /* ---- Enregistrement ---- */
  const dit = (t, mal) => { $('etat').className = mal ? 'mal' : ''; $('etat').textContent = t; };
  function differences() {
    const m = etat(), l = []; if (moi.role === 'lecture') return l;
    for (const [cle, e] of m) if (cliche.get(cle)?.texte !== e.texte) l.push([cle, e, cliche.has(cle) ? 'changer' : 'ajouter']);
    for (const [cle, e] of cliche) if (!m.has(cle)) l.push([cle, e, 'retirer']);
    return l;
  }
  /* Vrai si la ligne a été enregistrée, faux si la base a gardé une autre version */
  async function pousser([cle, e, geste]) {
    const { table: t, x, contenu: c } = e, retient = () => cliche.set(cle, { ...e, contenu: c });
    if (t === 'suivi_indicateurs') {
      if (geste === 'retirer') { await api(`${t}?periode=eq.${e.p}&indicateur=eq.${encodeURIComponent(e.i)}`, 'DELETE'); cliche.delete(cle); }
      else { await api(`${t}?on_conflict=periode,indicateur`, 'POST', { periode: e.p, indicateur: e.i, ...c }, 'return=representation,resolution=merge-duplicates'); retient(); }
      return true;
    }
    if (t === 'periodes') { const fin = geste !== 'retirer', r = await api(`periodes?id=eq.${e.p}`, 'PATCH', { termine_le: fin ? new Date().toISOString() : null }); if (fin) retient(); else cliche.delete(cle); return r.length > 0; }
    if (t === 'indicateurs' || t === 'reglages') { const r = await api(`${t}?id=eq.${t === 'reglages' ? 'true' : encodeURIComponent(e.i)}`, 'PATCH', c); retient(); return r.length > 0; }
    if (geste === 'retirer') { const r = await api(`${t}?id=eq.${x.id}`, 'DELETE'); cliche.delete(cle); return r.length > 0; }
    const r = geste === 'ajouter' ? await api(t, 'POST', { id: x.id, periode: e.p, ...(tout() && x.auteur ? { auteur: x.auteur } : {}), ...c })
      : await api(`${t}?id=eq.${x.id}&corrige_le=${x.cl ? 'eq.' + encodeURIComponent(x.cl) : 'is.null'}`, 'PATCH', c);
    if (!r.length) return false;
    marquer(x, r[0]);
    /* Le serveur a pu compléter le nom : on le reprend si rien n'a bougé entre-temps */
    if (JSON.stringify(versBase(t, x, e.i)) === e.texte) { signer(t, x, r[0].contributeur); const n = versBase(t, x, e.i); cliche.set(cle, { ...e, contenu: n, texte: JSON.stringify(n) }); } else retient();
    return true;
  }
  const MOTIFS = { 42501: "le rapport de cette période est terminé, ou votre compte n'a pas ce droit", 23514: 'une valeur ne convient pas (par exemple hommes et femmes dépassent le nombre total)', '22P02': 'un nombre est attendu', 22003: 'un nombre est trop grand' };
  /* « Envoyé » ne s'affiche qu'une fois l'envoi reçu par la base */
  function confirmer(texte) { promis = texte; refus.clear(); dire('Envoi en cours'); clearTimeout(ecrire.t); ecrire.t = 0; enregistrer(); }
  async function enregistrer() {
    if (occupe) { encore = true; return; }
    occupe = true; clearTimeout(panne); let raison = '', recharge = false;
    try {
      do {
        encore = false; const l = differences().filter(([cle, e]) => refus.get(cle) !== e.texte); if (l.length) dit('Enregistrement en cours');
        for (const d of l) {
          try { if (!await pousser(d)) recharge = true; refus.delete(d[0]); }
          catch (e) { if (e instanceof TypeError) throw e; refus.set(d[0], d[1].texte); raison = MOTIFS[e.code] || e.message; }
        }
      } while (encore);
      if (raison) { dire('Non enregistré : ' + raison + '.'); if ($('envois')) $('envois').innerHTML = vueEnvois(); }
      if (recharge) { dire('Cette ligne a changé entre-temps ou le rapport est terminé. Voici la version enregistrée.'); S = await lireTout(); cliche = etat(); refus.clear(); FO = FO?.n >= 0 ? null : FO; MO = null; refaire(); }
      const reste = differences().length;
      dit(reste ? `Non enregistré : ${reste} ligne${reste > 1 ? 's' : ''} à corriger` : 'Enregistré à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), reste);
      if (promis && !raison && !recharge && !reste) { dire(promis); if ($('envois')) $('envois').innerHTML = vueEnvois(); }
      promis = '';
    } catch (e) {
      if (!(e instanceof TypeError)) console.error(e);
      dit('Pas de connexion : ne fermez pas la page, nouvel essai dans 10 secondes', true); if (promis) dire("Pas de connexion : l'envoi partira dès qu'elle revient. Ne fermez pas la page."); panne = setTimeout(enregistrer, 10000);
    } finally { occupe = false; }
  }
  /* Reprend ce que les autres ont envoyé, sans déranger une saisie en cours */
  async function actualiser() {
    const pris = () => occupe || ecrire.t || enCours() || FO?.n >= 0 || MO || $('boite').open || document.hidden || document.activeElement?.matches('#vue input,#vue textarea,#vue select') || differences().length;
    if (pris()) return;
    try {
      const n = await lireTout(); if (pris()) return;
      const a = JSON.stringify(S); S = n; cliche = etat(); if (JSON.stringify(S) === a) return;
      const o = [...document.querySelectorAll('.fi details')].map(d => d.open); if (U.fi && o.length) redessiner(); else refaire();
    } catch { }
  }

  /* ---- Compte ---- */
  const ROLES = { contributeur: 'Contributeur', consolidation: 'Consolidation', lecture: 'Lecture' };
  function compte() {
    boite('Mon compte', `<p><b>${E(moi.nom)}</b><br>${E(J.email)}<br>${ROLES[moi.role]}</p><label>Nouveau mot de passe<input type="password" name="a" autocomplete="new-password"></label><label>Le même, une seconde fois<input type="password" name="b" autocomplete="new-password"></label><p>${tout() ? '<button type="button" class="lien" data-comptes="1">Gérer les comptes</button> ' : ''}<button type="button" class="lien" data-sortir="1">Se déconnecter</button></p>`, z => {
      const [a, b] = z.querySelectorAll('input'); if (!a.value) return true;
      if (a.value.length < 10) { dire('Choisissez au moins 10 caractères.'); return false; }
      if (a.value !== b.value) { dire('Les deux mots de passe sont différents.'); return false; }
      const mdp = a.value; (async () => { const r = await auth('user', { password: mdp }, { method: 'PUT', headers: { Authorization: 'Bearer ' + await jeton() } }); dire(r.ok ? 'Mot de passe changé.' : "Le mot de passe n'a pas été accepté. Essayez-en un autre."); })().catch(() => dire('Pas de connexion internet.'));
    });
  }
  async function comptes() {
    let l; try { l = await toutes('profils', 'nom'); } catch { return dire('Pas de connexion internet.'); }
    $('boite').close();
    boite('Comptes', `<table class="comptes"><thead><tr><th>Adresse</th><th>Nom</th><th>Rôle</th><th>Actif</th></tr></thead><tbody>${l.map(x => { const m = x.id === moi.id ? ' disabled' : ''; return `<tr data-profil="${E(x.id)}"><td>${E(x.email)}</td><td><input aria-label="Nom" value="${E(x.nom)}"></td><td><select aria-label="Rôle"${m}>${Object.entries(ROLES).map(([k, t]) => `<option value="${k}"${k === x.role ? ' selected' : ''}>${t}</option>`).join('')}</select></td><td><input type="checkbox" aria-label="Actif"${x.actif ? ' checked' : ''}${m}></td></tr>`; }).join('')}</tbody></table>`, z => {
      const n = [...z.querySelectorAll('[data-profil]')].map(r => { const [a, b] = r.querySelectorAll('input'); return { id: r.dataset.profil, nom: a.value.trim(), role: r.querySelector('select').value, actif: b.checked }; }).filter(x => { const o = l.find(y => y.id === x.id); return o.nom !== x.nom || o.role !== x.role || o.actif !== x.actif; });
      if (n.some(x => x.actif && !x.nom)) { dire('Donnez un nom à chaque compte actif.'); return false; }
      (async () => { for (const { id, ...x } of n) await api(`profils?id=eq.${id}`, 'PATCH', id === moi.id ? { nom: x.nom } : x); const m = n.find(x => x.id === moi.id); if (m) { moi.nom = m.nom; $('compte').textContent = m.nom; } if (n.length) dire('Comptes enregistrés.'); })().catch(e => dire('Non enregistré : ' + e.message));
    });
  }
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'compte') compte(); else if (b.dataset.comptes) comptes(); else if (b.dataset.sortir) { if (enCours() || differences().length) return dire("Envoyez ou effacez d'abord ce qui est en cours."); sortir(); } });

  /* ---- Mise en route, une fois l'appli chargée ---- */
  async function brancher() {
    try { const u = JSON.parse(localStorage.getItem(CLE + '-ecran')); if (u && PERIODES[u.p] && (LISTES[u.f] || FEUILLES.some(f => f.id === u.f))) U = { ...U, ...u, fi: '' }; } catch { }
    U.moi = moi.nom; if (moi.role === 'contributeur') U.mode = 'remplir'; if (moi.role === 'lecture') U.mode = 'tableau';
    const base = rendre;
    window.rendre = () => {
      base(); const q = $('fqui'); if (q && !tout()) q.readOnly = true;
      if (moi.role === 'lecture') document.querySelectorAll('#vue input,#vue textarea,#vue select:not(#filtre)').forEach(x => x.matches('select') ? x.disabled = true : x.readOnly = true);
    };
    S = await lireTout(); cliche = etat();
    document.body.classList.add('en-ligne', 'role-' + moi.role); document.body.classList.remove('ferme');
    $('compte').hidden = false; $('compte').textContent = moi.nom || J.email;
    rendre(); dit('Données à jour'); setInterval(actualiser, 60000); addEventListener('visibilitychange', () => { if (!document.hidden) actualiser(); });
  }
  return { ouvrir, brancher, actualiser, confirmer, refuse: x => [...refus.keys()].some(k => k.endsWith('|' + x.id)), get role() { return moi?.role; }, enAttente: () => !!cliche.size && differences().length > 0, ecrire() { localStorage.setItem(CLE + '-ecran', JSON.stringify({ ...U, moi: '', fi: '' })); if (moi.role !== 'lecture') enregistrer(); } };
})();
