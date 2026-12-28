# Lab 4 : Enregistrer et revoir une session

<img src="../images/lab-4.webp" width="180" alt="">

Un fichier de paie a été ouvert. Tu montres quand, par qui, et ce qui s’affichait à l’écran.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam-pam/lab-4/)

Durée : 30 min. Avant : Lab 3

## 1. Activer l’enregistrement

1. Avec `guacadmin` : **Paramètres**, **Connexions**, ouvre `serveur-paie`.
2. Partie **Enregistrement Ecran**. **Chemin de l’enregistrement** :
   ```
   ${HISTORY_PATH}/${HISTORY_UUID}
   ```
3. **Nom de l’enregistrement** : `session`. Coche **Créer automatiquement le chemin d’enregistrement**.
4. Laisse **Inclure les événements clavier** décoché. **Enregistrer**.

**Tu dois obtenir :** La connexion est enregistrée.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Les événements clavier garderaient aussi les mots de passe tapés pendant la session.

</details>

## 2. Produire une session

1. Avec Karim, reviens à l’**Accueil** du bastion : la session s’ouvre. Tape `date`, puis `cat paie-janvier.csv`, puis `exit`.

**Tu dois obtenir :** La session est fermée.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Une session encore ouverte n’a pas d’enregistrement complet : ferme-la avant de la chercher.

</details>

## 3. La revoir

1. Avec `guacadmin` : **Paramètres**, onglet **Historique**.
2. Sur la ligne de Karim, colonne **Journaux**, clique sur **Voir**, puis lance la lecture.

**Tu dois obtenir :** Tu vois la session se rejouer, avec le contenu du fichier.

## 4. Comparer avec le serveur

1. Lance :
   ```
   ./labo pam journal
   ```

**Tu dois obtenir :** Le serveur dit « exploitation ». Le bastion dit « karim ». C’est tout l’intérêt.

## Vérifie ton travail

```bash
./labo pam 4
```

## Explique-le avec tes mots

<details><summary>Faut-il prévenir les équipes ?</summary>

Oui. L’enregistrement contient des données personnelles : on informe les personnes, on limite qui peut relire et on fixe une durée de conservation. En entreprise, le juridique et les représentants du personnel sont dans la boucle.

</details>

<details><summary>Un enregistrement suffit-il comme preuve ?</summary>

Non. Il faut aussi que les personnes surveillées ne puissent pas le supprimer, que l’heure soit fiable et que chaque relecture laisse une trace.

</details>

[Tous les labs](README.md) · [Lab suivant](05-des-acces-ssh-qui-expirent.md)
