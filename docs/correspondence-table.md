# Table de correspondance — Mécanismes 3D ↔ Raisonnement exploratoire des LLM

**Version 0.1 — 29 juillet 2026 — Document fondation du projet « Raisonnement 3D »**
*Projet indépendant de TERSE. Document vivant : les verdicts sont des hypothèses de travail, révisables par l'expérimentation.*

---

## 1. Objet et principe directeur

Ce document inventorie les mécanismes fondamentaux des moteurs 3D et évalue leur transposition aux cheminements exploratoires de raisonnement des LLM (chaînes de pensée, arbres/graphes d'hypothèses, recherche de solutions).

**Principe directeur : importer les opérateurs, pas la dimension 3.**
La puissance d'un moteur 3D ne vient pas des trois axes mais de ses opérateurs : métrique (distances), requêtes de visibilité, multi-résolution, indexation spatiale, pathfinding, simulation de flux. Ces opérateurs se généralisent à un espace de dimension quelconque. L'espace de travail naturel du raisonnement est l'espace sémantique haute dimension (embeddings) ; la 3D est le cas particulier où l'ingénierie de ces opérateurs a été poussée à son extrême.

**Distinction médium externe / espace de calcul.**
Une projection 3D reste pertinente comme *médium externe* : représentation partagée, exportable, inspectable par l'humain (le texte est une compression ~10 000 D → 1 D ; passer à 3 D démultiplie ce médium). Mais les opérateurs eux-mêmes doivent travailler en pleine dimension — la projection 3D est une vue, pas le moteur.

---

## 2. Grille de lecture

**Verdicts :**

| Verdict | Signification |
|---|---|
| **FÉCOND** | Opérateur nouveau ou sous-exploité côté raisonnement, avec prédiction testable |
| **UNIFIÉ** | Le pont existe déjà (même famille d'algorithmes) — ancrage à réutiliser tel quel |
| **ANCRÉ** | Transposition connue et déjà pratiquée — utile, nouveauté faible |
| **EXOTIQUE** | Potentiel élevé, difficulté ou incertitude élevée |
| **DÉCORATIF** | Analogie sans opérateur exploitable — gardée pour mémoire, par honnêteté |

**Faisabilité solo** (contexte : pas de labo, artefacts + API) :

- **A** = artefact JS + appels API Claude (comme le bench TERSE)
- **B** = A + embeddings via API tierce (OpenAI/Voyage) ou approximation par juge LLM
- **C** = entraînement ou accès interne au modèle requis — hors de portée solo, à suivre comme littérature

---

## 3. Table maîtresse

| # | Mécanisme 3D | Équivalent raisonnement | Verdict | Fais. |
|---|---|---|---|---|
| 1 | LOD (level of detail) | Résolution des branches ∝ valeur estimée | **FÉCOND** | A |
| 2 | Métrique & vecteurs | Distances entre branches : fusion, diversité, interpolation | **FÉCOND** | B |
| 3 | Occlusion culling | Marqueur d'occultation : expliciter ce qu'une hypothèse masque | **FÉCOND** | A |
| 4 | Raycast / ligne de vue | Sonde de faisabilité avant expansion | **FÉCOND** | A |
| 5 | Détection de collision | Détection de contradiction entre hypothèses actives | **FÉCOND** | A |
| 6 | Mécanique des fluides | Propagation de scores / exploration par flux | **EXOTIQUE** | B |
| 7 | Pathfinding / navmesh | Recherche heuristique (déjà commun) + corridors réutilisables | **UNIFIÉ** | A |
| 8 | Transparence / alpha | Superposition pondérée d'hypothèses vs engagement opaque | **ANCRÉ** | A |
| 9 | Frustum culling | Filtrage par pertinence au but | **ANCRÉ** | A |
| 10 | Hiérarchies spatiales (BVH, octree) | Clustering hiérarchique des branches, élagage par super-nœuds | **FÉCOND** | B |
| 11 | Champs de potentiel | Attracteurs (contraintes) / répulseurs (pièges) guidant l'exploration | **EXOTIQUE** | A/C |
| 12 | Caméra mobile / multi-vues | Reformulation, multi-perspectives sur branche bloquée | **ANCRÉ** | A |
| 13 | Mip-mapping | Savoir pré-résumé multi-granularité (côté contexte → TERSE) | **ANCRÉ** | B |
| 14 | Backface culling | — (redondant avec la pertinence au but) | **DÉCORATIF** | — |
| 15 | Moteur physique / tick | World models : rollouts d'imagination en espace latent | **UNIFIÉ** | C |
| 16 | Gravité (champ directionnel global) | Biais global vers le but : exploration divergente ↔ descente convergente | **FÉCOND** | A |
| 17 | *(hors 3D)* Stigmergie / phéromone | Trace persistante inter-passes : dépôt, évaporation, marque répulsive | **FÉCOND** | A |
| 18 | Angle de vue (FOV) | Largeur d'exploration, couplée à la résolution par un budget commun | **FÉCOND** | A |
| 19 | Focale (compression de perspective) | Vitesse de décroissance de la certitude avec la profondeur (horizon) | **FÉCOND** | A |
| 20 | Profondeur de champ (ouverture) | Placement libre du plan de netteté : résolution découplée de la distance | **FÉCOND** | A |
| 21 | Raytracing (transport de lumière) | Famille d'opérateurs d'échantillonnage de chemins : trace récursive, importance, réutilisation, roulette russe, bidirectionnel, débruitage | **FÉCOND** | A/B |

---

## 4. Fiches détaillées

### 4.1 — LOD (level of detail) → Résolution de raisonnement — FÉCOND (A)

**Mécanisme 3D.** La résolution d'un objet (polygones, textures) est allouée proportionnellement à son importance visuelle ; les objets lointains sont rendus en basse résolution, promus quand on s'approche. Regroupe ici perspective, distance fog et LOD, qui relèvent du même opérateur : résolution ∝ proximité/valeur.

**Transposition.** Chaque branche de raisonnement porte un niveau de résolution : R0 = esquisse en une ligne, R1 = argumentée, R2 = déroulée et vérifiée pas à pas. Un contrôleur promeut ou rétrograde les branches selon un score bon marché (modèle léger ou auto-évaluation courte). Correspond directement à l'intuition perspective ↔ probabilité : « se rapprocher » d'une hypothèse = la résoudre en détail = faire tendre sa probabilité vers 0 ou 1.

**Ancrages.** MCTS avec réseau de valeur (AlphaGo : feuilles profondes évaluées en « basse résolution » au lieu de simulations complètes) ; progressive widening ; planification coarse-to-fine ; Tree-of-Thoughts avec étape d'évaluation.

**Prédiction testable.** À budget de tokens égal, un ToT-LOD (résolution différenciée) atteint un taux de réussite ≥ à celui d'un ToT uniforme ; à taux de réussite égal, il consomme mesurablement moins de tokens.

**Note.** Candidat n°1 pour le premier harnais. Réutilise la mécanique de bench TERSE presque telle quelle.

---

### 4.2 — Métrique & vecteurs → Opérations géométriques entre branches — FÉCOND (B)

**Mécanisme 3D.** Tout objet a une position ; distances et directions permettent de comparer, regrouper, interpoler.

**Transposition.** Embeddings des branches → trois opérations qu'un arbre ne sait pas faire :
(a) **fusion** des quasi-doublons (deux branches similaires sont, dans un arbre, aussi étrangères que deux branches opposées) ;
(b) **répulsion** : forcer la diversité en pénalisant les expansions trop proches des branches existantes ;
(c) **interpolation** : le « point médian » entre deux branches = hypothèse hybride, un opérateur de croisement.

**Ancrages.** Diverse beam search ; clustering des chemins en self-consistency ; croisement évolutionnaire (FunSearch) ; échantillonnage à diversité contrôlée (DPP).

**Prédictions testables.** (a) La fusion au-delà d'un seuil de similarité réduit les tokens à couverture de solutions égale. (b) La répulsion améliore le taux de réussite sur les problèmes à solutions rares ou contre-intuitives.

**Note.** Candidat n°2. Nécessite un accès embeddings (API tierce) ou une approximation par juge LLM (« ces deux branches sont-elles équivalentes ? »).

---

### 4.3 — Occlusion culling → Marqueur d'occultation — FÉCOND (A)

**Mécanisme 3D.** Ne pas calculer ce qui est masqué par un objet opaque.

**Transposition — inversée.** En rendu, l'occlusion est une économie ; en raisonnement, c'est un *bug* : une hypothèse retenue tôt masque les alternatives situées « derrière » elle (ancrage cognitif). L'opérateur utile est donc le **marqueur d'occultation** : à chaque engagement, expliciter ce qu'il masque et conserver un pointeur vers les régions occultées, pour pouvoir y revenir en cas d'impasse (l'équivalent du « contournement » : se déplacer pour voir derrière = action d'acquisition d'information).

**Ancrages.** Observabilité partielle (POMDP, états de croyance) ; raisonnement contrefactuel ; technique du prémortem ; inférence active (agir pour réduire l'incertitude).

**Prédiction testable.** Sur des problèmes à fausse piste dominante (énoncés trompeurs, pièges classiques), l'étape « que masque cette hypothèse ? » augmente le taux de récupération après une première impasse, à budget comparable.

**Note.** Probablement la transposition la plus originale du lot — peu d'équivalent direct dans la littérature prompting.

---

### 4.4 — Raycast / ligne de vue → Sonde de faisabilité — FÉCOND (A)

**Mécanisme 3D.** Requête bon marché : « ce point est-il visible/atteignable depuis ici ? » — sans rien rendre.

**Transposition.** Avant de développer une branche (coûteux), un test court par modèle léger : « cette branche peut-elle en principe atteindre le but sans contradiction ? oui/non + raison en une ligne ». Seules les branches « visibles » sont expandées.

**Ancrages.** Forward checking (CSP) ; heuristiques admissibles de A* ; probes de faisabilité en planification.

**Prédiction testable.** La sonde réduit le nombre d'expansions mortes (branches développées puis abandonnées) à taux de réussite constant.

**Note.** Très bon rapport coût/valeur ; s'intègre naturellement au harnais LOD (le raycast est un R0 orienté but).

---

### 4.5 — Détection de collision → Détection de contradiction — FÉCOND (A)

**Mécanisme 3D.** Deux volumes ne peuvent s'interpénétrer ; le moteur le détecte en continu.

**Transposition.** Vérification par paires de la cohérence entre les hypothèses actives (au sein d'une branche, ou entre branches censées se combiner) ; élagage précoce des branches en auto-contradiction.

**Ancrages.** Propagation de contraintes (SAT/CSP) ; classifieurs d'inférence naturelle (NLI) pour détecter la contradiction entre deux énoncés.

**Prédiction testable.** La vérification par paires détecte les incohérences plus tôt que l'auto-évaluation globale de branche, et réduit les tokens gaspillés en aval.

**Note.** Bien ancré (c'est le quotidien des solveurs de contraintes) ; la nouveauté est de l'exécuter en continu sur du raisonnement en langage naturel.

---

### 4.6 — Mécanique des fluides (sans gravité) → Exploration par flux — EXOTIQUE (B)

**Mécanisme 3D.** Un fluide explore tous les canaux en parallèle ; le débit s'ajuste à la résistance ; la pression s'équilibre globalement.

**Transposition.** Deux niveaux : (a) version accessible — **propagation de scores** sur le graphe d'hypothèses (quelques itérations de diffusion) pour que la priorité d'expansion d'un nœud reflète la valeur de toute sa région, pas seulement son score local ; (b) version complète — échantillonner les chemins proportionnellement au « flux » qui les traverse.

**Ancrages.** **GFlowNets** (équipe Bengio) : l'exploration formalisée comme un flux conservé dans un DAG d'états, avec échantillonnage proportionnel à la récompense — la mécanique des fluides sans gravité, formalisée. Aussi : marches aléatoires / PageRank ; activation diffusante dans les réseaux sémantiques.

**Prédiction testable.** La priorité par score propagé bat la priorité par score local sur des espaces où la récompense est éloignée du départ (récompense « au fond d'un couloir »).

**Note importante.** L'information ne conserve rien par nature (voir §5.2) ; les GFlowNets *imposent* la conservation du flux par construction — c'est précisément leur astuce, pas une naïveté physique. La version (a) est testable en solo.

**Renvoi.** La question « avec ou sans gravité » est traitée en 4.16 : elle s'avère être le paramètre le plus discriminant du module fluide.

---

### 4.16 — Gravité → Biais directionnel global, activable — FÉCOND (A)

**Mécanisme 3D.** Un champ uniforme s'appliquant à tout le volume, indépendant du contenu de la scène ; il induit une direction privilégiée et fait s'accumuler le fluide dans les cuvettes.

**Transposition.** La réserve initiale (« la gravité n'a pas de sens dans une recherche immatérielle ») portait sur la gravité *comme matière* ; comme *champ directionnel*, elle a un sens précis et important. Deux régimes distincts :

- **Sans gravité** — le fluide diffuse isotropiquement, remplit tous les canaux, l'échantillonnage est proportionnel à la valeur : couverture, diversité, découverte de solutions multiples.
- **Avec gravité** — le flux « tombe » vers le but, converge, se concentre sur le meilleur chemin : exploitation, résolution rapide.

**Ancrage décisif.** Ce n'est pas une analogie décorative : c'est exactement la ligne de partage entre **GFlowNets** (échantillonnage proportionnel à la récompense — un fluide sans gravité, qui remplit tout le réseau) et **l'apprentissage par renforcement / la recherche gloutonne** (maximisation — un fluide sous gravité, qui s'effondre vers un unique mode). La distinction que la remarque introduit est donc la distinction fondatrice de tout un pan de la littérature. Côté A\*, la gravité est littéralement l'heuristique *h(n)* : le terme qui oriente la recherche vers le but, par opposition au coût *g(n)* déjà payé.

**Distinction avec 4.11.** Le champ de potentiel est *local et lié au contenu* (tel piège, telle contrainte) ; la gravité est *globale et uniforme* (une seule direction pour toute la scène). Les deux se cumulent sans se confondre.

**Transposition opératoire.** Un paramètre `gravité ∈ [0,1]` modulant, dans la sélection, le poids du terme « proximité au but » face au terme « valeur intrinsèque / nouveauté » de la branche. À 0 : exploration en largeur, on garde des branches éloignées mais riches. À 1 : on ne garde que ce qui descend.

**Prédiction testable.** Il n'existe pas un réglage optimal unique mais un **profil temporel** : gravité faible en début d'exploration (couvrir), forte en fin (converger). Prédiction : une gravité croissante au fil des étapes bat une gravité constante, quelle que soit sa valeur.

**Pathologie attendue.** Sous forte gravité, le flux s'accumule dans les cuvettes — les minima locaux de 4.11, la fixation. La gravité activable est donc aussi le bouton de réglage du compromis exploration/exploitation, exprimé physiquement.

**Note.** Bouton peu coûteux, très informatif : il transforme un choix implicite (toute politique de sélection a une gravité, tacite) en paramètre mesurable.

---

### 4.17 — *(hors moteurs 3D)* Stigmergie / phéromone → Trace persistante inter-passes — FÉCOND (A)

**Mécanisme d'origine.** Non issu de la 3D mais des colonies de fourmis : coordination indirecte par marques déposées dans l'environnement (ACO, Dorigo 1992). Intégré ici parce qu'il apporte la dimension que toute la table ignore — le **temps**.

**Transposition.** Un scalaire persistant par branche, mis à jour entre les passes : **dépôt** (une branche ayant mené près du but est renforcée), **évaporation** (décroissance temporelle), **marque répulsive** (signal « ne pas réessayer », à l'image des fourmis Pharaon qui balisent les impasses).

**Complémentarité, pas concurrence.** Le LOD est un mécanisme *spatial intra-passe* (où allouer la résolution maintenant) ; la phéromone est une mémoire *temporelle inter-passes* (que retenir d'une tentative pour la suivante). Les deux axes sont orthogonaux et cumulables.

**Points saillants.** (a) La phéromone *répulsive* est le même opérateur que le marqueur d'occultation (4.3) sous un autre nom — convergence indépendante qui renforce les deux. (b) L'**évaporation** est réellement nouvelle : ni le MCTS ni les arbres de pensée n'oublient jamais, alors que se désengager d'une piste devenue mauvaise après nouvelle information est un besoin réel.

**Limite structurelle à respecter.** Chez la fourmi, marcher est quasi gratuit et le graphe préexiste ; ici chaque arête coûte des tokens et le graphe est engendré au fur et à mesure. ACO suppose des millions de tirages, nous en avons quelques dizaines — la phéromone positive classique n'apporterait donc pas grand-chose de plus que les compteurs de visite d'un MCTS.

**Prédiction testable.** La variante la moins chère et la plus originale est la **répulsion seule, sans dépôt positif** : sur des instances rejouées ou des familles de problèmes proches, elle devrait réduire les expansions mortes sans coût de génération supplémentaire.

---

### 4.18 — Optique de la caméra → Le triptyque de réglage de l'exploration — FÉCOND (A)

**Statut particulier.** Contrairement à 4.16 et 4.17, ces trois opérateurs ne sont pas des modules à ajouter : ils sont **déjà présents dans le harnais v0.1, sans nom**. Les nommer rend légitimes et mesurables des choix aujourd'hui implicites — et fait apparaître un couplage qui, lui, était invisible.

#### 4.18.a — Angle de vue (FOV) → largeur d'exploration

En rendu, le budget de pixels est fixe : élargir le champ, c'est répartir les mêmes pixels sur plus d'objets — chacun devient moins net. **Le FOV et le LOD ne sont donc pas indépendants : ils se partagent un budget commun.** C'est la traduction optique de l'anti-correspondance 5.2 (le budget de tokens comme seule loi de conservation) : à budget fixé, largeur et profondeur d'évaluation sont inversement couplées.

Dans le harnais, le FOV *est* le couple (b, k) des préréglages. Le nommer rend explicite ce que les préréglages Éco / Standard / Large font réellement : ils règlent une focale, pas seulement une dépense.

**Ancrage.** Largeur de beam search ; progressive widening. **Prédiction testable.** Il existe un optimum non trivial : à budget fixé, ni le grand angle extrême (tout voir flou) ni le champ étroit (une branche vérifiée à fond) ne gagnent — la courbe réussite = f(FOV) est en cloche, et son sommet devrait se déplacer vers le grand angle quand la difficulté augmente.

#### 4.18.b — Focale → horizon d'évaluation

La focale apporte ce que le FOV seul ne donne pas : la **compression de perspective**. Un téléobjectif aplatit la profondeur (proche et lointain à échelle comparable) ; un grand angle l'exagère (le lointain s'effondre très vite).

Transposé : c'est la **vitesse de décroissance de la certitude avec la profondeur** — combien on pondère les conséquences éloignées d'une branche par rapport à son état immédiat. Focale longue = horizon large, on évalue une branche sur ce qu'elle promet loin. Focale courte = myopie assumée, seul l'état immédiat compte.

**Ancrage direct.** C'est le facteur d'actualisation γ de l'apprentissage par renforcement, et la profondeur d'horizon en planification. **Prédiction testable.** Les problèmes à récompense éloignée (l'exemple du couloir en 4.6) exigent une focale longue ; les problèmes à progression locale vérifiable tolèrent une focale courte et coûtent moins cher. Un mauvais appariement focale/problème devrait être un mode d'échec identifiable dans les traces.

#### 4.18.c — Profondeur de champ → plan de netteté déplaçable

C'est le plus intéressant des trois, parce qu'il **corrige une limite du LOD**. En 4.1, la résolution est liée à la distance de façon monotone : le proche est net, le lointain flou. L'ouverture optique casse ce lien : elle place un **plan de netteté à la distance choisie**, laissant flou ce qui est devant *et* derrière.

Transposé : rien n'oblige à consacrer la haute résolution à la frontière d'exploration. Sur beaucoup de problèmes, le nœud critique est **au milieu de la chaîne** — l'étape charnière dont tout dépend — pendant que le début est trivial et la fin mécanique. Une politique à plan de netteté déplaçable alloue le R2 à l'étape la plus incertaine, pas à la plus récente.

Dans le harnais v0.1, la politique de promotion actuelle est une profondeur de champ dégénérée : plan de netteté toujours collé à la frontière. La variante se teste en modifiant un seul hook (`select`), à coût de tokens identique.

**Ancrages.** Allocation de calcul par incertitude ; ré-examen ciblé plutôt que déroulé linéaire ; en photographie, le *rack focus* — déplacer la netteté d'un plan à l'autre — est l'équivalent d'un retour délibéré sur une étape antérieure jugée fragile.

**Prédiction testable.** Sur des problèmes à étape charnière identifiable, la netteté placée au point de plus forte incertitude bat la netteté à la frontière, à budget strictement égal (c'est une réallocation, pas une dépense).

---

### 4.7 — Pathfinding / navmesh → Recherche heuristique + corridors réutilisables — UNIFIÉ (A)

**Mécanisme 3D.** A* sur un graphe de navigation ; le navmesh précalcule les régions traversables.

**Transposition.** Le pont existe déjà : le pathfinding des moteurs de jeu *est* de la recherche arborescente heuristique — même famille d'algorithmes que l'exploration de raisonnement. La partie neuve est le **navmesh de raisonnement** : des corridors réutilisables entre problèmes (sous-preuves mémoïsées, embranchements codifiés et rappelables — rejoint directement l'idée de codification normée des branches prévue pour TERSE v2).

**Ancrages.** Mémoïsation de sous-buts ; récupération de traces de raisonnement réussies ; bibliothèques de tactiques (assistants de preuve).

**Prédiction testable.** Sur une famille de problèmes similaires, la réutilisation de corridors codifiés réduit les tokens au fil des instances.

---

### 4.8 — Transparence / alpha blending → Superposition pondérée — ANCRÉ (A)

**Mécanisme 3D.** Composer plusieurs surfaces semi-transparentes au lieu d'un rendu opaque unique.

**Transposition.** Maintenir plusieurs hypothèses pondérées au lieu de s'engager de façon opaque ; trancher par vote/mélange en fin de parcours plutôt que par élagage dur en cours de route.

**Ancrages.** Self-consistency (échantillonner plusieurs chemins et voter) ; COCONUT (raisonnement en vecteurs latents : superposition de branches avant réduction) ; moyennage bayésien.

**Prédiction testable.** Le mélange pondéré bat l'élagage dur quand l'évaluateur intermédiaire est bruité.

**Note.** Solide mais déjà largement exploité par la littérature — à utiliser, pas à réinventer.

---

### 4.9 — Frustum culling → Filtrage par pertinence au but — ANCRÉ (A)

**Mécanisme 3D.** Ne rien traiter hors du champ de la caméra.

**Transposition.** La portée du but comme frustum : ne pas expandre les hypothèses hors du périmètre de l'objectif courant. **Ancrages :** largeur de beam search, filtrage par pertinence. Nouveauté faible ; utile comme hygiène de base du harnais.

---

### 4.10 — Hiérarchies spatiales (BVH, octree) → Abstraction hiérarchique des branches — FÉCOND (B)

**Mécanisme 3D.** Indexation de la scène en volumes englobants pour des requêtes en O(log n) : on teste d'abord la boîte, on ne descend que si nécessaire.

**Transposition.** Regrouper les branches en super-nœuds (clusters sémantiques) ; évaluer et élaguer d'abord au niveau du cluster (« toute cette famille d'approches est-elle viable ? »), ne descendre aux branches individuelles que si le cluster survit.

**Ancrages.** Planification hiérarchique (HTN) ; abstraction en résolution de problèmes (ABSTRIPS) ; côté contexte, résumé récursif type RAPTOR.

**Prédiction testable.** L'élagage au niveau cluster réduit le nombre d'évaluations sans perdre de solutions (le taux de faux élagages reste sous un seuil fixé).

---

### 4.11 — Champs de potentiel → Attracteurs et répulseurs déclarés — EXOTIQUE (A/C)

**Mécanisme 3D/robotique.** Le but émet un potentiel attractif, les obstacles un potentiel répulsif ; la trajectoire suit le gradient.

**Transposition.** Version décodage (C) : guider la génération par gradients de valeur — hors de portée solo (accès aux logits). Version prompt (A) : **attracteurs et répulseurs déclarés** — contraintes à satisfaire et pièges connus, rappelés à chaque expansion comme champ de forces textuel.

**Ancrages.** Navigation par champs de potentiel (robotique classique) ; classifier guidance (modèles de diffusion).

**Prédiction testable (version A).** Le rappel systématique du champ réduit la dérive hors contraintes sur les explorations longues.

**Note.** Pathologie connue des champs de potentiel : les minima locaux (le robot coincé dans un coin). Équivalent raisonnement : la fixation. À surveiller comme mode d'échec, et à croiser avec le marqueur d'occultation (4.3) comme antidote.

---

### 4.12 — Caméra mobile / multi-vues → Reformulation et multi-perspectives — ANCRÉ (A)

**Mécanisme 3D.** Déplacer la caméra change ce qui est visible et occulté.

**Transposition.** Sur branche bloquée : reformuler le problème (déplacer la caméra) ou instancier plusieurs points de vue (multi-agents, personas contradictoires). **Ancrages :** step-back prompting, débat multi-agents. Peu coûteux, nouveauté faible — mais attention à la limite §5.4 : en raisonnement, changer de point de vue change la scène elle-même.

---

### 4.13 — Mip-mapping → Savoir pré-résumé multi-granularité — ANCRÉ (B)

**Mécanisme 3D.** Textures précalculées à plusieurs résolutions, chargées selon la distance.

**Transposition.** Connaissances pré-résumées à plusieurs granularités, chargées selon la « distance » au sujet courant. Relève du *contexte* plus que de l'exploration → à verser au dossier TERSE (et rejoint l'idée du lexique augmenté). **Ancrage :** résumé hiérarchique récursif (RAPTOR).

---

### 4.14 — Backface culling — DÉCORATIF

Ne pas rendre les faces orientées dos à la caméra. Aucun opérateur distinct de la pertinence au but (4.9) n'a été identifié. Conservé pour mémoire, par honnêteté d'inventaire.

---

### 4.15 — Moteur physique / tick de simulation → World models — UNIFIÉ (C)

**Mécanisme 3D.** Faire avancer l'état du monde d'un pas de temps selon des lois.

**Transposition.** C'est le programme des **world models** : le modèle « imagine » des rollouts dans un espace latent appris (Dreamer, Genie, JEPA) — planifier en naviguant une scène intérieure plutôt qu'en parcourant un arbre textuel. Le pont majeur au niveau des laboratoires, hors de portée solo (entraînement requis). À suivre comme littérature de référence : c'est la validation externe de toute la piste.

---

### 4.19 — Raytracing → Échantillonnage de chemins — FÉCOND (A/B)

**Distinction préalable.** Le raycast (4.4) est *une* requête de visibilité : un rayon, une réponse. Le raytracing moderne (path tracing) est un *transport récursif* : les rayons rebondissent, engendrent des rayons secondaires, et l'image finale est une intégrale de Monte-Carlo sur l'espace des chemins de lumière. Transposé : le raycast est une sonde ; le raytracing est une stratégie complète d'échantillonnage de chemins d'exploration. Ses progrès récents (RT cores, ReSTIR, débruitage neural) se décomposent en opérateurs distincts :

**4.19.a — Trace récursive (rebonds)** → sonde à rebonds : suivre une ligne sur 2-3 coups à bas coût avant de juger, au lieu d'évaluer l'état statiquement. *Ancrage :* les rollouts de MCTS. Le R2 du banc en est l'embryon (il « déroule » déjà) ; généralisation naturelle en sonde multi-rebonds. FÉCOND (A).

**4.19.b — Échantillonnage par importance** → proposer les opérations proportionnellement à leur contribution attendue, et ré-échantillonner explicitement les directions sous-couvertes. *Ancrage :* importance sampling Monte-Carlo. C'est la réponse théorique directe au mur constaté aux runs 06-07 : le prior du générateur n'émet jamais le coup rare, quelle que soit la permission donnée. FÉCOND (A/B).

**4.19.c — ReSTIR (réutilisation spatio-temporelle des échantillons)** → réutiliser les bons candidats entre états voisins (spatial) et entre passes (temporel). *Convergence remarquable :* c'est la stigmergie (4.17) appliquée aux rayons — deux domaines indépendants ont inventé le même opérateur, ce qui renforce les deux fiches. FÉCOND (B), à traiter avec S2.

**4.19.d — Roulette russe** → terminaison stochastique non biaisée : tuer une branche avec une probabilité inversement proportionnelle à son score, au lieu d'un top-k déterministe. *Ancrage :* la roulette russe du path tracing, qui garantit un estimateur non biaisé malgré la terminaison anticipée. Raffinement peu coûteux de `select()`. FÉCOND (A).

**4.19.e — Bidirectionnel (photon mapping, BDPT)** → tracer depuis la source *et* depuis la caméra, connecter les demi-chemins au milieu. Transposé : chercher depuis l'état initial *et* à rebours depuis le but (pour Game of 24 : factoriser 24 — 3×8, 4×6, 48/2, 6/(1/4)… — puis tenter la jonction avec l'avant). *Ancrage :* recherche bidirectionnelle classique, chaînage arrière. Candidat sérieux pour un bras S4 ; probablement le plus prometteur de la famille. FÉCOND (A).

**4.19.f — Débruitage** → accepter peu d'échantillons bruités et reconstruire le signal : agréger plusieurs verdicts bon marché en un score stable. *Ancrage :* débruitage neural du rendu ; côté raisonnement, self-consistency (4.8). Répond directement à l'instabilité d'évaluateur observée au run 07 ([3, 8, 8/3] noté « sûr » puis 0 d'un run à l'autre). ANCRÉ (A).

**Note d'ensemble.** Le raytracing n'est donc pas « le raycast en mieux » : c'est le passage d'une requête ponctuelle à une théorie de l'échantillonnage des chemins — la partie de la 3D qui parle le plus directement aux limites actuelles du banc.

---

## 5. Anti-correspondances — où l'analogie casse

Quatre points de rupture, à garder en tête pour ne pas sur-transposer.

**5.1 — Euclidien 3D vs sémantique haute dimension.** L'espace des hypothèses n'est ni euclidien ni tridimensionnel : similarités cosinus, quasi-métrique, phénomènes de haute dimension (tout est loin de tout). Toute projection en 3D est avec perte, au même titre qu'une visualisation UMAP. Conséquence : la 3D est un médium d'affichage et de partage, jamais l'espace de calcul.

**5.2 — Pas de lois de conservation.** La physique conserve masse et énergie ; l'information, rien : une branche peut en engendrer mille sans coût de « matière ». Les analogies physiques ne valent que si la conservation est imposée par l'algorithme (le flux des GFlowNets) ou remplacée par une contrainte externe — le **budget de tokens comme loi de conservation effective** est d'ailleurs une reformulation utile de tout le projet : allouer une quantité conservée (le calcul) dans un espace qui, lui, ne conserve rien.

**5.3 — La scène préexiste, l'espace d'hypothèses non.** En 3D, la géométrie existe avant le rendu ; en raisonnement, l'espace se construit en l'explorant (générer une branche coûte, pas seulement l'évaluer). Conséquence : les précalculs (BVH, navmesh) ne se rentabilisent que s'ils sont réutilisés entre problèmes ou entre sessions.

**5.4 — La caméra n'altère pas la scène.** En 3D, déplacer la caméra ne change pas la géométrie. En raisonnement, le point de vue (le prompt, le cadrage) conditionne la génération elle-même : observer modifie l'objet. Les analogies de « vue » doivent intégrer cette rétroaction.

---

## 6. Priorisation expérimentale

**Top 3 pour le premier cycle** (critères : verdict FÉCOND, faisabilité A/B, originalité) :

1. **LOD de raisonnement** (4.1, fais. A) — le plus direct, réutilise la mécanique de bench existante ; intégrer la **sonde raycast** (4.4) comme niveau R0 orienté but.
2. **Métrique inter-branches** (4.2, fais. B) — fusion et répulsion, les opérations que l'arbre ne sait pas faire.
3. **Marqueur d'occultation** (4.3, fais. A) — le plus original ; testable sur des problèmes à fausse piste.

**Terrain de jeu proposé** (étape 2 du plan) : *Game of 24* en banc principal — branchement réel, réussite binaire vérifiable par script, comparabilité directe avec la littérature Tree-of-Thoughts — complété par de petits problèmes de planification (type BlocksWorld réduit) pour la généralisation.

**Métriques** : taux de réussite ; tokens totaux ; nombre d'expansions mortes (branches développées puis abandonnées) ; pour l'occlusion, taux de récupération après première impasse.

**Versées au cycle 2** (arbitrage du 30 juillet) : la **gravité activable** (4.16) — bouton peu coûteux mais qui n'a de sens qu'une fois un mécanisme de sélection validé — et le bras **S2 stigmergique** (4.17), qui exige une persistance inter-passes absente du harnais v0.1. Aucune des deux ne remet en cause l'architecture : ce sont respectivement un paramètre et un module enfichable.

**Intégré au cycle 1** (arbitrage du 31 juillet) : l'**optique de caméra** (4.18), parce qu'elle ne s'ajoute pas — elle nomme des réglages déjà présents. Le FOV devient le nom du couple (b, k) ; la focale, celui de la profondeur d'horizon d'évaluation ; et la profondeur de champ ouvre une variante **S1c** — plan de netteté placé au point de plus forte incertitude plutôt qu'à la frontière — testable à budget strictement égal, puisque c'est une réallocation et non une dépense supplémentaire.

---

## 7. Suites immédiates

1. Valider ou amender les verdicts de la table maîtresse (§3).
2. Trancher le terrain de jeu (§6).
3. Spécifier le harnais v0.1 : architecture identique au bench TERSE (artefact JS + API), bras contrôle = ToT uniforme, bras test = LOD + raycast.
