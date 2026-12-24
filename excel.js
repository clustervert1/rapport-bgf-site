/* Classeur Excel au format de collecte : mêmes feuilles, mêmes colonnes, formules comprises */
const X = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lettre = n => String.fromCharCode(65 + n);

function zip(fichiers) {
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const enc = new TextEncoder(), o = [], c = []; let pos = 0;
  const bloc = l => { const d = new DataView(new ArrayBuffer(l.reduce((a, x) => a + x[0], 0))); let p = 0; for (const [t, v] of l) { t === 2 ? d.setUint16(p, v, true) : d.setUint32(p, v, true); p += t; } return new Uint8Array(d.buffer); };
  for (const [nom, txt] of Object.entries(fichiers)) {
    const n = enc.encode(nom), b = enc.encode(txt), k = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x5C21], [4, crc(b)], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
    o.push(bloc([[4, 0x04034b50], ...k]), n, b); c.push(bloc([[4, 0x02014b50], [2, 20], ...k, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n);
    pos += 30 + n.length + b.length;
  }
  const t = c.reduce((a, x) => a + x.length, 0), nb = Object.keys(fichiers).length;
  return new Blob([...o, ...c, bloc([[4, 0x06054b50], [2, 0], [2, 0], [2, nb], [2, nb], [4, t], [4, pos], [2, 0]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* Styles : 1 titre, 2 note, 3 en-tête, 4 texte, 5 gras, 6 nombre, 7 calculé, 8 taux, 9 bande grise, 10 lien, 11 sous-ligne, 12 décimal, 13 calculé décimal */
const STYLES = (() => {
  const f = (sz, coul, plus = '') => `<font>${plus}<sz val="${sz}"/><color rgb="FF${coul}"/><name val="Arial"/><family val="2"/></font>`, r = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const x = (font, fill, bord, fmt = 0, al = '') => `<xf numFmtId="${fmt}" fontId="${font}" fillId="${fill}" borderId="${bord}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="${al.includes('center') ? 'center' : 'top'}" ${al}/></xf>`, w = 'wrapText="1"';
  const b = ['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color rgb="FFB2B2B2"/></${s}>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="6">${f(10, '000000')}${f(14, 'C80F0F', '<b/>')}${f(9, '6F6F6F')}${f(10, 'FFFFFF', '<b/>')}${f(10, '000000', '<b/>')}${f(10, '0563C1', '<u/>')}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${r('6F6F6F')}${r('E8E8E8')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${b}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">${x(0, 0, 0)}${x(1, 0, 0)}${x(2, 0, 0)}${x(3, 2, 1, 0, w + ' horizontal="center"')}${x(0, 0, 1, 0, w)}${x(4, 0, 1, 0, w)}${x(0, 0, 1, 3)}${x(0, 3, 1, 3)}${x(0, 3, 1, 9)}${x(4, 3, 1, 0, w)}${x(5, 0, 1, 0, w)}${x(0, 0, 1, 0, w + ' indent="1"')}${x(0, 0, 1, 4)}${x(0, 3, 1, 4)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
})();

/* f : { nom, cols (largeurs), lignes [[{v, s, f, u}]], fus, fige, val [[plage, liste]] } */
function feuilleXml(f) {
  const liens = [], rel = [];
  const data = f.lignes.map((l, r) => l && l.length ? `<row r="${r + 1}">${l.map((c, n) => {
    if (!c) return ''; const a = lettre(n) + (r + 1), s = ` s="${c.s || 0}"`;
    if (c.u) { rel.push(c.u); liens.push(`<hyperlink ref="${a}" r:id="rId${rel.length}"/>`); }
    if (c.f) return typeof c.v === 'number' ? `<c r="${a}"${s}><f>${X(c.f)}</f><v>${c.v}</v></c>` : `<c r="${a}"${s} t="str"><f>${X(c.f)}</f><v></v></c>`;
    if (typeof c.v === 'number') return `<c r="${a}"${s}><v>${c.v}</v></c>`;
    return c.v === '' || c.v == null ? `<c r="${a}"${s}/>` : `<c r="${a}"${s} t="inlineStr"><is><t xml:space="preserve">${X(c.v)}</t></is></c>`;
  }).join('')}</row>` : '').join('');
  const [fc, fr] = f.fige || [0, 0], coin = lettre(fc) + (fr + 1), pan = fc ? 'bottomRight' : 'bottomLeft';
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">${fr ? `<pane ${fc ? `xSplit="${fc}" ` : ''}ySplit="${fr}" topLeftCell="${coin}" activePane="${pan}" state="frozen"/><selection pane="${pan}" activeCell="${coin}" sqref="${coin}"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="13.5"/><cols>${f.cols.map((w, n) => `<col min="${n + 1}" max="${n + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData>${f.fus?.length ? `<mergeCells count="${f.fus.length}">${f.fus.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}${f.val?.length ? `<dataValidations count="${f.val.length}">${f.val.map(v => `<dataValidation type="list" allowBlank="1"${v[2] ? '' : ' showErrorMessage="1"'} sqref="${v[0]}"><formula1>"${X(v[1].join(','))}"</formula1></dataValidation>`).join('')}</dataValidations>` : ''}${liens.length ? `<hyperlinks>${liens.join('')}</hyperlinks>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  return { xml, rel };
}

const celLiens = l => { l = l || []; const w = l.filter(x => web(x.u)); return l.length === 1 && w.length ? { v: l[0].n || l[0].u, s: 10, u: l[0].u } : { v: l.map(x => x.n && x.u ? x.n + ' : ' + x.u : x.n || x.u).join('\n'), s: 4 }; };
const celNb = (x, d = 0) => { const n = nombre(x); return n === null ? { v: x ?? '', s: 4 } : { v: n, s: Number.isInteger(n) ? 6 + d : 12 + d }; };

function feuilleIndicateurs(f) {
  const d = per(), t = v => ({ v, s: 3 }), o = f.court, a = o ? 2 : 5, [c1, c4] = [lettre(a), lettre(a + 3)];
  const tete = o ? ['Code', 'Indicateur', 'Réalisé sur la période', '', '', '', 'Total', 'Contributeur', 'Commentaire', 'Liens utiles'] : ['Code', 'Indicateur', 'Unité', 'Cible 2029', 'Référence 2026', 'Atteint sur la période', '', '', '', 'Total', 'Taux', 'Statut', 'Contributeur', 'Commentaire', 'Liens utiles'];
  const L = [[{ v: f.titre, s: 1 }], [{ v: 'Période : ' + PERIODES[U.p] + '. SK = Sud-Kivu, MAN = Maniema, TSH = Tshopo, KIN = Kinshasa.' + (f.id === 'Indicateur standard' ? ' Cibles 2029 : estimations provisoires, non validées.' : o ? ' Les peuples autochtones sont aussi comptés dans hommes ou femmes.' : ''), s: 2 }], [], tete.map(t), tete.map((_, n) => t(SITES[n - a] || ''))];
  const fus = [`${c1}4:${c4}4`, ...tete.map((_, n) => n >= a && n < a + 4 ? '' : `${lettre(n)}4:${lettre(n)}5`).filter(Boolean)];
  for (const l of f.lignes) {
    const r = L.length + 1;
    if (l.g) { L.push(tete.map((_, n) => ({ v: n ? '' : l.g, s: 9 }))); fus.push(`A${r}:${lettre(tete.length - 1)}${r}`); continue; }
    const i = l.id, k = l.code ? contribs(i) : [], com = [d.c[i], ...k.filter(x => x.c).map(x => k.length === 1 && x.qui === champ(i, 'resp') ? x.c : x.qui + ' : ' + x.c)].filter(Boolean).join('\n'), tot = total(i), tx = taux(i), av = avant(i), p = `${c1}${r}:${c4}${r}`, nb = `NOT(ISNUMBER(D${r})),NOT(ISNUMBER(E${r})),D${r}=E${r}`;
    L.push([{ v: l.code, s: 5 }, { v: l.lib, s: l.code ? 4 : 11 }, ...(o ? [] : [{ v: l.unite, s: 4 }, celNb(champ(i, 'cib')), celNb(champ(i, 'ref'))]),
    ...SITES.map((_, n) => celNb(siteTexte(i, n))), part(i) ? { v: '', s: 7 } : { f: `IF(COUNT(${p})=0,"",SUM(${p}))`, v: tot, s: tot === null || Number.isInteger(tot) ? 7 : 13 },
    ...(o ? [] : [{ f: av === null ? `IF(OR(COUNT(${p})=0,${nb}),"",SUM(${p})/(D${r}-E${r}))` : `IF(OR(${nb}),"",(${av}+SUM(${p}))/(D${r}-E${r}))`, v: tx, s: 8 }, { v: d.st[i], s: 4 }]),
    { v: [champ(i, 'resp'), ...(l.code ? envoyeurs(i) : [])].filter(Boolean).join(', '), s: 4 }, { v: com, s: 4 }, celLiens(k.flatMap(x => x.l))]);
  }
  return { nom: f.id, lignes: L, fus, fige: [2, 5], cols: o ? [9, 70, 10, 10, 10, 10, 11, 18, 45, 40] : [9, f.id === 'Programme' ? 78 : 60, 22, 14, 14, 9, 9, 9, 9, 10, 8, 20, 18, 45, 40], val: o ? [] : [[`L6:L${L.length}`, STATUTS]] };
}
function feuilleListe(nom) {
  /* Le lieu occupe trois colonnes : pays, province, territoire */
  const c = LISTES[nom].cols.flatMap(x => x[0] === 'lieux' ? [['l|pays', 'Pays'], ['l|prov', 'Province'], ['l|terr', 'Territoire']] : [x]);
  const txt = (k, x) => k.startsWith('l|') ? [...new Set(x.lieux.map(y => y[k.slice(2)])), k === 'l|terr' ? x.lieuDit : ''].filter(Boolean).join(', ') : texteCol(k, x), larg = { ind: 20, 'l|pays': 32, 'l|prov': 20, 'l|terr': 34, sortie: 42, resp: 18, par: 18, act: 60, lieu: 24, date: 19, prov: 18, liens: 45, ech: 15, via: 24, tact: 22, nomvia: 32, cat: 26, groupe: 34, total: 11, h: 11, f: 11, j: 11, pa: 14 };
  const L = [[{ v: LISTES[nom].titre, s: 1 }], [{ v: 'Période : ' + PERIODES[U.p] + '.', s: 2 }], [], c.map(x => ({ v: x[1], s: 3 })), ...per().t[nom].map(x => c.map(([k, , , o]) => k === 'liens' ? celLiens(x.liens) : o === 'n' ? celNb(x[k] ?? '') : { v: txt(k, x), s: 4 }))];
  return { nom, lignes: L, fige: [0, 4], cols: c.map(x => larg[x[0]] || 55), val: c.flatMap(([k, , , o], i) => k === 'prov' || Array.isArray(o) ? [[`${lettre(i)}5:${lettre(i)}${Math.max(L.length, 5) + 20}`, o || NOMS, 1]] : []) };
}
/* Une ligne par contributeur et par indicateur, en-têtes en première ligne : prête pour Power BI */
function feuilleContributions() {
  const L = [['Période', 'Feuille', 'Code', 'Indicateur', 'Contributeur', ...SITES, 'Total', 'Commentaire', 'Liens utiles', 'Saisi le'].map(v => ({ v, s: 3 }))];
  for (const f of FEUILLES) for (const l of f.lignes) if (l.code) for (const x of contribs(l.id)) BLOC[l.id].forEach((id, n) => {
    if (n && !x.v[id]) return; const r = L.length + 1, p = `F${r}:I${r}`, t = somme(x.v[id] || []);
    L.push([{ v: PERIODES[U.p], s: 4 }, { v: f.id, s: 4 }, { v: l.code, s: 5 }, { v: LIGNE[id].lib, s: n ? 11 : 4 }, { v: x.qui, s: 4 }, ...SITES.map((_, k) => celNb(x.v[id]?.[k] ?? '')),
    part(id) ? { v: '', s: 7 } : { f: `IF(COUNT(${p})=0,"",SUM(${p}))`, v: t, s: t === null || Number.isInteger(t) ? 7 : 13 }, { v: n ? '' : x.c, s: 4 }, n ? { v: '', s: 4 } : celLiens(x.l), { v: x.le.split('-').reverse().join('/'), s: 4 }]);
  });
  return { nom: 'Contributions', lignes: L, fige: [0, 1], cols: [24, 15, 9, 60, 24, 9, 9, 9, 9, 10, 50, 45, 12] };
}
function classeur() {
  const lis = LISEZMOI.map(([a, b]) => [{ v: a, s: 9 }, { v: a === 'Période couverte' ? PERIODES[U.p] : a === 'Autres feuilles' ? b.replace(/\.$/, ', Nouveaux bénéficiaires, Contributions (une ligne par contributeur).') : a === 'Taux' && U.p ? "Total atteint depuis juin 2026, période incluse, divisé par l'écart entre la cible 2029 et la référence 2026. Il reste vide si la cible ou la référence n'est pas un nombre." : b, s: 4 }]);
  const F = [{ nom: 'Lisez-moi', cols: [28, 110], lignes: [[{ v: "Projet BGF III : rapport d'analyse", s: 1 }], [{ v: 'Période : ' + PERIODES[U.p] + (per().fin ? ', rapport terminé ' + jour(per().fin) : ''), s: 2 }], [], ...lis] }, ...FEUILLES.map(feuilleIndicateurs), ...Object.keys(LISTES).map(feuilleListe), feuilleContributions()];
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/', t = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const z = {
    '[Content_Types].xml': `${t}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${F.map((_, n) => `<Override PartName="/xl/worksheets/sheet${n + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${t}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${t}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${F.map((f, n) => `<sheet name="${X(f.nom)}" sheetId="${n + 1}" r:id="rId${n + 1}"/>`).join('')}</sheets><definedNames>${F.map((f, n) => f.fige ? `<definedName name="_xlnm.Print_Titles" localSheetId="${n}">'${f.nom}'!$${Math.min(4, f.fige[1])}:$${f.fige[1]}</definedName>` : '').join('')}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${t}<Relationships xmlns="${P}relationships">${F.map((_, n) => `<Relationship Id="rId${n + 1}" Type="${R}/worksheet" Target="worksheets/sheet${n + 1}.xml"/>`).join('')}<Relationship Id="rId${F.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STYLES
  };
  F.forEach((f, n) => {
    const { xml, rel } = feuilleXml(f); z[`xl/worksheets/sheet${n + 1}.xml`] = xml;
    if (rel.length) z[`xl/worksheets/_rels/sheet${n + 1}.xml.rels`] = `${t}<Relationships xmlns="${P}relationships">${rel.map((u, k) => `<Relationship Id="rId${k + 1}" Type="${R}/hyperlink" Target="${X(u)}" TargetMode="External"/>`).join('')}</Relationships>`;
  });
  return zip(z);
}
