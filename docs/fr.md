# Brel Home Hub

Pilotez vos stores motorisés Brel depuis Gladys, via le **Brel Home Hub** de votre réseau local. Tout reste en local : rien ne passe par le cloud.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Brel Home Hub** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Adresse IP du hub** : l'adresse locale de votre Brel Home Hub (donnez-lui une adresse fixe dans votre box).
- **Clé du hub** : la clé de 16 caractères affichée dans l'application Brel Home (Réglages, À propos).
- **Intervalle de rafraîchissement** : fréquence de lecture des stores (une minute minimum). Les mouvements faits à la télécommande ou dans l'appli sont aussi remontés en direct.
- **Seuil de batterie faible** : niveau auquel part le déclencheur _Batterie faible_.

Enregistrez, puis utilisez **Tester la connexion au hub** : il indique combien de stores le hub a trouvés. Gladys et le hub doivent être sur le même réseau, et le hub joignable en UDP (ports 32100 et 32101).

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez les stores. Chacun propose :

- un **état** (ouvrir, fermer, arrêter) et une **position** en pourcentage, 100 étant ouvert en grand ;
- une **qualité du signal**, et un niveau de **batterie** pour les moteurs à batterie (estimation calculée depuis la tension).

## Scènes et tableaux de bord

- Déclencheurs : **Store déplacé** (variables `position` et `state`) et **Batterie faible** (variable `battery`), filtrables par store.
- Actions : **Régler la position d'un store** et **Commander tous les stores** (ouvrir, fermer, arrêter). Leurs résultats servent aux actions suivantes.
- Widget **Stores** : la position de chaque store, avec les boutons _Tout ouvrir_, _Tout fermer_ et _Tout arrêter_.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-brel-home-hub/issues).
