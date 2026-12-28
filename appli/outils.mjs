// Commandes du labo : attendre, panne <1|2|3>, verifier <1|2|4>, rh <apercu|appliquer>, reparer
import fs from 'node:fs';
// Chaque dépôt n'emporte que les parcours dont il a besoin.
const si = async (f) => (fs.existsSync(new URL(f, import.meta.url)) ? import(f) : {});
const { verifs, panneLab } = await si('./labs.mjs');
const { verifsPam, attendPam } = await si('./pam.mjs');
const { verifsIga, attendIga, importe, lance } = await si('./iga.mjs');
const { verifsTickets, baseTickets, prepareGlpi, passerelle, joueTickets, attendGlpi } = await si('./tickets.mjs');
const { verifsIntegration, prepareIntegration, oublie, attendForge, joueIntegration, rapproche, recette, fuite } = await si('./integration.mjs');
const { verifsMigration, prepareMigration, oublieMigration, inventaire, vague, panne: panneMigration, sauver, detacher, tester } = await si('./migration.mjs');
const { verifsAd, prepareAd, connecteAd } = await si('./ad.mjs');
const { verifsAgents, prepareAgents, agent, accorde, journalAgents, neufFactures, incident } = await si('./agents.mjs');
const { verifsEnquete, prepare, joue } = await si('./enquete.mjs');
const E = process.env;
const KC_PUB = E.URL_KEYCLOAK || 'http://localhost:8080', KC = E.URL_KEYCLOAK_INTERNE || KC_PUB;
const AP_PUB = E.URL_APPLI || 'http://localhost:3000', AP = `http://localhost:${E.PORT || 3000}`;
const SECRET = E.CLIENT_SECRET || 'secret-labo-achats', SCIM = { authorization: `Bearer ${E.JETON_SCIM || 'jeton-scim-labo'}`, 'content-type': 'application/scim+json' };
const [cmd, n] = process.argv.slice(2);
const fin = (ok, m) => { console.log(`${ok ? 'RÉUSSI' : 'PAS ENCORE'} : ${m}`); process.exitCode = ok ? 0 : 1; };

let jeton;
async function admin(chemin, methode = 'GET', corps) {
  jeton ??= (await (await fetch(`${KC}/realms/master/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: E.ADMIN_KEYCLOAK || 'admin', password: E.ADMIN_KEYCLOAK_MDP || 'admin-labo' }) })).json()).access_token;
  const r = await fetch(`${KC}/admin/realms/entreprise${chemin}`, { method: methode, headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' }, body: corps && JSON.stringify(corps) });
  if (!r.ok) throw new Error(`Keycloak ${methode} ${chemin} : ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const client = async () => (await admin('/clients?clientId=appli-achats'))[0];
const majClient = async (ch) => { const c = await client(); await admin(`/clients/${c.id}`, 'PUT', { ...c, ...ch }); };
const compte = async (nom) => (await (await fetch(`${AP}/scim/v2/Users?filter=${encodeURIComponent(`userName eq "${nom}"`)}`, { headers: SCIM })).json()).Resources[0];
const active = async (nom, v) => fetch(`${AP}/scim/v2/Users/${(await compte(nom)).id}`, { method: 'PATCH', headers: SCIM, body: JSON.stringify({ schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'], Operations: [{ op: 'replace', path: 'active', value: v }] }) });

// Un petit navigateur : garde les cookies et suit les redirections.
function navigateur() {
  const pots = { [KC]: {}, [AP]: {} };
  const interne = (u) => u.startsWith(KC_PUB) ? KC + u.slice(KC_PUB.length) : u.startsWith(AP_PUB) ? AP + u.slice(AP_PUB.length) : u;
  async function va(u, o = {}) {
    for (let i = 0; i < 10; i++) {
      u = interne(u);
      const pot = pots[u.startsWith(KC) ? KC : AP];
      const r = await fetch(u, { ...o, redirect: 'manual', headers: { ...o.headers, cookie: Object.entries(pot).map(([k, v]) => `${k}=${v}`).join('; ') } });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), j = kv.indexOf('='); pot[kv.slice(0, j)] = kv.slice(j + 1); }
      const l = r.headers.get('location');
      if (!l) return { code: r.status, html: await r.text() };
      u = new URL(l, u).href; o = {};
    }
    throw new Error('trop de redirections');
  }
  return va;
}
const formulaire = (html, id) => html.match(new RegExp(`<form[^>]*id="${id}"[^>]*action="([^"]+)"`))?.[1]?.replaceAll('&amp;', '&');
async function identifie(va, p, nom, mdp) {
  const action = formulaire(p.html, 'kc-form-login');
  return action ? va(action, { method: 'POST', body: new URLSearchParams({ username: nom, password: mdp, credentialId: '' }) }) : null;
}
// Joue une vraie connexion SSO à l'appli Achats.
async function sso(nom, mdp) {
  const va = navigateur(), r = await identifie(va, await va(`${AP}/connexion`), nom, mdp);
  if (!r) return { ok: false, ou: 'Keycloak refuse avant même la page de connexion' };
  if (r.html.includes('Session ouverte via')) return { ok: true };
  const t = r.html.match(/<h1>([^<]+)<\/h1>/)?.[1];
  return { ok: false, ou: r.html.includes('Appli Achats</a>') ? `l’appli répond « ${t} »` : 'Keycloak refuse la connexion' };
}
const local = async (nom, mdp) => (await fetch(`${AP}/connexion-locale`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ nom, mdp }) })).status === 302;

// ---------- synchronisation RH : le fichier fait foi ----------
const S_ENT = 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User', RH = E.DOSSIER_RH || '/rh';
function lisRH() {
  const [tete, ...l] = fs.readFileSync(`${RH}/salaries.csv`, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((x) => x.trim());
  const cols = (tete || '').split(';').map((x) => x.trim());
  for (const c of ['identifiant', 'prenom', 'nom', 'service', 'date_fin']) if (!cols.includes(c)) throw new Error(`colonne absente du fichier RH : ${c}`);
  const gens = l.map((x) => Object.fromEntries(x.split(';').map((v, i) => [cols[i], v.trim()])));
  const vus = new Set();
  for (const g of gens) {
    if (!/^[a-z0-9._-]+$/.test(g.identifiant || '')) throw new Error(`identifiant invalide : « ${g.identifiant} »`);
    if (vus.has(g.identifiant)) throw new Error(`identifiant en double : ${g.identifiant}`);
    if (g.date_fin && !/^\d{4}-\d{2}-\d{2}$/.test(g.date_fin)) throw new Error(`date_fin de ${g.identifiant} : écris AAAA-MM-JJ`);
    vus.add(g.identifiant);
  }
  return gens;
}
async function planRH() {
  const regles = JSON.parse(fs.readFileSync(`${RH}/regles.json`, 'utf8')), gr = regles.groupes_par_service, geres = new Set(Object.values(gr).flat());
  const auj = new Date().toISOString().slice(0, 10), gens = lisRH(), kc = await admin('/users?max=500'), scim = (await (await fetch(`${AP}/scim/v2/Users`, { headers: SCIM })).json()).Resources, plan = [];
  for (const g of gens) if (!gr[g.service]) throw new Error(`service sans règle : « ${g.service} » (${g.identifiant})`);
  const presents = new Map(gens.filter((g) => !g.date_fin || g.date_fin >= auj).map((g) => [g.identifiant, g]));
  for (const [id, g] of presents) {
    const u = kc.find((x) => x.username === id), c = scim.find((x) => x.userName === id), veut = gr[g.service];
    const a = u ? (await admin(`/users/${u.id}/groups`)).map((x) => x.name).filter((x) => geres.has(x)) : [];
    const plus = veut.filter((x) => !a.includes(x)), moins = a.filter((x) => !veut.includes(x));
    if (!u || !c) plan.push({ quoi: 'ARRIVÉE', id, g, u, c, plus, moins, texte: `${id}, service ${g.service}` });
    else if (!u.enabled || !c.active) plan.push({ quoi: 'RETOUR', id, g, u, c, plus, moins, texte: `${id} est réactivé, service ${g.service}` });
    else if (plus.length || moins.length || c[S_ENT].department !== g.service) plan.push({ quoi: 'MOBILITÉ', id, g, u, c, plus, moins, texte: `${id} vers ${g.service} : ajoute [${plus}], retire [${moins}]` });
  }
  const actifs = new Set([...kc.filter((x) => x.enabled).map((x) => x.username), ...scim.filter((x) => x.active).map((x) => x.userName)]);
  for (const id of actifs) if (!presents.has(id)) plan.push({ quoi: 'DÉPART', id, u: kc.find((x) => x.username === id), c: scim.find((x) => x.userName === id), texte: `${id} (${gens.some((g) => g.identifiant === id) ? 'date de fin dépassée' : 'absent du fichier RH'})` });
  return { plan, part: actifs.size ? plan.filter((x) => x.quoi === 'DÉPART').length / actifs.size : 0, max: regles.part_maximale_de_departs };
}
const patch = (c, ops) => fetch(`${AP}/scim/v2/Users/${c.id}`, { method: 'PATCH', headers: SCIM, body: JSON.stringify({ schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'], Operations: ops }) }).then((r) => { if (!r.ok) throw new Error(`SCIM PATCH : ${r.status}`); });
async function appliqueRH({ quoi, id, g, u, c, plus = [], moins = [] }) {
  if (quoi === 'DÉPART') {
    if (u) { await admin(`/users/${u.id}`, 'PUT', { ...u, enabled: false }); await admin(`/users/${u.id}/logout`, 'POST'); }
    if (c) await patch(c, [{ op: 'replace', path: 'active', value: false }]);
    return;
  }
  if (!u) {
    await admin('/users', 'POST', { username: id, enabled: true, emailVerified: true, firstName: g.prenom, lastName: g.nom, email: `${id}@entreprise.example`, credentials: [{ type: 'password', value: 'bienvenue-labo', temporary: true }] });
    u = (await admin(`/users?username=${id}&exact=true`))[0];
  } else if (!u.enabled) await admin(`/users/${u.id}`, 'PUT', { ...u, enabled: true });
  const tous = await admin('/groups');
  for (const [l, m] of [[plus, 'PUT'], [moins, 'DELETE']]) for (const n of l) {
    const gid = tous.find((x) => x.name === n)?.id;
    if (!gid) throw new Error(`groupe absent de Keycloak : ${n}`);
    await admin(`/users/${u.id}/groups/${gid}`, m);
  }
  if (!c) { const r = await fetch(`${AP}/scim/v2/Users`, { method: 'POST', headers: SCIM, body: JSON.stringify({ schemas: ['urn:ietf:params:scim:schemas:core:2.0:User', S_ENT], userName: id, displayName: `${g.prenom} ${g.nom}`, active: true, [S_ENT]: { department: g.service } }) }); if (!r.ok) throw new Error(`SCIM POST : ${r.status}`); }
  else await patch(c, [{ op: 'replace', path: 'active', value: true }, { op: 'replace', path: `${S_ENT}:department`, value: g.service }]);
}

const outilsLab = { admin, compte, active, navigateur, identifie, formulaire, sso, KC, KC_PUB, AP, AP_PUB };
const actions = {
  ad: () => (n === 'preparer' ? prepareAd() : n === 'connecter' ? connecteAd(process.argv[4], process.argv[5]) : actions.lab(verifsAd, 8)),
  agents: () => { const a = process.argv.slice(4); return { preparer: prepareAgents, demander: () => agent(...a), accorder: () => accorde(...a), journal: journalAgents, recommencer: neufFactures, incident }[n]?.() ?? (/^\d$/.test(n) ? actions.lab(verifsAgents, 6) : undefined); },
  enquete: () => (n === 'preparer' ? prepare() : n === 'jouer' ? joue(process.argv[4]) : actions.lab(verifsEnquete, 6)),
  migration: () => ({ preparer: prepareMigration, oublier: oublieMigration, inventaire, vague: () => vague(process.argv.slice(4)), panne: panneMigration, sauver, detacher, tester }[n] || (() => actions.lab(verifsMigration, 6)))(),
  integration: () => ({ attendre: attendForge, preparer: prepareIntegration, oublier: oublie, jouer: () => joueIntegration(process.argv[4]), rapprocher: () => rapproche(process.argv[4]), recette, fuite }[n] || (() => actions.lab(verifsIntegration, 6)))(),
  tickets: () => ({ base: baseTickets, attendre: attendGlpi, preparer: prepareGlpi, passerelle, jouer: () => joueTickets(process.argv[4]) }[n] || (() => actions.lab(verifsTickets, 6)))(),
  iga: () => (n === 'attendre' ? attendIga() : n === 'importer' ? importe(process.argv[4]) : n === 'lancer' ? lance(process.argv[4]) : actions.lab(verifsIga, 8)),
  pam: () => (n === 'attendre' ? attendPam(outilsLab) : actions.lab(verifsPam, 6)),
  async lab(liste = verifs, max = 12) {
    if (!liste[n]) return fin(false, `choisis un lab : 1 à ${max}`);
    const l = await liste[n](outilsLab, process.argv.slice(4));
    for (const [t, ok, aide] of l) console.log(`  [${ok ? 'x' : ' '}] ${t}${!ok && aide ? `\n        Piste : ${aide}` : ''}`);
    fin(l.every((x) => x[1]), l.every((x) => x[1]) ? `lab ${n} terminé.` : `${l.filter((x) => !x[1]).length} point(s) à revoir.`);
  },
  async rh() {
    if (!['apercu', 'appliquer'].includes(n)) return fin(false, 'écris : rh apercu, ou rh appliquer');
    const { plan, part, max } = await planRH();
    for (const p of plan) console.log(`  ${p.quoi.padEnd(9)} ${p.texte}`);
    if (!plan.length) return console.log('Rien à changer : les comptes correspondent au fichier RH.');
    if (part > max) return fin(false, `ARRÊT DE SÉCURITÉ : ${Math.round(part * 100)} % des comptes actifs seraient coupés (limite ${Math.round(max * 100)} %). Vérifie le fichier RH.`);
    if (n === 'apercu') return console.log('Aperçu seulement. Pour agir : ./labo rh appliquer');
    for (const p of plan) await appliqueRH(p);
    console.log(`${plan.length} changement(s) appliqué(s).`);
  },
  async attendre() {
    for (let i = 0; i < 150; i++) {
      try { if ((await fetch(`${KC}/realms/entreprise`)).ok && (await fetch(`${AP}/sante`)).ok) return console.log(`Labo prêt.\n  Appli    : ${AP_PUB}\n  Keycloak : ${KC_PUB}/admin/   (admin / admin-labo)`); } catch {}
      await new Promise((r) => setTimeout(r, 2000));
    }
    fin(false, 'Keycloak ne répond pas. Regarde : docker compose logs keycloak');
  },
  async panne() {
    await actions.reparer(true);
    if (n === '1') await majClient({ redirectUris: [`${AP_PUB}/retour`] });
    else if (n === '2') await majClient({ secret: `tourne-${crypto.randomUUID().slice(0, 13)}` });
    else if (n === '3') await active('awa', false);
    else if (['4', '5', '6'].includes(n)) return panneLab(outilsLab, n);
    else return fin(false, 'choisis une panne : 1 à 3 (exercice 1), 4 à 6 (lab 11)');
    console.log(`Panne ${n} en place. Ticket : « Bonjour, je n’arrive plus à entrer dans l’appli Achats. Awa »\nTeste avec awa / awa-labo dans une fenêtre privée.`);
  },
  async reparer(muet) {
    await majClient({ redirectUris: [`${AP_PUB}/callback`], secret: SECRET, enabled: true });
    const u = (await admin('/users?username=awa&exact=true'))[0];
    if (!u.enabled) await admin(`/users/${u.id}`, 'PUT', { ...u, enabled: true });
    await active('awa', true);
    if (muet !== true) console.log('Labo remis dans son état de départ.');
  },
  async verifier() {
    if (n === '1') { const r = await sso('awa', 'awa-labo'); return fin(r.ok, r.ok ? 'Awa entre dans l’appli par le SSO.' : `Awa n’entre pas : ${r.ou}.`); }
    if (n === '2') {
      const u = (await admin('/users?username=awa&exact=true'))[0], c = await compte('awa');
      const l = [['Compte désactivé dans Keycloak', !u.enabled], ['SSO refusé', !(await sso('awa', 'awa-labo')).ok], ['Compte désactivé dans l’appli (SCIM)', !c.active], ['Mot de passe local refusé', !(await local('awa', 'ancien-mdp-awa'))], ['Karim travaille toujours', (await sso('karim', 'karim-labo')).ok]];
      for (const [t, ok] of l) console.log(`  [${ok ? 'x' : ' '}] ${t}`);
      return fin(l.every((x) => x[1]), l.every((x) => x[1]) ? 'le départ d’Awa est complet.' : 'il reste au moins un accès à fermer.');
    }
    if (n === '4') {
      const kc = await admin('/users?max=500'), u = (x) => kc.find((y) => y.username === x), gs = async (x) => u(x) ? (await admin(`/users/${u(x).id}/groups`)).map((y) => y.name).join() : '';
      const c = Object.fromEntries((await (await fetch(`${AP}/scim/v2/Users`, { headers: SCIM })).json()).Resources.map((x) => [x.userName, x]));
      const l = [
        ['Arrivée : Lina a ses comptes et le groupe achats', !!u('lina')?.enabled && !!c.lina?.active && await gs('lina') === 'achats'],
        ['Mobilité : Awa a le groupe achats, et plus compta', await gs('awa') === 'achats' && c.awa?.[S_ENT].department === 'Achats'],
        ['Mobilité : Awa se connecte toujours', (await sso('awa', 'awa-labo')).ok],
        ['Départ : Karim est coupé partout', !u('karim')?.enabled && !c.karim?.active && !(await sso('karim', 'karim-labo')).ok],
        ['Omar, prestataire, garde ses accès', !!u('omar')?.enabled && !!c.omar?.active],
        ['Une nouvelle synchronisation ne change plus rien', !(await planRH()).plan.length],
      ];
      for (const [t, ok] of l) console.log(`  [${ok ? 'x' : ' '}] ${t}`);
      return fin(l.every((x) => x[1]), l.every((x) => x[1]) ? 'les comptes suivent le fichier RH.' : 'il reste des écarts.');
    }
    fin(false, 'choisis un exercice : 1, 2 ou 4');
  },
};
if (!actions[cmd]) { console.log('Commandes : attendre | panne 1-6 | verifier 1, 2 ou 4 | lab 1-12 | rh apercu | rh appliquer | reparer'); process.exitCode = 1; } else await actions[cmd]().catch((e) => fin(false, e.message));
