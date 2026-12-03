# NEXUS MOTOR

Logiciel de gestion pour garages indépendants, en marque blanche. Édité par MP Nexus.

Modules : atelier (ordres de réparation, étapes, tâches), planning par jour et par mécanicien, devis / factures / avoirs (numérotation continue, documents scellés, encaissements, impression PDF), clients, fiches véhicules (identification par plaque, échéances CT et révision, carnet d'entretien, HistoVec et rapport d'historique), stock et forfaits, relances et messages (SMS / e-mail), pilotage, paramètres de marque blanche.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # règles métier (calculs, numérotation, intégrité)
npm run build
```

Personnalisation, connecteurs et limites : voir [PERSONNALISATION.md](PERSONNALISATION.md). Variables : [.env.example](.env.example).
