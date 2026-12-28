# Lab 6 : Défi : le prestataire d’un soir

<img src="../images/lab-6.webp" width="180" alt="">

Olivia, prestataire, doit intervenir ce soir sur le serveur de paie. Voici la demande. À toi de la mettre en place, puis de prouver ce qu’elle a fait.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam-pam/lab-6/)

Durée : 60 min

## 1. Son identité

1. Crée Olivia Exemple dans Keycloak : identifiant `olivia`, e-mail `olivia@prestataire.example`, mot de passe de ton choix.
2. Elle appartient au seul groupe `prestataires` et doit donner un second facteur.

**Tu dois obtenir :** Olivia n’a aucun accès hérité d’un groupe interne.

<details><summary>Indice</summary>

Labs 1 et 2 de Keycloak pour le compte et le groupe, lab PAM 2 pour le second facteur.

</details>

## 2. Son accès

1. Crée une connexion à part, `intervention-paie`, vers le même serveur.
2. La session est enregistrée. La copie depuis le terminal est bloquée. Une seule session à la fois.
3. Le groupe `prestataires` ouvre cette connexion, et aucune autre.

**Tu dois obtenir :** Olivia arrive directement sur `intervention-paie`.

<details><summary>Indice</summary>

**Désactiver copier depuis le terminal** est dans la partie **Presse-papiers**. **Nombre maximum de connexions** est dans **Limites de concurrence**.

</details>

## 3. Sa limite de temps

1. Déclare `olivia` dans le bastion, sans mot de passe.
2. Dans **Restrictions de compte**, règle **Autoriser l’accès après** à maintenant, **Ne pas autoriser l’accès après** dans une heure, et **Désactiver le compte après** à la date de fin.
3. Règle aussi **Fuseau horaire utilisateur**.

**Tu dois obtenir :** Une heure passée, Olivia ne peut plus entrer. Pour le voir tout de suite, mets une heure déjà passée, teste, puis remets la bonne.

<details><summary>Indice</summary>

Sans fuseau horaire, le bastion compte dans celui du serveur, donc avec une ou deux heures d’écart sur la France. Et si la fin tombe après minuit, l’heure de début est obligatoire : sans elle, l’accès est refusé tout de suite.

</details>

## 4. La preuve

1. Joue l’intervention avec le compte d’Olivia : ouvre la session, lis la dernière ligne du fichier de paie, ferme.
2. Retrouve l’enregistrement et regarde-le.
3. Écris un compte rendu de cinq lignes : qui, quand, sur quoi, par quel accès, et ce qui a été fait.

**Tu dois obtenir :** Quelqu’un qui n’était pas là comprend ce qui s’est passé.

<details><summary>Indice</summary>

Lab PAM 4.

</details>

## Vérifie ton travail

```bash
./labo pam 6
```

## Et après ?

<details><summary>L’intervention dure plus longtemps que prévu. Que fais-tu ?</summary>

Tu prolonges après une nouvelle validation du responsable, avec une nouvelle heure de fin. Tu ne retires pas la limite.

</details>

<details><summary>Le lendemain, que contrôles-tu ?</summary>

Le compte Keycloak d’Olivia est désactivé, elle n’a plus de session ouverte, l’enregistrement est rangé et le ticket est fermé.

</details>

[Tous les labs](README.md)
