# Ajouts au module Procès-Verbaux E-KAJY

Les ajouts sont réalisés sans remplacer les contenus ni les formulaires spécifiques existants.

## Fonctionnalités ajoutées
- Export d'un PV individuel en PDF et en image PNG depuis sa fiche.
- Téléchargement individuel des images jointes au PV.
- Espace d'administration accessible aux comptes `superadmin` depuis l'en-tête et l'accueil du module PV.
- Dans cet espace : ajout de fichiers PDF/images à un PV existant, recherche des utilisateurs par nom ou e-mail et accès aux fiches PV.
- La recherche des utilisateurs est protégée côté serveur par le rôle `superadmin`.
- Le middleware PV accepte désormais le cookie de session HttpOnly et les jetons Bearer, en relisant le compte et son rôle en base.

## Installation
1. Conserver les fichiers `.env` déjà configurés sur votre ordinateur (ils ne sont pas inclus dans l'archive pour protéger les clés et mots de passe).
2. Dans `Backend` : `npm install`, puis `npm run dev`.
3. Dans `frontend` : `npm install`, puis `npm run dev`.
4. Vérifier que la migration PV existante a été exécutée dans PostgreSQL (`Backend/migrations/migration-pv.sql`) afin que les tables `proces_verbaux`, `pv_documents` et les tables associées existent.

Aucune nouvelle table n'est nécessaire pour ces ajouts : ils utilisent les tables PV et utilisateurs déjà prévues dans le projet.

## Formats
Les pièces jointes acceptées restent PDF, JPG, PNG et WEBP (10 Mo maximum par fichier, 10 fichiers par envoi).
L'export image de la fiche PV est généré au format PNG.
