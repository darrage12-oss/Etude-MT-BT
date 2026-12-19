# Études Lignes MT · BT — PRO

Application web professionnelle de **gestion d'affaires, études et chiffrage des réseaux Moyenne Tension (MT) / Basse Tension (BT)**, reprenant l'intégralité des fonctionnalités de l'original :

**SRM Tanger-Tétouan-Al Hoceima · Direction Provinciale d'Ouezzane**
Préparateur de l'application : **A. DARRAGE**

![Aperçu](docs/screenshot.png)

---

## Fonctionnalités

### 📂 Gestion des affaires (portail principal)
- Liste et sélection des affaires (filtrage par année, mois d'étude, signature, statut, recherche rapide)
- Tri par ordre n° affaire (plus récent, plus vieille, alphabétique)
- Regroupement par mois / année
- Indicateurs de signature (vert / bleu / rouge selon la Prestation TTC)
- Statuts : « En étude » / « En clôture »
- Création d'une nouvelle affaire vierge, via un bordereau existant ou un import PDF

### 📋 Étude de l'affaire (onglets)
1. **Affaire** — informations complètes : agent chargé, n° affaire, n° demande, dates, client, objet, commune, province, type de poste, puissance, longueur, structure du projet & des réseaux, origin/autoroute, suivi financier
2. **Piquetage** — levé de profil MT, calcul de longueur, structure des réseaux et natures des câbles
3. **Bordereau** — série des prix MT/BT avec mise à jour automatique après le levé, numérotation auto des prix, import/export, import Bordereau PDF
4. **Prestations** — barème de prestations (raccordement MT/BT, pieutage, etc.), affectation des prestations par voie (MT / BT / PT)
5. **Documents** — génération et téléchargement des documents officiels :
   - Lettre de demande / devis (2 pages, conforme au PDF officiel)
   - Rapport d'étude (PDF haute qualité)
   - Feuille de piquetage (PDF)
   - Bordereau de prix détaillé (PDF)
   - Chiffrage après récolement (PDF)
   - Dossier complet (archive ZIP/WinRAR — 8 PDF séparés)
6. **Catalogue** — gestion du catalogue des prix MT/BT/PT (ajout, modification, suppression, tri par code, calcul automatique, statistiques)
7. **Chiffrage** — évaluation financière complète avec total TTC, prestation TTC, global TTC, montant en toutes lettres (dirhams)

### 🎨 Interface & thème
- 4 thèmes visuels : Émeraude PRO, Bleu Royal PRO, Ardoise PRO, Bordeaux PRO
- 4 langues d'affichage d'interface (FR, et bascule de thème) — l'interface est entièrement en français
- Mise en page responsive (desktop compact)
- Bannière officielle SRM-TTA / DPO Ouezzane avec logo embarqué

### 💾 Données & portabilité
- Stockage local (localStorage) — toutes les affaires sont conservées dans le navigateur
- Sauvegarde / restauration : export d'une affaire (.json), export de toutes les affaires, import JSON
- Import d'un Bordereau existant (PDF, via pdf.js) en nouvelle affaire
- Téléchargement de l'affaire active (.json)

### 📄 Génération de documents imprimables / PDF
- Génération PDF haute qualité (jsPDF + html2canvas) — Rapport d'étude, Bordereau, Feuille d'attachement, Lettre client, Chiffrage après récolement, etc.
- Impression directe avec mise en page A4 dédiée
- Archive ZIP (JSZip) regroupant 8 PDF séparés

---

## Structure du projet

```
etherapps-lignes-mt-bt/
├── index.html                  ← point d'entrée (structure de l'interface)
├── assets/
│   ├── css/
│   │   └── main.css            ← styles complets (thèmes, layout, impression A4)
│   ├── js/
│   │   ├── app.js              ← logique applicative complète (~15 600 lignes)
│   │   │                        · catalogue des prix MT/BT/PT
│   │   │                        · gestion des affaires (CRUD, tri, filtre)
│   │   │                        · bordereau, prestations, chiffrage, documents
│   │   │                        · génération PDF (jsPDF) et ZIP (JSZip)
│   │   │                        · import PDF (pdf.js)
│   │   └── vendor/             ← bibliothèques externes (locales, hors-ligne)
│   │       ├── xlsx.full.min.js      (SheetJS — export Excel)
│   │       ├── jszip.min.js          (JSZip — archives ZIP)
│   │       ├── html2canvas.min.js    (capture HTML → canvas)
│   │       ├── jspdf.umd.min.js      (jsPDF — génération PDF)
│   │       ├── pdf.min.js            (PDF.js — import de bordereaux)
│   │       └── pdf.worker.min.js     (worker PDF.js)
├── docs/
│   └── screenshot.png          ← aperçu de l'application
└── README.md
```

> La logique applicative (`assets/js/app.js`) est reprise telle quelle de l'original : un seul fichier JavaScript pour garantir la fidélité fonctionnelle. Les bibliothèques tierces sont **embarquées localement** pour que l'application fonctionne sans connexion internet.

---

## Démarrage

L'application est **100 % statique** — aucun serveur ni build requis :

### Option 1 — Ouvrir directement
Double-cliquez sur `index.html` (fonctionne dans Chrome, Edge, Firefox, Safari).

### Option 2 — Serveur local (recommandé)
```bash
cd etudes-lignes-mt-bt
python3 -m http.server 8080
# puis ouvrir http://localhost:8080
```

### Option 3 — Prévisualisation en direct
Le portail prototype est disponible en live via le serveur de prévisualisation (voir l'aperçu « Études Lignes MT-BT PRO »).

---

## Technologies

| Composant | Technologie |
|---|---|
| Structure | HTML5 + CSS3 (variables CSS, thèmes) |
| Logique | JavaScript vanilla (ES2020) |
| Export Excel | SheetJS (xlsx 0.18.5) — embarqué |
| Archives ZIP | JSZip 3.10.1 — embarqué |
| PDF | jsPDF 2.5.1 + html2canvas 1.4.1 — embarqués |
| Import PDF | PDF.js 3.11.174 — embarqué |
| Polices | Barlow Condensed · IBM Plex Sans · IBM Plex Mono (Google Fonts, avec repli de polices système) |

---

## Notes

- Les données (affaires, catalogue) sont stockées dans le `localStorage` du navigateur courant. Pour conserver plusieurs affaires, utilisez **Sauvegarder (.json)** / **Tout exporter (.json)** du menu « ⋯ Plus ».
- Les polices Google Fonts sont chargées depuis `fonts.googleapis.com` ; hors connexion, l'application retombe sur des polices système équivalentes.
- Pour changer le thème, utilisez le sélecteur « 🎨 Thème » dans le menu « ⋯ Plus » (l'application conserve le thème choisi).
- Le worker PDF.js est chargé depuis `assets/js/vendor/pdf.worker.min.js` (chemin relatif via `document.baseURI`) — l'import de bordereaux PDF fonctionne hors-ligne.

---

Préparateur de l'application : **A. DARRAGE**
SRM Tanger-Tétouan-Al Hoceima · Direction Provinciale d'Ouezzane
