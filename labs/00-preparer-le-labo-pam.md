# Lab 0 : Préparer le labo PAM

Démarrer le bastion, le serveur à protéger et le coffre, puis comprendre qui fait quoi.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam-pam/lab-0/)

Durée : 10 min

## 1. Démarrer

1. Sur la page de ce dépôt : bouton vert **Code**, onglet **Codespaces**, **Create codespace on main**. Attends que le terminal soit prêt.
2. Dans le terminal :
   ```
   ./labo pam demarrer
   ```

**Tu dois obtenir :** « Labo PAM prêt », avec l’adresse du bastion.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Le premier démarrage télécharge plusieurs images : compte quelques minutes. Dans Codespaces, l’adresse du port 8085 est aussi dans l’onglet **Ports**.

</details>

## 2. Connaître les cinq acteurs

1. **serveur-paie** : le serveur à protéger. Tout le monde y utilise le compte partagé `exploitation`.
2. **Le bastion** (Apache Guacamole) : il ouvre la session à ta place et te la montre dans le navigateur.
3. **Le coffre** (OpenBao) : il signe des accès qui expirent.
4. **Keycloak** : il vérifie l’identité des personnes.
5. **Le poste** : la machine de Karim, utile au lab 5.

**Tu dois obtenir :** Tu sais dire qui connaît le mot de passe du serveur, et qui ne doit pas le connaître.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Le serveur de paie n’a aucune adresse publique. On y arrive seulement par le bastion ou par le poste.

</details>

## Explique-le avec tes mots

<details><summary>Quel est le problème d’un compte partagé ?</summary>

Le journal du serveur dit « exploitation a lu ce fichier ». Il ne dit pas si c’était Karim ou quelqu’un d’autre.

</details>

<details><summary>Que remplace un bastion chez un éditeur comme CyberArk ?</summary>

La partie qui ouvre et enregistre les sessions. Guacamole ne garde pas de coffre complet et ne change pas les mots de passe tout seul.

</details>

[Tous les labs](README.md) · [Lab suivant](01-premiere-session-par-le-bastion.md)
