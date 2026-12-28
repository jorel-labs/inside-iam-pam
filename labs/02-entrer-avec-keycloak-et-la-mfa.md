# Lab 2 : Entrer avec Keycloak et la MFA

<img src="../images/lab-2.webp" width="180" alt="">

Karim n’aura pas un compte de plus. Il entre dans le bastion avec son compte d’entreprise et un second facteur.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam-pam/lab-2/)

Durée : 35 min. Avant : Lab 1

## 1. Déclarer le bastion dans Keycloak

1. Console Keycloak, realm **entreprise**, **Clients**, **Create client**. Client ID : `bastion`. **Next**.
2. **Client authentication** : **Off**. Authentication flow : décoche **Standard flow** et **Direct access grants**, coche **Implicit flow**. **Next**.
3. **Valid redirect URIs** : l’adresse du bastion, avec la barre finale. Sur ton ordinateur : `http://localhost:8085/`. **Save**.

**Tu dois obtenir :** Le client est créé.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Guacamole 1.6 sait seulement utiliser le flux implicite. Il est déconseillé pour une nouvelle appli, car le jeton passe par l’adresse du navigateur. Ici, on n’a pas le choix : on limite l’adresse de retour à une seule valeur exacte.

</details>

## 2. Envoyer les groupes

1. Client `bastion`, onglet **Client scopes**, `bastion-dedicated`, **Configure a new mapper**, **Group Membership**.
2. Name : `groups`. Token Claim Name : `groups`. **Full group path** : **Off**. **Save**.

**Tu dois obtenir :** Le mapper est créé.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Le nom `groups` est celui que le bastion attend. Il servira au lab 3.

</details>

## 3. Demander un second facteur à Karim

1. **Users**, `karim`. Dans **Required user actions**, choisis **Configure OTP**, puis **Save**.

**Tu dois obtenir :** Karim devra enregistrer son téléphone à sa prochaine connexion.

## 4. Déclarer Karim dans le bastion

1. Avec `guacadmin` : **Paramètres**, onglet **Utilisateurs**, **Nouvel Utilisateur**.
2. **Identifiant** : `karim`, comme dans Keycloak. Laisse le mot de passe vide et ne coche rien. **Enregistrer**.

**Tu dois obtenir :** Karim est dans la liste, sans aucun droit.

<details><summary>Bon à savoir, ou si ça bloque</summary>

Ce labo exige que chaque personne soit déclarée. Par défaut, Guacamole laisse entrer toute personne reconnue par le SSO, et ses limites de date et d’heure ne s’appliquent pas à elle. C’est le réglage `POSTGRESQL_USER_REQUIRED` qui change cela.

</details>

## 5. Entrer comme Karim

1. En fenêtre privée, ouvre le bastion et clique sur **OpenID**.
2. Connecte-toi avec `karim` et `karim-labo`, puis scanne le QR code avec une appli comme FreeOTP et saisis le code.

**Tu dois obtenir :** Karim arrive sur l’accueil du bastion. Il ne voit aucun serveur.

<details><summary>Bon à savoir, ou si ça bloque</summary>

**Invalid parameter: redirect_uri** : il manque souvent la barre finale. Connexion refusée par le bastion : contrôle que `karim` y est bien déclaré. Liste vide : c’est normal, entrer ne donne aucun droit.

</details>

## Vérifie ton travail

```bash
./labo pam 2
```

## Explique-le avec tes mots

<details><summary>Pourquoi garder le compte guacadmin local ?</summary>

Si Keycloak tombe, il faut encore pouvoir entrer. Ce compte de secours a un mot de passe long, rangé sous clé, et chaque usage déclenche une alerte.

</details>

<details><summary>Que se passe-t-il le jour où Karim part ?</summary>

On désactive son compte Keycloak : il ne peut plus ouvrir de nouvelle session sur le bastion. Pense aussi à fermer les sessions déjà ouvertes.

</details>

[Tous les labs](README.md) · [Lab suivant](03-donner-l-acces-par-groupe.md)
