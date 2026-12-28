// Banc d'essai des labs : un client OIDC et un fournisseur de service SAML configurables, plus une boîte aux lettres.
// Outil d'apprentissage : il MONTRE ce que l'IdP envoie. La page SAML ne vérifie pas la signature et n'ouvre aucune session.
import crypto from 'node:crypto';
import net from 'node:net';
import zlib from 'node:zlib';

export default function essai({ URL_APPLI, KC_PUBLIC, KC_INTERNE, page, va, echec, note, esc, corps, cookies, b64u, verifieJeton, SECURE }) {
  const attentes = new Map(), resultats = new Map(), demandes = new Map(), courrier = [];
  const menage = () => { for (const m of [attentes, resultats, demandes]) for (const [k, v] of m) if (Date.now() - v.t > 36e5) m.delete(k); };
  const ACS = `${URL_APPLI}/essai/saml`, ENTITE = `${URL_APPLI}/essai/saml`, RETOUR = `${URL_APPLI}/essai/oidc/retour`;
  const lis = (jeton) => { try { return JSON.parse(Buffer.from(jeton.split('.')[1], 'base64url')); } catch { return null; } };
  const jetonPost = (id, secret, ch) => fetch(`${KC_INTERNE}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...(secret ? { authorization: `Basic ${Buffer.from(`${encodeURIComponent(id)}:${encodeURIComponent(secret)}`).toString('base64')}` } : {}) },
    body: new URLSearchParams({ ...ch, ...(secret ? {} : { client_id: id }) }),
  });

  function accueil(res) {
    page(res, 200, 'Banc d’essai', `<div class="c"><h2>Tester un client OpenID Connect</h2><p>Adresse de retour à déclarer dans Keycloak :</p><pre>${esc(RETOUR)}</pre>
<form method="post" action="/essai/oidc"><p><label>Client ID<br><input name="id" required></label></p><p><label>Client secret (vide pour un client public)<br><input name="secret" type="password" autocomplete="off"></label></p><p><label>Scopes<br><input name="scope" value="openid profile email"></label></p><button>Lancer la connexion</button></form></div>
<div class="c"><h2>Tester une appli SAML</h2><p>Identifiant de l’appli (Entity ID) :</p><pre>${esc(ENTITE)}</pre><p>Adresse où l’IdP envoie sa réponse (ACS URL) :</p><pre>${esc(ACS)}</pre><p><a class="b" href="/essai/saml/demarrer">Partir de l’appli (SP-initiated)</a></p><p>Cette page affiche la réponse SAML. Elle ne vérifie pas sa signature : une vraie appli doit le faire.</p></div>
<div class="c"><h2>Boîte aux lettres du labo</h2><p>Les e-mails envoyés par Keycloak arrivent ici.</p><a class="b" href="/courrier">Ouvrir la boîte aux lettres</a></div>`);
  }
  async function lance(req, res) {
    menage();
    const f = new URLSearchParams(await corps(req)), state = b64u(crypto.randomBytes(24)), nonce = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48)), nav = b64u(crypto.randomBytes(24));
    const id = (f.get('id') || '').trim();
    attentes.set(state, { id, secret: (f.get('secret') || '').trim(), nonce, verifier, nav, t: Date.now() });
    const q = new URLSearchParams({ client_id: id, response_type: 'code', scope: f.get('scope') || 'openid', redirect_uri: RETOUR, state, nonce, code_challenge: b64u(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256' });
    note('ESSAI OIDC', `demande de connexion pour le client ${id}`);
    va(res, `${KC_PUBLIC}/protocol/openid-connect/auth?${q}`, `essai=${nav}; Path=/essai; HttpOnly; SameSite=Lax; Max-Age=3600${SECURE}`);
  }
  async function retour(req, res, q) {
    const a = attentes.get(q.get('state'));
    attentes.delete(q.get('state'));
    if (q.get('error')) return echec(res, 400, 'Connexion refusée', `Keycloak répond : ${q.get('error')} ${q.get('error_description') || ''}`);
    if (!a || a.nav !== cookies(req).essai) return echec(res, 400, 'Connexion refusée', 'state inconnu ou venu d’un autre navigateur.');
    const r = await jetonPost(a.id, a.secret, { grant_type: 'authorization_code', code: q.get('code') || '', redirect_uri: RETOUR, code_verifier: a.verifier }), j = await r.json().catch(() => ({}));
    if (!r.ok) return echec(res, 502, 'Échange du code refusé', `${j.error || r.status} ${j.error_description || ''}`);
    try { await verifieJeton(j.id_token, a.nonce, a.id); } catch (e) { return echec(res, 401, 'ID token refusé', e.message); }
    note('ESSAI OIDC', `jetons reçus pour ${a.id}`);
    resultats.set(a.nav, { id: a.id, secret: a.secret, j, msg: 'Connexion réussie, ID token vérifié.', t: Date.now() });
    va(res, '/essai/oidc');
  }
  async function rafraichit(req, res) {
    const x = resultats.get(cookies(req).essai);
    if (!x) return va(res, '/essai');
    const r = await jetonPost(x.id, x.secret, { grant_type: 'refresh_token', refresh_token: x.j.refresh_token || '' }), j = await r.json().catch(() => ({}));
    if (r.ok) { x.j = { ...x.j, ...j }; x.msg = `Nouveau jeton obtenu à ${new Date().toISOString().slice(11, 19)} UTC : la session Keycloak est encore ouverte.`; x.ko = false; } else { x.msg = `Renouvellement refusé : ${j.error || r.status} (${j.error_description || ''}). La session Keycloak n’existe plus.`; x.ko = true; }
    note('ESSAI OIDC', x.msg);
    va(res, '/essai/oidc');
  }
  function montre(req, res) {
    const x = resultats.get(cookies(req).essai);
    if (!x) return va(res, '/essai');
    const bloc = (t, o) => `<h2>${t}</h2><pre>${esc(o ? JSON.stringify(o, null, 2) : 'absent ou illisible')}</pre>`;
    page(res, 200, `Résultat pour ${x.id}`, `<div class="c ${x.ko ? 'ko' : 'ok'}"><p>${esc(x.msg)}</p><p>Durée de l’access token : ${esc(x.j.expires_in)} secondes</p></div><form method="post" action="/essai/oidc/rafraichir"><button>Renouveler le jeton</button></form><p><a href="/essai">Refaire un essai</a></p>${bloc('ID token : qui est connecté', lis(x.j.id_token))}${bloc('Access token : ce qu’il peut faire', lis(x.j.access_token))}`);
  }

  function samlDemarre(res) {
    menage();
    const id = `_${crypto.randomBytes(20).toString('hex')}`;
    demandes.set(id, { t: Date.now() });
    const xml = `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${id}" Version="2.0" IssueInstant="${new Date().toISOString()}" Destination="${esc(KC_PUBLIC)}/protocol/saml" ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" AssertionConsumerServiceURL="${esc(ACS)}"><saml:Issuer>${esc(ENTITE)}</saml:Issuer></samlp:AuthnRequest>`;
    note('ESSAI SAML', 'AuthnRequest envoyée à Keycloak');
    va(res, `${KC_PUBLIC}/protocol/saml?${new URLSearchParams({ SAMLRequest: zlib.deflateRawSync(xml).toString('base64') })}`);
  }
  async function samlRecoit(req, res) {
    const f = new URLSearchParams(await corps(req)), xml = Buffer.from(f.get('SAMLResponse') || '', 'base64').toString('utf8');
    if (!/<(\w+:)?Response[\s>]/.test(xml)) return echec(res, 400, 'Réponse SAML illisible', 'Le champ SAMLResponse est absent ou n’est pas une réponse SAML.');
    const un = (r) => xml.match(r)?.[1], dec = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    const statut = un(/StatusCode[^>]*Value="[^"]*:([^":]+)"/), dest = un(/<(?:\w+:)?Response[^>]*Destination="([^"]*)"/), aud = un(/<(?:\w+:)?Audience>([^<]*)</), rep = un(/<(?:\w+:)?Response[^>]*InResponseTo="([^"]*)"/);
    const fin = un(/<(?:\w+:)?Conditions[^>]*NotOnOrAfter="([^"]*)"/), nameid = un(/<(?:\w+:)?NameID[^>]*>([^<]*)</), emetteur = un(/<(?:\w+:)?Issuer[^>]*>([^<]*)</), chiffre = /EncryptedAssertion/.test(xml);
    const attrs = [...xml.matchAll(/<(?:\w+:)?Attribute\s[^>]*?Name="([^"]*)"[^>]*>([\s\S]*?)<\/(?:\w+:)?Attribute>/g)].map((m) => [m[1], [...m[2].matchAll(/AttributeValue[^>]*>([^<]*)</g)].map((v) => dec(v[1])).join(', ')]);
    const controles = [['Statut Success', statut === 'Success', statut], ['Destination = cette page', dec(dest) === ACS, dest], ['Audience = cette appli', dec(aud) === ENTITE, aud], ['Réponse encore valable', !!fin && Date.parse(fin) > Date.now(), fin],
      [rep ? 'Répond à une demande partie d’ici' : 'Connexion partie de l’IdP (pas d’InResponseTo)', rep ? demandes.delete(rep) : true, rep || ''], ['Une signature est présente (non vérifiée ici)', /<(\w+:)?Signature[\s>]/.test(xml), '']];
    note('ESSAI SAML', `réponse reçue de ${dec(emetteur)} pour ${dec(nameid)}`);
    page(res, 200, 'Réponse SAML reçue', `<div class="c ${controles.every((c) => c[1]) ? 'ok' : 'ko'}"><table>${controles.map(([t, ok, v]) => `<tr><td><b>${ok ? 'OK' : 'NON'}</b></td><td>${esc(t)}</td><td>${esc(dec(v))}</td></tr>`).join('')}</table></div>
<div class="c"><h2>Qui se connecte</h2><p>NameID : <b>${esc(dec(nameid))}</b></p><p>Émetteur : ${esc(dec(emetteur))}</p>${chiffre ? '<p>L’assertion est chiffrée : cette page ne peut pas lire les attributs.</p>' : ''}<h2>Attributs reçus</h2><table>${attrs.map(([n, v]) => `<tr><td><b>${esc(n)}</b></td><td>${esc(v)}</td></tr>`).join('') || '<tr><td>Aucun attribut.</td></tr>'}</table></div><details><summary>Voir le XML</summary><pre>${esc(xml.replace(/></g, '>\n<'))}</pre></details><p><a href="/essai">Refaire un essai</a></p>`);
  }
  const metadata = (res) => { res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8' }); res.end(`<?xml version="1.0"?>\n<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${esc(ENTITE)}"><md:SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified</md:NameIDFormat><md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${esc(ACS)}" index="0" isDefault="true"/></md:SPSSODescriptor></md:EntityDescriptor>\n`); };

  // ---------- boîte aux lettres : un mini serveur SMTP qui garde les e-mails en mémoire ----------
  const qp = (s) => Buffer.from(s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');
  const motEncode = (s) => s.replace(/\r?\n\s+/g, ' ').replace(/=\?utf-8\?([bq])\?([^?]*)\?=\s*/gi, (_, m, v) => (/b/i.test(m) ? Buffer.from(v, 'base64').toString('utf8') : qp(v.replace(/_/g, ' '))));
  function classe(brut, a) {
    const s = brut.toString('latin1'), i = s.indexOf('\r\n\r\n'), tete = s.slice(0, i), h = (n, t = tete) => t.match(new RegExp(`^${n}: ((?:.|\\r?\\n[ \\t])*)`, 'im'))?.[1] || '';
    const borne = h('content-type').match(/boundary="?([^";\r\n]+)/i)?.[1];
    const parts = borne ? s.slice(i).split(`--${borne}`).slice(1, -1).map((p) => { const k = p.indexOf('\r\n\r\n'); return [p.slice(0, k), p.slice(k + 4)]; }) : [[tete, s.slice(i + 4)]];
    const [t, c] = parts.find(([t]) => /text\/plain/i.test(t)) || parts[0], cte = h('content-transfer-encoding', t.trimStart());
    const texte = /base64/i.test(cte) ? Buffer.from(c, 'base64').toString('utf8') : /quoted/i.test(cte) ? qp(c) : Buffer.from(c, 'latin1').toString('utf8');
    courrier.unshift({ t: new Date().toISOString().slice(11, 19), a, sujet: motEncode(h('subject')), texte: texte.trim() }); courrier.length = Math.min(courrier.length, 30);
    note('COURRIER', `e-mail pour ${a} : ${motEncode(h('subject'))}`);
  }
  net.createServer((k) => {
    let tampon = Buffer.alloc(0), donnees = false, a = '';
    k.on('error', () => {}); k.setTimeout(30000, () => k.destroy()); k.write('220 labo\r\n');
    k.on('data', (d) => {
      tampon = Buffer.concat([tampon, d]);
      if (tampon.length > 1e6) return k.destroy();
      for (;;) {
        if (donnees) { const f = tampon.indexOf('\r\n.\r\n'); if (f < 0) return; try { classe(Buffer.from(tampon.subarray(0, f).toString('latin1').replace(/\r\n\.\./g, '\r\n.'), 'latin1'), a); } catch (e) { note('ERREUR', `e-mail illisible : ${e.message}`); } tampon = tampon.subarray(f + 5); donnees = false; k.write('250 ok\r\n'); continue; }
        const n = tampon.indexOf('\r\n'); if (n < 0) return;
        const l = tampon.subarray(0, n).toString(); tampon = tampon.subarray(n + 2);
        if (/^data/i.test(l)) { donnees = true; k.write('354 vas-y\r\n'); } else if (/^quit/i.test(l)) { k.end('221 salut\r\n'); } else { if (/^rcpt to:/i.test(l)) a = l.match(/<([^>]*)>/)?.[1] || '?'; k.write('250 ok\r\n'); }
      }
    });
  }).on('error', (e) => note('ERREUR', `boîte aux lettres indisponible : ${e.message}`)).listen(Number(process.env.PORT_SMTP || 2525));
  const lien = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="word-break:break-all">${u}</a>`);
  const boite = (res) => page(res, 200, 'Boîte aux lettres du labo', courrier.map((m) => `<div class="c"><p>${m.t} UTC, pour <b>${esc(m.a)}</b></p><h2>${esc(m.sujet)}</h2><p style="white-space:pre-wrap">${lien(m.texte)}</p></div>`).join('') || '<div class="c"><p>Aucun e-mail pour l’instant.</p></div>');

  return async (req, res, url, r) => {
    if (r === 'GET /essai') accueil(res);
    else if (r === 'POST /essai/oidc') await lance(req, res);
    else if (r === 'GET /essai/oidc') montre(req, res);
    else if (r === 'GET /essai/oidc/retour') await retour(req, res, url.searchParams);
    else if (r === 'POST /essai/oidc/rafraichir') await rafraichit(req, res);
    else if (r === 'GET /essai/saml/demarrer') samlDemarre(res);
    else if (r === 'POST /essai/saml') await samlRecoit(req, res);
    else if (r === 'GET /essai/saml') va(res, '/essai');
    else if (r === 'GET /essai/saml/metadata') metadata(res);
    else if (r === 'GET /courrier') boite(res);
    else return false;
    return true;
  };
}
