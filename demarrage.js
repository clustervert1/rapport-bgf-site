/* Charge l'appli : seule sur l'ordinateur, ou reliée à la base après connexion */
(async () => {
  const charger = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error(src)); document.body.append(s); });
  try {
    if (BASE.attente && !BASE.url) {
      document.body.classList.add('ferme'); const c = document.getElementById('connexion'); c.hidden = false;
      c.innerHTML = "<form><h1>Projet BGF III</h1><p>Rapport d'analyse</p><p>L'application n'est pas encore ouverte.</p></form>"; return;
    }
    await charger('geo.js');
    if (BASE.url) {
      const m = document.createElement('meta'); m.httpEquiv = 'Content-Security-Policy';
      m.content = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${BASE.url}; object-src 'none'; base-uri 'none'; form-action 'none'`;
      document.head.append(m); document.body.classList.add('ferme');
      await charger('enligne.js'); await EL.ouvrir();
    } else { await charger('textes.js'); await charger('donnees.js'); await charger('depart.js'); }
    await charger('excel.js'); await charger('app.js');
  } catch (e) { console.error(e); document.getElementById('message').textContent = "L'application n'a pas pu s'ouvrir. Vérifiez votre connexion, puis rechargez la page."; document.getElementById('message').className = 'on'; }
})();
