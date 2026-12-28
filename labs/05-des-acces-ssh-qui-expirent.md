# Lab 5 : Des accès SSH qui expirent

<img src="../images/lab-5.webp" width="180" alt="">

Supprimer le mot de passe permanent. Karim demande au coffre un certificat valable deux minutes, à son nom.

[Faire ce lab sur le site, avec les cases à cocher](https://jorel-labs.github.io/inside-iam-pam/lab-5/)

Durée : 40 min

## 1. Préparer la signature

1. Lance :
   ```
   ./labo pam coffre secrets enable ssh
   ```
2. Lance :
   ```
   ./labo pam coffre write ssh/config/ca generate_signing_key=true
   ```
3. Lance :
   ```
   ./labo pam relier
   ```

**Tu dois obtenir :** « Le serveur accepte maintenant les certificats du coffre. »

<details><summary>Bon à savoir, ou si ça bloque</summary>

Le coffre du labo garde tout en mémoire. S’il redémarre, refais ce lab depuis le début.

</details>

## 2. Créer le rôle

1. Lis `pam/roles/depannage.json` : un seul compte permis, 2 minutes par défaut, 1 heure au plus.
2. Lance :
   ```
   ./labo pam coffre write ssh/roles/depannage @/roles/depannage.json
   ```

**Tu dois obtenir :** « Success! Data written to: ssh/roles/depannage »

## 3. Donner un accès personnel à Karim

1. Lis `pam/roles/depannage.hcl` : Karim peut faire signer sa clé, et rien d’autre.
2. Lance :
   ```
   ./labo pam coffre policy write depannage /roles/depannage.hcl
   ```
3. Lance :
   ```
   ./labo pam coffre auth enable userpass
   ```
4. Lance :
   ```
   ./labo pam coffre write auth/userpass/users/karim password=karim-coffre token_policies=depannage
   ```

**Tu dois obtenir :** Trois messages « Success! ».

<details><summary>Bon à savoir, ou si ça bloque</summary>

En entreprise, Karim entrerait dans le coffre avec Keycloak. Ici, un mot de passe local garde le lab court.

</details>

## 4. Demander un certificat

1. Va sur le poste de Karim :
   ```
   ./labo pam poste
   ```
2. Crée une clé :
   ```
   ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519
   ```
3. Entre dans le coffre, avec le mot de passe `karim-coffre` :
   ```
   bao login -method=userpass username=karim
   ```
4. Fais signer la clé :
   ```
   bao write -field=signed_key ssh/sign/depannage public_key=@$HOME/.ssh/id_ed25519.pub > ~/.ssh/id_ed25519-cert.pub
   ```
5. Lis le certificat :
   ```
   ssh-keygen -Lf ~/.ssh/id_ed25519-cert.pub
   ```

**Tu dois obtenir :** **Key ID** vaut `userpass-karim`, **Principals** vaut `exploitation`, et **Valid** couvre environ 2 minutes.

## 5. Se connecter, puis attendre

1. Tout de suite, en acceptant la clé du serveur :
   ```
   ssh exploitation@serveur-paie whoami
   ```
2. Attends 3 minutes, puis relance la même commande sans faire signer de nouveau.
3. Quitte le poste avec `exit`, puis lance `./labo pam journal`.

**Tu dois obtenir :** La première fois : `exploitation`. La seconde : le serveur demande un mot de passe, car le certificat est expiré. Le journal nomme `userpass-karim`.

<details><summary>Bon à savoir, ou si ça bloque</summary>

À la demande de mot de passe, fais **Ctrl + C**. Karim ne connaît pas ce mot de passe.

</details>

## Vérifie ton travail

```bash
./labo pam 5
```

## Explique-le avec tes mots

<details><summary>Qu’est-ce que ça change par rapport au mot de passe partagé ?</summary>

Rien à voler durablement, rien à faire tourner sur chaque serveur, et le nom de la personne est dans le journal du serveur lui-même.

</details>

<details><summary>Le certificat expire pendant que la session est ouverte. Elle se coupe ?</summary>

Non. Le certificat est contrôlé à l’ouverture. Pour couper une session, il faut une limite de durée côté serveur ou côté bastion.

</details>

<details><summary>Quel devient le point critique ?</summary>

La clé de signature du coffre. Celui qui la possède peut entrer partout. En production : coffre en haute disponibilité, clé protégée, accès d’administration très rares.

</details>

[Tous les labs](README.md) · [Lab suivant](06-defi-le-prestataire-d-un-soir.md)
