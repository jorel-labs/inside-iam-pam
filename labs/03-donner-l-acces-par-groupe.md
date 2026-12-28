# Lab 3 : Donner l’accès par groupe

<img src="../images/lab-3.webp" width="180" alt="">

L’équipe Informatique a besoin du serveur de paie. Tu donnes le droit au groupe, sans révéler le mot de passe.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam/pam/lab-3/)

Durée : 20 min. Avant : Lab 2

## 1. Créer le groupe dans le bastion

1. Avec `guacadmin` : **Paramètres**, onglet **Groupes**, **Nouveau Groupe**.
2. **Nom Groupe** : `informatique`, exactement comme dans Keycloak.
3. Partie **Connexions**, onglet **Toutes les Connexions** : coche `serveur-paie`.
4. Laisse toutes les cases de **Permissions** vides. **Enregistrer**.

**Tu dois obtenir :** Le groupe apparaît dans la liste.

<details><summary>Bon à savoir, ou si ça bloque</summary>

N’ajoute pas Karim ici. Ses groupes arrivent de Keycloak à chaque connexion.

</details>

## 2. Vérifier avec Karim

1. Dans la fenêtre de Karim, déconnecte-toi du bastion puis reviens avec **OpenID**.
2. Tape `head -2 paie-janvier.csv`, puis `exit`.

**Tu dois obtenir :** La session s’ouvre toute seule : c’est le seul serveur de Karim, donc le bastion y va directement. Karim n’a jamais vu le mot de passe.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Rien n’apparaît ? Compare le nom du groupe lettre par lettre, puis contrôle **Full group path** sur **Off** au lab 2.

</details>

## 3. Chercher le mot de passe

1. Avec Karim, parcours les menus du bastion et essaie de trouver `serveur-labo`.

**Tu dois obtenir :** Karim n’a pas accès aux réglages de la connexion.

## Vérifie ton travail

```bash
./labo pam 3
```

## Explique-le avec tes mots

<details><summary>Karim change d’équipe. Où agis-tu ?</summary>

Dans Keycloak seulement : on le retire du groupe. À sa prochaine connexion, le serveur disparaît de sa liste.

</details>

<details><summary>Qui devrait valider cet accès ?</summary>

Le responsable du serveur de paie, pas l’équipe qui gère le bastion. Celui qui donne le droit et celui qui l’utilise sont deux personnes différentes.

</details>

[Tous les labs](README.md) · [Lab suivant](04-enregistrer-et-revoir-une-session.md)
