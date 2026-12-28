# Lab 1 : Première session par le bastion

<img src="../images/lab-1.webp" width="180" alt="">

Ouvrir une session SSH sur le serveur de paie depuis ton navigateur, sans client SSH.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam/pam/lab-1/)

Durée : 25 min

## 1. Changer le mot de passe d’origine

1. Ouvre le bastion et connecte-toi avec `guacadmin` et `guacadmin`.
2. En haut à droite, ouvre le menu `guacadmin`, puis **Paramètres**, onglet **Préférences**.
3. Partie **Modifier Mot de passe** : mets `Bastion-Labo-2027`, puis **Mettre à jour mot de passe**.

**Tu dois obtenir :** « Mot de passe changé. »

<details><summary>Bon à savoir, ou si ça bloque</summary>

La vérification utilise ce mot de passe. Un bastion avec son mot de passe d’origine donne accès à tous les serveurs d’un coup : c’est la première chose à changer.

</details>

## 2. Déclarer le serveur

1. **Paramètres**, onglet **Connexions**, **Nouvelle Connexion**.
2. **Nom** : `serveur-paie`. **Protocole** : **SSH**.
3. Partie **Réseau** : nom d’hôte `serveur-paie`, port `22`.
4. Partie **Authentification** : identifiant `exploitation`, mot de passe `serveur-labo`.
5. **Enregistrer**.

**Tu dois obtenir :** La connexion apparaît dans la liste.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Le mot de passe reste dans la base du bastion. Les personnes qui utiliseront la connexion ne le verront pas.

</details>

## 3. Ouvrir la session

1. Reviens à l’**Accueil** et clique sur `serveur-paie`.
2. Tape `whoami`, puis `ls`.
3. Tape `exit` pour fermer.

**Tu dois obtenir :** Le terminal répond `exploitation` et montre `paie-janvier.csv`.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Pour ouvrir le menu du bastion pendant une session : **Ctrl + Alt + Maj**.

</details>

## 4. Regarder côté serveur

1. Dans le terminal du labo :
   ```
   ./labo pam journal
   ```

**Tu dois obtenir :** « Accepted password for exploitation ». Le serveur ne sait pas que c’était toi.

## Vérifie ton travail

```bash
./labo pam 1
```

## Explique-le avec tes mots

<details><summary>Pourquoi cacher le mot de passe à ceux qui utilisent le serveur ?</summary>

Ils ne peuvent ni le noter, ni le partager, ni passer à côté du bastion. Au départ de quelqu’un, on retire son accès sans changer le mot de passe partout.

</details>

[Tous les labs](README.md) · [Lab suivant](02-entrer-avec-keycloak-et-la-mfa.md)
