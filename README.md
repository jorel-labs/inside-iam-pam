# Accès à privilèges

![Six coffres derrière la grande porte. Chaque lab terminé en ouvre un.](images/piece.webp)

6 labs guidés sur les accès à privilèges : un bastion avec Guacamole, un coffre avec OpenBao, et la preuve de qui a fait quoi.

[![Ouvrir dans GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/jorel-labs/inside-iam-pam)

**[Suivre les labs sur le site](https://jorel-labs.github.io/inside-iam/pam/)**, avec les cases à cocher, le chronomètre et l’attestation.

## Démarrer

1. Clique sur le bouton **Open in GitHub Codespaces**, puis attends que le terminal soit prêt.
2. Lance la commande ci-dessous. Compte quelques minutes.
3. Ouvre le premier lab.

```bash
./labo pam demarrer
```

## Ce que tu vas faire marcher

1. **Karim** demande à entrer.
2. **Keycloak** vérifie que c’est lui.
3. **Le bastion** ouvre la session à sa place.
4. **Le serveur de paie** ne voit jamais Karim en direct.
5. **L’enregistrement** montre ce qu’il a fait.

## Tes accès

| Où | Identifiant ou commande | Mot de passe |
|---|---|---|
| Keycloak, port 8080 | `admin` | `admin-labo` |
| Bastion, port 8085 | `donné au lab 1` |  |

Tout est fictif : les personnes, l’entreprise et les mots de passe.

## Les 6 labs

| | Lab | Durée | Ce que tu y fais |
|---|---|---|---|
| 0 | [Préparer le labo PAM](labs/00-preparer-le-labo-pam.md) | 10 min | Démarrer le bastion, le serveur à protéger et le coffre, puis comprendre qui fait quoi. |
| 1 | [Première session par le bastion](labs/01-premiere-session-par-le-bastion.md) | 25 min | Ouvrir une session SSH sur le serveur de paie depuis ton navigateur, sans client SSH. |
| 2 | [Entrer avec Keycloak et la MFA](labs/02-entrer-avec-keycloak-et-la-mfa.md) | 35 min | Karim n’aura pas un compte de plus. Il entre dans le bastion avec son compte d’entreprise et un second facteur. |
| 3 | [Donner l’accès par groupe](labs/03-donner-l-acces-par-groupe.md) | 20 min | L’équipe Informatique a besoin du serveur de paie. Tu donnes le droit au groupe, sans révéler le mot de passe. |
| 4 | [Enregistrer et revoir une session](labs/04-enregistrer-et-revoir-une-session.md) | 30 min | Un fichier de paie a été ouvert. Tu montres quand, par qui, et ce qui s’affichait à l’écran. |
| 5 | [Des accès SSH qui expirent](labs/05-des-acces-ssh-qui-expirent.md) | 40 min | Supprimer le mot de passe permanent. Karim demande au coffre un certificat valable deux minutes, à son nom. |
| 6 | [Défi : le prestataire d’un soir](labs/06-defi-le-prestataire-d-un-soir.md) | 1 h | Olivia, prestataire, doit intervenir ce soir sur le serveur de paie. Voici la demande. À toi de la mettre en place, puis de prouver ce qu’elle a fait. |

Fais-les dans l’ordre : chacun utilise ce que tu as construit avant. Une commande vérifie ton travail à la fin de chaque lab.

## À la fin, tu sauras

- Ouvrir une session par un bastion
- Donner l’accès sans révéler le mot de passe
- Enregistrer et relire une session
- Signer des certificats de courte durée

## Arrêter et recommencer

- `./labo arreter` éteint le labo. Arrête aussi le Codespace pour garder ton quota.
- `./labo reparer` relance ce qui bloque.
- `./labo zero` remet tout à neuf et efface tes réglages.

Les autres parcours : https://jorel-labs.github.io/inside-iam/

© Jorel. Licence [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/deed.fr) : partage avec le lien, sans vendre ni publier une version modifiée.
