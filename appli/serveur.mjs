// Appli Achats : une petite appli de labo, sans dépendance, pour voir OIDC et SCIM fonctionner.
// À NE PAS utiliser en production : comptes en mémoire, mots de passe et jetons fictifs.
import http from 'node:http';
import crypto from 'node:crypto';
import essai from './essai.mjs';
import guichet from './guichet.mjs';

const E = process.env;
const PORT = Number(E.PORT || 3000);
const URL_APPLI = E.URL_APPLI || 'http://localhost:3000';
const KC_PUBLIC = `${E.URL_KEYCLOAK || 'http://localhost:8080'}/realms/entreprise`;
const KC_INTERNE = `${E.URL_KEYCLOAK_INTERNE || E.URL_KEYCLOAK || 'http://localhost:8080'}/realms/entreprise`;
const CLIENT_ID = E.CLIENT_ID || 'appli-achats';
const CLIENT_SECRET = E.CLIENT_SECRET || 'secret-labo-achats';
const JETON_SCIM = E.JETON_SCIM || 'jeton-scim-labo';
const SECURE = URL_APPLI.startsWith('https') ? '; Secure' : '';

// ---------- comptes de l'appli (distincts de ceux de Keycloak) ----------
const comptes = new Map();
const hache = (mdp, sel = crypto.randomBytes(16)) => ({ sel, h: crypto.scryptSync(mdp, sel, 32) });
const verifie = (mdp, x) => crypto.timingSafeEqual(crypto.scryptSync(mdp, x.sel, 32), x.h);
function creeCompte({ userName, displayName, active = true, department = '', mdpLocal, scim }) {
  const c = { id: crypto.randomUUID(), userName, displayName: displayName || userName, active, department, scim: scim || {}, local: mdpLocal ? hache(mdpLocal) : null };
  comptes.set(c.id, c);
  return c;
}
const parNom = (n) => [...comptes.values()].find((c) => c.userName.toLowerCase() === String(n).toLowerCase());
const fiche = (p, id) => ({ name: { givenName: p, familyName: 'Exemple' }, emails: [{ value: `${id}@entreprise.example`, type: 'work', primary: true }] });
creeCompte({ userName: 'awa', displayName: 'Awa Exemple', department: 'Compta', mdpLocal: 'ancien-mdp-awa', scim: fiche('Awa', 'awa') });
creeCompte({ userName: 'karim', displayName: 'Karim Exemple', department: 'Informatique', scim: fiche('Karim', 'karim') });

const sessions = new Map(); // id de session -> { compteId, via, claims }
const attentes = new Map(); // state -> { nonce, verifier, navigateur, t }
const journal = [];
const note = (type, texte) => { journal.unshift({ t: new Date().toISOString().slice(11, 19), type, texte }); journal.length = Math.min(journal.length, 40); console.log(`[${type}] ${texte}`); };

// ---------- outils ----------
const b64u = (b) => Buffer.from(b).toString('base64url');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(/; */).filter(Boolean).map((c) => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
async function corps(req) {
  let s = '';
  for await (const m of req) { s += m; if (s.length > 1e5) throw new Error('requête trop grande'); }
  return s;
}
function page(res, code, titre, html) {
  res.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${new URL(KC_PUBLIC).origin}` });
  res.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titre)}</title>
<style>body{font:17px/1.55 system-ui,sans-serif;margin:0;background:#fbf6ea;color:#2a1d18}main{max-width:760px;margin:auto;padding:28px 20px}h1{font-size:30px;line-height:1.15}
.c{background:#fff;border-radius:14px;padding:18px 22px;margin:16px 0}.ko{background:#ffd9c9}.ok{background:#cfe8d5}a.b,button{display:inline-block;background:#26315f;color:#fff;border:0;border-radius:10px;padding:12px 18px;font:inherit;text-decoration:none;cursor:pointer;margin:4px 6px 4px 0}
input{font:inherit;padding:10px;border:1px solid #8a8590;border-radius:8px;margin:4px 6px 4px 0}pre{background:#26315f;color:#fff;padding:14px;border-radius:10px;overflow:auto;font-size:14px}td{padding:5px 14px 5px 0;vertical-align:top}</style>
<main><p><a href="/">Appli Achats</a> · <a href="/journal">Journal technique</a> · <a href="/comptes">Comptes</a> · <a href="/essai">Banc d’essai</a> · <a href="/courrier">Courrier</a></p><h1>${esc(titre)}</h1>${html}</main></html>`);
}
const va = (res, ou, cookie) => { res.writeHead(302, { location: ou, 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) }); res.end(); };
const echec = (res, code, titre, detail) => { note('ERREUR', detail); page(res, code, titre, `<div class="c ko"><p>${esc(detail)}</p></div><p>Le <a href="/journal">journal technique</a> garde la trace de cette erreur.</p>`); };
function ouvre(res, compte, via, claims) {
  const id = b64u(crypto.randomBytes(32));
  sessions.set(id, { compteId: compte.id, via, claims });
  note('SESSION', `session ouverte pour ${compte.userName} via ${via}`);
  va(res, '/', `sid=${id}; Path=/; HttpOnly; SameSite=Lax${SECURE}`);
}

// ---------- OIDC : Authorization Code + PKCE ----------
function connexion(res) {
  const state = b64u(crypto.randomBytes(24)), nonce = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48)), navigateur = b64u(crypto.randomBytes(24));
  for (const [k, v] of attentes) if (Date.now() - v.t > 6e5) attentes.delete(k);
  attentes.set(state, { nonce, verifier, navigateur, t: Date.now() });
  const q = new URLSearchParams({
    client_id: CLIENT_ID, response_type: 'code', scope: 'openid profile email', redirect_uri: `${URL_APPLI}/callback`,
    state, nonce, code_challenge: b64u(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
  });
  note('OIDC 1/4', `redirection vers Keycloak, redirect_uri = ${URL_APPLI}/callback`);
  va(res, `${KC_PUBLIC}/protocol/openid-connect/auth?${q}`, `oidc=${navigateur}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${SECURE}`);
}
async function verifieJeton(jeton, nonce, client = CLIENT_ID) {
  const [h, p, s] = jeton.split('.');
  const entete = JSON.parse(Buffer.from(h, 'base64url')), claims = JSON.parse(Buffer.from(p, 'base64url'));
  if (entete.alg !== 'RS256') throw new Error(`algorithme refusé : ${entete.alg}`);
  const { keys } = await (await fetch(`${KC_INTERNE}/protocol/openid-connect/certs`)).json();
  const jwk = keys.find((k) => k.kid === entete.kid);
  if (!jwk) throw new Error('clé de signature inconnue');
  if (!crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url'))) throw new Error('signature invalide');
  if (claims.iss !== KC_PUBLIC) throw new Error(`émetteur inattendu : ${claims.iss} au lieu de ${KC_PUBLIC}`);
  if (![].concat(claims.aud).includes(client)) throw new Error(`audience inattendue : ${claims.aud}`);
  if (claims.exp * 1000 < Date.now()) throw new Error('jeton expiré');
  if (claims.nonce !== nonce) throw new Error('nonce différent');
  return claims;
}
async function retour(req, res, q) {
  const a = attentes.get(q.get('state'));
  attentes.delete(q.get('state'));
  if (q.get('error')) return echec(res, 400, 'Connexion refusée', `Keycloak répond : ${q.get('error')} ${q.get('error_description') || ''}`);
  if (!a || a.navigateur !== cookies(req).oidc) return echec(res, 400, 'Connexion refusée', 'state inconnu ou venu d’un autre navigateur. Recommence depuis l’accueil.');
  note('OIDC 2/4', 'code reçu de Keycloak');
  const r = await fetch(`${KC_INTERNE}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: `Basic ${Buffer.from(`${encodeURIComponent(CLIENT_ID)}:${encodeURIComponent(CLIENT_SECRET)}`).toString('base64')}` },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code') || '', redirect_uri: `${URL_APPLI}/callback`, code_verifier: a.verifier }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return echec(res, 502, 'Connexion impossible', `échange du code refusé (${r.status}) : ${j.error || '?'} ${j.error_description || ''}`);
  note('OIDC 3/4', 'jetons reçus');
  let claims;
  try { claims = await verifieJeton(j.id_token, a.nonce); } catch (e) { return echec(res, 401, 'Jeton refusé', `ID token refusé : ${e.message}`); }
  note('OIDC 4/4', `ID token valide pour ${claims.preferred_username}`);
  const c = parNom(claims.preferred_username);
  if (!c) return echec(res, 403, 'Aucun compte dans l’appli', `${claims.preferred_username} est authentifié par Keycloak, mais n’a pas de compte dans l’appli.`);
  if (!c.active) return echec(res, 403, 'Compte désactivé dans l’appli', `${c.userName} est authentifié par Keycloak, mais son compte dans l’appli est désactivé (active = false).`);
  ouvre(res, c, 'SSO', claims);
}

// ---------- SCIM 2.0 (sous-ensemble : lire, créer, modifier) ----------
const S_USER = 'urn:ietf:params:scim:schemas:core:2.0:User', S_ENT = 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User';
const garde = (o) => Object.fromEntries(['externalId', 'name', 'emails'].filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const enScim = (c) => ({ schemas: [S_USER, S_ENT], id: c.id, userName: c.userName, ...c.scim, displayName: c.displayName, active: c.active, [S_ENT]: { department: c.department }, meta: { resourceType: 'User', location: `${URL_APPLI}/scim/v2/Users/${c.id}` } });
// Groupes SCIM : utiles pour le Group Push d'un fournisseur d'identité.
const groupes = new Map(), S_GROUPE = 'urn:ietf:params:scim:schemas:core:2.0:Group';
async function scimGroupes(req, url, rep, err) {
  const enG = (g) => ({ schemas: [S_GROUPE], id: g.id, displayName: g.displayName, members: [...g.membres].filter((x) => comptes.has(x)).map((x) => ({ value: x, display: comptes.get(x).userName })), meta: { resourceType: 'Group' } });
  const membres = (v) => [].concat(v ?? []).map((x) => x?.value).filter(Boolean), id = url.pathname.split('/')[4];
  let o = {};
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) { try { o = JSON.parse(await corps(req)); } catch { return err(400, 'JSON invalide', 'invalidSyntax'); } }
  if (!id && req.method === 'GET') { const m = url.searchParams.get('filter')?.match(/^displayName eq "([^"]+)"$/i), l = [...groupes.values()].filter((g) => !m || g.displayName === m[1]).map(enG); return rep(200, { schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'], totalResults: l.length, startIndex: 1, itemsPerPage: l.length, Resources: l }); }
  if (!id && req.method === 'POST') { if (!o.displayName) return err(400, 'displayName est obligatoire', 'invalidValue'); const g = { id: crypto.randomUUID(), displayName: String(o.displayName), membres: new Set(membres(o.members)) }; groupes.set(g.id, g); note('SCIM', `groupe ${g.displayName} créé, ${g.membres.size} membre(s)`); return rep(201, enG(g)); }
  const g = groupes.get(id);
  if (!g) return err(404, 'Groupe inconnu');
  if (req.method === 'GET') return rep(200, enG(g));
  if (req.method === 'DELETE') { groupes.delete(id); note('SCIM', `groupe ${g.displayName} supprimé`); return rep(204); }
  if (req.method === 'PUT') { g.displayName = o.displayName || g.displayName; g.membres = new Set(membres(o.members)); }
  if (req.method === 'PATCH') for (const op of o.Operations || []) {
    const quoi = String(op.op).toLowerCase(), un = op.path?.match(/^members\[value eq "([^"]+)"\]$/)?.[1];
    if (un && quoi === 'remove') g.membres.delete(un);
    else if (op.path === 'members') { if (quoi === 'replace') g.membres = new Set(membres(op.value)); else if (quoi === 'add') membres(op.value).forEach((x) => g.membres.add(x)); else if (op.value) membres(op.value).forEach((x) => g.membres.delete(x)); else g.membres.clear(); }
    else if (op.value?.displayName) g.displayName = op.value.displayName;
  }
  note('SCIM', `groupe ${g.displayName} : ${g.membres.size} membre(s)`);
  return rep(200, enG(g));
}
async function scim(req, res, url) {
  const rep = (code, o) => { res.writeHead(code, { 'content-type': 'application/scim+json; charset=utf-8' }); res.end(code === 204 ? undefined : JSON.stringify(o, null, 2) + '\n'); };
  const err = (code, detail, scimType) => rep(code, { schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'], status: String(code), ...(scimType ? { scimType } : {}), detail });
  if (req.headers.authorization !== `Bearer ${JETON_SCIM}`) return err(401, 'Jeton SCIM absent ou invalide');
  const id = url.pathname.match(/^\/scim\/v2\/Users\/([^/]+)$/)?.[1], liste = url.pathname === '/scim/v2/Users';
  if (/^\/scim\/v2\/Groups(\/|$)/.test(url.pathname)) return scimGroupes(req, url, rep, err);
  if (!id && !liste) return err(404, 'Ressource inconnue');
  let o = {};
  if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT') { try { o = JSON.parse(await corps(req)); } catch { return err(400, 'JSON invalide', 'invalidSyntax'); } }
  if (liste && req.method === 'GET') {
    const f = url.searchParams.get('filter');
    const m = f?.match(/^userName eq "([^"]+)"$/i);
    if (f && !m) return err(400, 'Filtre pris en charge : userName eq "awa"', 'invalidFilter');
    const l = (m ? [parNom(m[1])].filter(Boolean) : [...comptes.values()]).map(enScim);
    const deb = Math.max(1, Number(url.searchParams.get('startIndex')) || 1), pas = Number(url.searchParams.get('count')) || 100, p = l.slice(deb - 1, deb - 1 + pas);
    return rep(200, { schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'], totalResults: l.length, startIndex: deb, itemsPerPage: p.length, Resources: p });
  }
  if (liste && req.method === 'POST') {
    if (typeof o.userName !== 'string' || !o.userName) return err(400, 'userName est obligatoire', 'invalidValue');
    if (parNom(o.userName)) return err(409, 'Ce userName existe déjà', 'uniqueness');
    const c = creeCompte({ userName: o.userName, displayName: o.displayName || [o.name?.givenName, o.name?.familyName].filter(Boolean).join(' '), active: o.active !== false, department: o[S_ENT]?.department, scim: garde(o) });
    note('SCIM', `POST /Users : compte ${c.userName} créé`);
    return rep(201, enScim(c));
  }
  const c = comptes.get(id);
  if (!c) return err(404, 'Compte inconnu');
  if (req.method === 'GET') return rep(200, enScim(c));
  if (req.method === 'PATCH' || req.method === 'PUT') {
    const ch = req.method === 'PUT' ? { ...o } : {};
    if (req.method === 'PUT') { Object.assign(c.scim, garde(o)); ch.displayName ??= [o.name?.givenName, o.name?.familyName].filter(Boolean).join(' ') || undefined; if (typeof o.userName === 'string' && o.userName && (parNom(o.userName) ?? c) === c) c.userName = o.userName; }
    for (const op of o.Operations || []) {
      if (!/^(replace|add)$/i.test(op.op || '')) return err(400, `Opération non prise en charge : ${op.op}`, 'invalidSyntax');
      Object.assign(ch, op.path ? { [op.path]: op.value } : op.value);
    }
    if ('active' in ch) {
      if (typeof ch.active !== 'boolean') return err(400, 'active doit valoir true ou false', 'invalidValue');
      c.active = ch.active;
      if (!c.active) { let n = 0; for (const [k, s] of sessions) if (s.compteId === c.id) { sessions.delete(k); n++; } note('SCIM', `${c.userName} désactivé, ${n} session(s) fermée(s)`); } else note('SCIM', `${c.userName} réactivé`);
    }
    if (typeof ch.displayName === 'string') c.displayName = ch.displayName;
    const dep = ch[`${S_ENT}:department`] ?? ch[S_ENT]?.department;
    if (typeof dep === 'string') { c.department = dep; note('SCIM', `${c.userName} passe au service ${dep}`); }
    return rep(200, enScim(c));
  }
  err(405, 'Méthode non prise en charge');
}

// ---------- pages ----------
function accueil(req, res) {
  const s = sessions.get(cookies(req).sid), c = s && comptes.get(s.compteId);
  if (!c) return page(res, 200, 'Bienvenue dans l’appli Achats', `<div class="c"><p>Tu n’es pas connecté.</p><a class="b" href="/connexion">Se connecter avec Keycloak (SSO)</a></div>
<div class="c"><p>Ancien accès, avec un mot de passe propre à l’appli :</p><form method="post" action="/connexion-locale"><input name="nom" placeholder="identifiant" aria-label="identifiant"><input name="mdp" type="password" placeholder="mot de passe local" aria-label="mot de passe local"><button>Entrer sans SSO</button></form></div>`);
  page(res, 200, `Bonjour ${c.displayName}`, `<div class="c ok"><p>Session ouverte via <b>${esc(s.via)}</b>.</p><table><tr><td>Compte</td><td>${esc(c.userName)}</td></tr><tr><td>Service dans l’appli</td><td>${esc(c.department)}</td></tr><tr><td>active</td><td>${c.active}</td></tr></table></div>
${s.claims ? `<h2>Ce que dit l’ID token</h2><pre>${esc(JSON.stringify(s.claims, null, 2))}</pre>` : ''}<form method="post" action="/deconnexion"><button>Fermer la session de l’appli</button></form>`);
}
const bancEssai = essai({ URL_APPLI, KC_PUBLIC, KC_INTERNE, page, va, echec, note, esc, corps, cookies, b64u, verifieJeton, SECURE });
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), r = `${req.method} ${url.pathname}`;
    if (url.pathname.startsWith('/scim/')) return await scim(req, res, url);
    if (url.pathname.startsWith('/guichet/')) return await guichet(req, res, url);
    if (r === 'GET /') return accueil(req, res);
    if (r === 'GET /sante') return res.end('ok');
    if (r === 'GET /connexion') return connexion(res);
    if (r === 'GET /callback') return await retour(req, res, url.searchParams);
    if (r === 'POST /connexion-locale') {
      const f = new URLSearchParams(await corps(req)), c = parNom(f.get('nom'));
      if (!c?.local || !verifie(f.get('mdp') || '', c.local)) return echec(res, 401, 'Connexion refusée', 'identifiant ou mot de passe local incorrect');
      if (!c.active) return echec(res, 403, 'Compte désactivé dans l’appli', `${c.userName} : compte désactivé, mot de passe local refusé`);
      return ouvre(res, c, 'mot de passe local');
    }
    if (r === 'POST /deconnexion') { sessions.delete(cookies(req).sid); return va(res, '/', `sid=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${SECURE}`); }
    if (r === 'GET /journal') return page(res, 200, 'Journal technique', `<div class="c"><p>Le plus récent en haut. Heure UTC.</p><table>${journal.map((l) => `<tr><td>${l.t}</td><td><b>${esc(l.type)}</b></td><td>${esc(l.texte)}</td></tr>`).join('') || '<tr><td>Rien pour l’instant.</td></tr>'}</table></div>`);
    if (r === 'GET /comptes') return page(res, 200, 'Comptes de l’appli Achats', `<div class="c"><table><tr><td><b>Identifiant</b></td><td><b>Nom</b></td><td><b>Service</b></td><td><b>Actif</b></td></tr>${[...comptes.values()].map((c) => `<tr><td>${esc(c.userName)}</td><td>${esc(c.displayName)}</td><td>${esc(c.department)}</td><td>${c.active ? 'oui' : 'non'}</td></tr>`).join('')}</table></div><h2>Groupes reçus par SCIM</h2><div class="c"><table>${[...groupes.values()].map((g) => `<tr><td><b>${esc(g.displayName)}</b></td><td>${[...g.membres].map((x) => esc(comptes.get(x)?.userName)).join(', ')}</td></tr>`).join('') || '<tr><td>Aucun groupe.</td></tr>'}</table></div>`);
    if (await bancEssai(req, res, url, r)) return;
    page(res, 404, 'Page introuvable', '');
  } catch (e) { if (!res.headersSent) echec(res, 500, 'Erreur', e.cause?.code ? `Keycloak ne répond pas (${e.cause.code})` : e.message); else res.end(); }
}).listen(PORT, () => console.log(`Appli Achats sur le port ${PORT}`));
