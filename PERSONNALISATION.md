# NEXUS MOTOR — livrer l'application à un garage (marque blanche)

## 1. Personnaliser sans toucher au code (dans l'application)

Menu **Paramètres** :

- **Identité du garage** : nom, accroche, logo (PNG, JPG, SVG ou WebP, 400 Ko max), initiales, couleur principale, couleur d'accent, mention « Propulsé par NEXUS MOTOR » (désactivable).
- **Entreprise et mentions légales** : raison sociale, forme, capital, SIRET, RCS/RM, TVA, APE, assurance, adresse, IBAN/BIC. Tout est repris sur les devis et factures.
- **Devis et factures** : taux horaire, TVA, validité des devis, délai de paiement, préfixes de numérotation, pénalités de retard, conditions.
- **Atelier et relances** : mécaniciens, ponts, horaires, délais des rappels.
- **Données** : « Base vide » pour démarrer chez le client sans les données de démonstration (identité, réglages et forfaits conservés).

## 2. Préconfigurer un déploiement par garage (Vercel)

Un projet Vercel par garage, à partir du même dépôt GitHub. Dans **Settings → Environment Variables** :

| Variable | Rôle | Exemple |
|---|---|---|
| `NEXT_PUBLIC_BRAND_NAME` | Nom par défaut | `Garage Martin` |
| `NEXT_PUBLIC_BRAND_TAGLINE` | Accroche | `Mécanique toutes marques` |
| `NEXT_PUBLIC_BRAND_INITIALS` | Monogramme | `GM` |
| `NEXT_PUBLIC_BRAND_PRIMARY` | Couleur principale | `#123a6b` |
| `NEXT_PUBLIC_BRAND_ACCENT` | Couleur d'accent | `#f2a516` |
| `NEXT_PUBLIC_BRAND_COMPANY` | Raison sociale | `Garage Martin SARL` |

Redéployer après modification. Ces valeurs servent au premier lancement ; le garage peut ensuite les modifier dans Paramètres. Ajouter un domaine (ex. `atelier.garage-martin.fr`) dans **Settings → Domains**.

## 3. Connecteur d'identification par plaque

Par défaut : mode démonstration (plaques fictives `GT-404-NX`, `HB-250-RT`, `FZ-118-DC`, `EK-733-RV`).

Pour un fournisseur réel (données SIV via un revendeur agréé) :

| Variable | Valeur |
|---|---|
| `PLATE_PROVIDER` | `http` |
| `PLATE_PROVIDER_NAME` | nom affiché, ex. `Openapi French Car Check` |
| `PLATE_API_URL` | URL du fournisseur avec `{plate}` à la place de la plaque |
| `PLATE_API_KEY` | clé secrète (jamais envoyée au navigateur) |
| `PLATE_API_AUTH` | `bearer` (défaut), `header:Nom-En-Tete` ou `query:nom_du_parametre` |

La réponse JSON est lue automatiquement (marque, modèle, version, VIN, date de 1re mise en circulation, énergie, puissances, boîte, couleur, KType) quel que soit le nom exact des champs usuels. Les résultats sont mis en cache 24 h et les appels limités à 30 par 10 minutes et par adresse IP, pour éviter de consommer des crédits inutilement.

## 4. Rapport d'historique (carVertical ou autre)

| Variable | Valeur |
|---|---|
| `HISTORY_PROVIDER_NAME` | ex. `carVertical` |
| `HISTORY_REPORT_URL` | lien de commande avec `{vin}` ou `{plate}` (lien partenaire fourni par le prestataire) |

Sans configuration, chaque fiche véhicule accepte le lien d'un rapport (carVertical, HistoVec…).

## 5. Limites de la version actuelle (à traiter avant une mise en production payante)

- **Données stockées dans le navigateur** de l'appareil : pas de partage entre postes, perte si le navigateur est vidé. Export/restauration JSON disponible. Étape suivante : base de données serveur (PostgreSQL) + comptes utilisateurs.
- **Pas d'authentification** : l'adresse de l'application est accessible à quiconque la connaît.
- **Encaissements auprès de particuliers** : le logiciel joue le rôle de logiciel de caisse (obligations d'inaltérabilité, sécurisation, conservation, archivage). Les mécanismes sont en place (numérotation continue, documents scellés, avoirs, chaînage des empreintes, contrôle d'intégrité) mais ne sont pleinement opposables qu'avec un stockage serveur ; l'éditeur doit fournir une attestation individuelle de conformité ou un certificat (NF525 / LNE).
- **Facture électronique** : émission obligatoire pour les TPE/PME au 1er septembre 2027 (Factur-X via une plateforme agréée) ; le journal des ventes CSV prépare ce raccordement.
