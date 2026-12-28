// Vérifications du labo PAM : ./labo pam 1 à 6.
import fs from 'node:fs';
const B = process.env.URL_BASTION || 'http://bastion:8080', BP = process.env.URL_BASTION_PUBLIC || 'http://localhost:8085', C = process.env.URL_COFFRE || 'http://coffre:8200';
const MDP = 'Bastion-Labo-2027';
async function entre(mdp) {
  const r = await fetch(`${B}/api/tokens`, { method: 'POST', body: new URLSearchParams({ username: 'guacadmin', password: mdp }) });
  return r.ok ? (await r.json()).authToken : null;
}
// Ouvre une session d'administration sur le bastion et rend une fonction de lecture.
async function bastion() {
  const jeton = (await entre(MDP)) || (await entre('guacadmin'));
  if (!jeton) return null;
  const lis = async (c) => { const r = await fetch(`${B}/api/session/data/postgresql${c}`, { headers: { 'guacamole-token': jeton } }); return r.ok ? r.json() : null; };
  lis.fin = () => fetch(`${B}/api/tokens/${jeton}`, { method: 'DELETE' });
  return lis;
}
const connexion = async (b, nom) => {
  const c = Object.values((await b?.('/connections')) || {}).find((x) => x.name === nom);
  return c && { ...c, p: (await b(`/connections/${c.identifier}/parameters`)) || {} };
};
const util = async (o, nom) => (await o.admin(`/users?username=${encodeURIComponent(nom)}&exact=true&briefRepresentation=false`))[0];
const groupes = async (o, u) => (u ? (await o.admin(`/users/${u.id}/groups`)).map((g) => g.name) : []);
const otp = async (o, u) => !!u && (u.requiredActions?.includes('CONFIGURE_TOTP') || (await o.admin(`/users/${u.id}/credentials`)).some((c) => c.type === 'otp'));
const sessions = async (b, qui, id) => ((await b?.('/history/connections?order=-startDate')) || []).filter((h) => (!qui || h.username === qui) && (!id || h.connectionIdentifier === id));
const enregistree = (h) => Object.values(h.logs || {}).some((l) => l.type === 'GUACAMOLE_SESSION_RECORDING');
const journal = () => { try { return fs.readFileSync('/journal/ssh.log', 'utf8'); } catch { return ''; } };
const coffre = async (c) => { try { const r = await fetch(`${C}/v1/${c}`, { headers: { 'x-vault-token': 'coffre-labo' } }); return r.ok ? await r.json() : null; } catch { return null; } };

export async function attendPam() {
  for (let i = 0; i < 90; i++) {
    try { if ((await fetch(B)).ok && (await fetch(`${C}/v1/sys/health`)).ok) return console.log(`Labo PAM prêt.\n  Bastion : ${BP}/   (guacadmin / guacadmin au premier démarrage)`); } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log('Le bastion ne répond pas. Lance : docker compose --profile pam logs bastion'); process.exitCode = 1;
}
export const verifsPam = {
  async 1() {
    const b = await bastion(), c = await connexion(b, 'serveur-paie');
    return [
      ['Le mot de passe d’origine du bastion est changé', !(await entre('guacadmin')) && !!b, `choisis ${MDP} : la vérification en a besoin`],
      ['La connexion serveur-paie existe en SSH', c?.protocol === 'ssh', 'Paramètres, Connexions, Nouvelle Connexion'],
      ['Elle vise le bon serveur', c?.p.hostname === 'serveur-paie' && ['22', undefined, ''].includes(c?.p.port)],
      ['Le mot de passe du serveur est dans la connexion', c?.p.username === 'exploitation' && !!c?.p.password, 'partie Authentification de la connexion'],
      ['Une session a été ouverte par le bastion', !!c && (await sessions(b, null, c.identifier)).length > 0], ['Le serveur l’a acceptée', /Accepted password for exploitation/.test(journal())],
    ];
  },
  async 2(o) {
    const c = (await o.admin('/clients?clientId=bastion'))[0], k = await util(o, 'karim'), b = await bastion();
    const m = c ? (await o.admin(`/clients/${c.id}/protocol-mappers/models`)).find((x) => x.config['claim.name'] === 'groups') : null;
    return [
      ['Le client bastion existe dans Keycloak', !!c], ['Seul le flux implicite est ouvert', !!c && c.publicClient && c.implicitFlowEnabled && !c.standardFlowEnabled && !c.directAccessGrantsEnabled, 'Client authentication sur Off, seule la case Implicit flow est cochée'],
      ['L’adresse de retour est exacte', !!c && c.redirectUris.length === 1 && c.redirectUris[0] === `${BP}/`, `mets ${BP}/ avec la barre finale`],
      ['Les groupes sont envoyés sans chemin', !!m && m.config['full.path'] === 'false' && m.config['id.token.claim'] === 'true', 'mapper Group Membership, claim groups, Full group path sur Off'],
      ['Karim doit donner un second facteur', await otp(o, k), 'fiche de Karim, Required user actions, Configure OTP'], ['Karim est entré dans le bastion par Keycloak', !!(await b?.('/users/karim'))?.username],
    ];
  },
  async 3() {
    const b = await bastion(), c = await connexion(b, 'serveur-paie'), g = await b?.('/userGroups/informatique/permissions'), u = await b?.('/users/karim/permissions');
    return [
      ['Le groupe informatique existe dans le bastion', !!g, 'Paramètres, Groupes, Nouveau Groupe : même nom que dans Keycloak'], ['Le groupe peut ouvrir serveur-paie', !!c && !!g?.connectionPermissions?.[c.identifier]?.includes('READ')],
      ['Le groupe n’a aucun droit d’administration', !!g && !g.systemPermissions.length && !Object.values(g.connectionPermissions).some((x) => x.some((y) => y !== 'READ'))],
      ['Karim n’a pas de droit direct', !!u && !Object.keys(u.connectionPermissions).length, 'retire la connexion de la fiche de Karim'], ['Karim a ouvert une session', !!c && (await sessions(b, 'karim', c.identifier)).length > 0],
    ];
  },
  async 4() {
    const b = await bastion(), c = await connexion(b, 'serveur-paie'), s = c ? await sessions(b, 'karim', c.identifier) : [];
    return [
      ['Les sessions sont enregistrées', !!c?.p['recording-path'], 'partie Enregistrement Ecran de la connexion'], ['Chaque session a son dossier', c?.p['recording-path'] === '${HISTORY_PATH}/${HISTORY_UUID}' && c?.p['create-recording-path'] === 'true', 'chemin ${HISTORY_PATH}/${HISTORY_UUID} et Créer automatiquement le chemin coché'],
      ['Les frappes au clavier ne sont pas gardées', !!c && c.p['recording-include-keys'] !== 'true', 'décoche Inclure les événements clavier'], ['Une session de Karim est visible dans l’historique', s.some(enregistree), 'ouvre une nouvelle session avec Karim, puis ferme-la'],
    ];
  },
  async 5() {
    const ca = (await coffre('ssh/config/ca'))?.data?.public_key?.trim(), role = (await coffre('ssh/roles/depannage'))?.data, k = (await coffre('auth/userpass/users/karim'))?.data, j = journal();
    let conf = ''; try { conf = fs.readFileSync('/cles/coffre.pub', 'utf8').trim(); } catch {}
    return [
      ['Le coffre a sa clé de signature', !!ca, 'le coffre oublie tout quand il redémarre : refais alors les étapes 1 à 3'], ['Le serveur fait confiance à cette clé', !!ca && ca === conf, './labo pam relier'],
      ['Le rôle depannage est limité à exploitation et à une heure', role?.allowed_users === 'exploitation' && Number(role?.max_ttl) > 0 && Number(role.max_ttl) <= 3600], ['Karim a son propre accès au coffre', !!k?.token_policies?.includes('depannage')],
      ['Le serveur a accepté un certificat au nom de Karim', /Accepted publickey for exploitation.*ID userpass-karim/.test(j)], ['Le serveur a refusé un certificat expiré', /[Cc]ertificate.*expired|expired.*[Cc]ertificate/.test(j), 'attends 2 minutes, puis réessaie sans faire signer de nouveau'],
    ];
  },
  async 6(o) {
    const u = await util(o, 'olivia'), g = await groupes(o, u), b = await bastion(), c = await connexion(b, 'intervention-paie'), pg = await b?.('/userGroups/prestataires/permissions'), ub = await b?.('/users/olivia'), s = c ? await sessions(b, 'olivia', c.identifier) : [];
    const ouvertes = Object.keys(pg?.connectionPermissions || {});
    return [
      ['Olivia existe dans Keycloak, avec un second facteur', !!u?.enabled && await otp(o, u)], ['Elle est dans prestataires et dans aucun autre groupe', g.length === 1 && g[0] === 'prestataires'],
      ['Le groupe prestataires ouvre seulement intervention-paie', !!c && ouvertes.length === 1 && ouvertes[0] === c.identifier], ['La session est enregistrée', !!c?.p['recording-path']],
      ['La copie vers l’extérieur est bloquée', c?.p['disable-copy'] === 'true', 'partie Presse-papiers'], ['Une seule session à la fois', String(c?.attributes?.['max-connections']) === '1', 'partie Limites de concurrence'],
      ['Son accès au bastion a une date et une heure de fin', !!ub?.attributes?.['valid-until'] && !!ub?.attributes?.['access-window-end'], 'fiche d’Olivia dans le bastion, Restrictions de compte'],
      ['Tu as une session d’Olivia à montrer', s.some(enregistree)],
    ];
  },
};
