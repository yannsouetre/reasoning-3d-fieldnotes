# Spécification — Harnais expérimental « Banc 3D-Raisonnement » v0.1

**29 juillet 2026 — Étape 3 du plan. S'appuie sur la table de correspondance v0.1.**

---

## 0. Réorientation actée

Contrairement à TERSE, l'objectif n'est **pas l'économie de tokens** mais la **démultiplication des capacités de raisonnement**. Conséquences directes sur la spec :

- Le budget de tokens devient une *contrainte d'équité* entre les bras (même budget pour tous), pas une métrique de victoire.
- La métrique primaire est la **capacité** : taux de réussite, en particulier sur les instances difficiles, et l'*uplift* (ce que la stratégie résout que le contrôle ne résout pas).
- Les gains d'efficience restent mesurés, mais en secondaire.

## 1. Décision d'architecture : pas de reprise de codebases

Point levé à juste titre : reprendre les codes ouverts de chaque item (repo Tree-of-Thoughts, GFlowNets, solveurs CSP…) produirait un monstre à adapter en profondeur. Décision inverse :

**Les repos de recherche sont des ancrages de lecture, pas des dépendances.** Chaque opérateur de la table se réimplémente au niveau *orchestration + prompts* — quelques dizaines de lignes par stratégie, pas des milliers. La lourdeur des codebases originales vient de leurs stacks d'entraînement (PyTorch, GPU), dont nous n'avons pas besoin : nos « modèles de valeur » sont des appels LLM courts, nos « embeddings » une API ou un juge-équivalence.

L'intuition du fichier cloisonné en sections est retenue, sous une forme plus propre :

> **Noyau + modules de stratégie enfichables.** Un noyau de banc générique, et un fichier/section par stratégie respectant un contrat commun. Seule la stratégie testée est chargée.

## 2. Architecture

**Support :** artefact React + API Claude (même famille que le bench TERSE). Tout tourne dans le navigateur ; traces exportables en JSON.

### 2.1 Le noyau (invariant entre stratégies)

- Chargement du jeu d'instances, stratification par difficulté.
- Boucle d'exploration générique (ci-dessous), agnostique de la stratégie.
- Comptabilité : tokens entrée/sortie par appel, par branche, par instance.
- Vérificateur automatique de solution (spécifique au terrain de jeu, cf. §4).
- Journal d'événements complet (§6) + export.
- Tableau de bord : progression, réussite par bras, comparaison appariée.

### 2.2 Le contrat de stratégie

Chaque stratégie implémente tout ou partie des hooks suivants ; le noyau fournit des défauts neutres pour les hooks absents :

| Hook | Rôle | Correspondance table |
|---|---|---|
| `init(instance)` | État initial, frontière = racine | — |
| `propose(branche, n)` | Générer n candidats (appel LLM) | expansion |
| `probe(candidat)` | Test faisabilité oui/non bon marché | 4.4 raycast |
| `evaluate(candidats, résolution)` | Scorer à résolution R0/R1/R2 | 4.1 LOD |
| `select(frontière)` | Choisir : expandre / promouvoir / rétrograder / élaguer | 4.1 LOD |
| `merge(frontière)` / `diversify(frontière)` | Fusion des proches, répulsion | 4.2 métrique (cycle 2) |
| `occlusion(branche_retenue)` | Expliciter ce que masque un engagement, pointeurs de retour | 4.3 (cycle 2) |
| `terminate(état)` | Solution trouvée / budget épuisé | — |

Ce contrat couvre les cinq mécanismes FÉCOND de la table ; les cycles suivants sont des modules, pas des refontes.

### 2.3 Modules du cycle 1

- **S0 — Contrôle : ToT uniforme.** Fidèle au protocole Tree-of-Thoughts : à chaque étape, proposer b candidats par branche, tous évalués avec le même soin (jugement type « sûr / plausible / impossible »), conserver les k meilleurs, profondeur fixe.
- **S1 — LOD.** Trois résolutions :
  - **R0 (esquisse)** : proposition en une ligne, non justifiée — coût minimal, frontière large.
  - **R1 (argumentée)** : proposition + évaluation courte.
  - **R2 (vérifiée)** : déroulé pas à pas, calculs explicités et contrôlés.
  - Politique : éventail large en R0 → promotion en R1 des p meilleurs au score bon marché → promotion en R2 de la tête seulement ; rétrogradation possible si le score chute. Budget total identique à S0.
- **S1b — LOD + raycast.** S1 plus sonde de faisabilité orientée but avant toute promotion (pour Game of 24 : « les nombres restants peuvent-ils encore produire 24 ? oui/non »). Les branches « sans ligne de vue » ne sont jamais promues.

### 2.4 Paramètres communs (fixés par bras, identiques sauf mention)

Modèle (claude-sonnet-4-6 dans l'artefact), température, largeur de proposition b, largeur de sélection k, profondeur max, **budget max de tokens par instance** (le paramètre d'équité central).

**Vocabulaire optique (cf. table 4.18).** Les paramètres reçoivent leurs noms de caméra, ce qui rend leur couplage lisible :
- **FOV** = le couple (b, k). Élargir le champ répartit le même budget sur plus de branches, donc les rend moins nettes — FOV et LOD partagent un budget, ils ne se règlent pas indépendamment.
- **Focale** = la profondeur d'horizon dans les prompts d'évaluation (juger une branche sur son état immédiat vs sur ce qu'elle promet plusieurs coups plus loin).
- **Profondeur de champ** = la politique de promotion. Le v0.1 est un cas dégénéré : plan de netteté toujours collé à la frontière.

**Variante S1c — netteté déplaçable.** Identique à S1, mais le R2 est attribué à la branche de plus forte *incertitude* (score intermédiaire, ni éliminée ni sûre) plutôt qu'à la mieux classée. Un seul hook modifié (`select`), budget strictement identique — c'est une réallocation, pas une dépense. À lancer en même temps que S1, sur les mêmes instances.

## 3. Protocole expérimental

- Chaque instance passe dans **tous les bras** (comparaison appariée, même logique que le protocole TERSE).
- Ordre des instances aléatoire mais identique entre bras ; graine notée.
- Un run = {jeu d'instances, paramètres, version des prompts} figés et journalisés — reproductibilité.
- Analyse appariée : test de McNemar sur les paires (réussite S1 vs S0 par instance), seuil p < 0,05.

## 4. Terrain de jeu du cycle 1 : Game of 24

**Règle :** 4 nombres, atteindre 24 avec + − × ÷ (chaque nombre utilisé une fois).

**Pourquoi :** branchement réel, réussite binaire vérifiable par script (parser + évaluation de l'expression, contrôle de l'usage des nombres), et banc de référence du papier Tree-of-Thoughts — comparabilité directe avec la littérature.

**Jeu d'instances :** puzzles de la liste canonique classée par difficulté (taux de réussite humain), stratifiés en facile / moyen / difficile, avec **surreprésentation des difficiles** — c'est là que se mesure une capacité démultipliée, pas sur ce que le contrôle réussit déjà. Volume cible : 60–100 instances par run (arbitrage coût API à faire au moment de l'implémentation).

**Extension prévue (cycle 1b) :** petits problèmes de planification (type BlocksWorld réduit, vérificateur par simulation) pour tester la généralisation hors arithmétique.

## 5. Métriques

**Primaires (capacité) :**
- Taux de réussite global et **par strate de difficulté**.
- **Uplift apparié** : instances résolues par S1/S1b et échouées par S0 — et l'inverse (le tableau à double entrée du McNemar est lui-même la donnée la plus parlante).

**Secondaires (efficience et diagnostic) :**
- Tokens par instance ; expansions mortes (branches développées puis abandonnées) ; profondeur atteinte ; pour S1b, taux de véto de la sonde et taux de faux vétos (branches tuées qui menaient à une solution — mesurable a posteriori sur les instances dont la solution est connue).

## 6. Journalisation

Trace JSON par instance, liste d'événements :

```json
{ "etape": 2, "branche": "b7", "parent": "b3", "resolution": "R1",
  "contenu": "…", "score": 0.62, "decision": "promue_R2",
  "tokens_in": 180, "tokens_out": 45 }
```

Cette trace est un investissement au-delà du cycle 1 : elle constitue le graphe d'hypothèses brut sur lequel les modules du cycle 2 (métrique, occlusion) et le module flux (propagation de scores) opéreront — et, plus tard, le matériau d'un éventuel médium externe 3D (affichage, jamais espace de calcul, cf. anti-correspondance 5.1).

## 7. Critères de décision du cycle 1

- **Validé** si S1 ou S1b bat S0 sur la strate difficile avec McNemar p < 0,05, ou uplift net clair à budget égal.
- **Diagnostic avant abandon** si échec, dans l'ordre : (1) le score R0 est-il assez fiable pour guider les promotions ? (mesurer sa corrélation avec la réussite finale) ; (2) la promotion arrive-t-elle trop tard ? (3) le budget est-il trop serré pour que la largeur R0 paie ?
- Les paramètres (b, k, p, seuils de promotion) sont des boutons d'itération, pas des remises en cause de l'architecture.

## 8. Cycle 2 (esquisse, pour mémoire)

- **Module métrique (4.2)** : fusion/répulsion sur la frontière — embeddings via API tierce ou juge-équivalence LLM (« ces deux branches sont-elles la même idée ? »).
- **Module occlusion (4.3)** : nécessite un banc différent — problèmes à fausse piste dominante (énoncés trompeurs, à constituer) ; métrique = taux de récupération après première impasse.
- **Module flux (4.6a)** : propagation de scores sur le graphe des traces du cycle 1 — d'où l'importance du format §6.
- **Paramètre gravité (4.16)** : coefficient `gravité ∈ [0,1]` pondérant, dans `select()`, le terme « proximité au but » face au terme « valeur / nouveauté ». Se greffe sur le hook existant, sans modification du noyau. Test principal : profil croissant vs constant.
- **Bras S2 stigmergique (4.17)** : nécessite une extension du noyau — une **mémoire persistante inter-passes** (table branche → scalaire, avec dépôt, évaporation, marque répulsive), et un protocole de rejeu (mêmes instances passées plusieurs fois, ou familles d'instances voisines). C'est la seule addition du cycle 2 qui touche au noyau ; la trace JSON du §6 en est déjà le support naturel. Variante prioritaire : **répulsion seule, sans dépôt positif**.
- **Famille raytracing (4.19, ajoutée le 2 août)** : quatre candidats issus du transport de lumière, sans modification du banc en cours. (a) **S4 bidirectionnel** — chaînage arrière depuis le but (factorisations de 24) + jonction avec l'avant ; le plus prometteur, un bras à part entière. (b) **Sonde à rebonds** — généralisation du R2 en mini-rollout de 2-3 coups. (c) **Roulette russe** — terminaison stochastique non biaisée dans `select()`, raffinement à coût nul. (d) **Débruitage** — agréger plusieurs verdicts bon marché pour stabiliser l'évaluateur (réponse à l'instabilité constatée au run 07). L'échantillonnage par importance (4.19.b) et ReSTIR (4.19.c) rejoignent respectivement le module diversité (4.2b) et la stigmergie (4.17).

## 9. Prochaine action

Implémentation de l'artefact : noyau + S0 + S1 + S1b + jeu d'instances embarqué + tableau de bord. Livrable unique, prêt à lancer un run.

---

## Addendum v0.3 (1er août) — Le coût se compte en appels

**Constat du run 01.** Chaque appel API depuis un artefact coûte ~4 300 tokens quel que soit le prompt (contexte fixe de l'environnement, ~4 200 tk). Conséquences : le budget-tokens par instance était mal calibré (l'Éco v0.2 était inférieur au coût d'un seul appel), et le nombre d'appels — pas les tokens marginaux — est le véritable coût.

**Révisions.**
- Budget par instance exprimé **en appels** (Éco 4, Standard 5, Large 6) ; le plafond de session reste en tokens (protection des crédits) ; coût moyen par appel mesuré en direct.
- **Un appel consolidé par étape** en Game of 24 : proposition + évaluation hiérarchisée (verdicts courts pour tous, détail R2 pour la cible choisie) dans la même requête. Limite méthodologique assumée : l'évaluation n'est plus indépendante de la proposition — mais ce biais d'auto-évaluation est identique dans tous les bras, donc neutre pour la comparaison.
- Sonde raycast de S1b **intégrée** à l'appel (préambule ATTEIGNABLE: OUI/NON en labyrinthe, consigne d'élimination en Game of 24) — plus d'appel séparé.
- Équité de dépense : le coût par appel étant quasi fixe, l'égalité du **nombre d'appels** entre bras assure l'équité presque parfaitement ; l'égalisation par FOV élargi de S0 compense désormais l'absence d'étape de détail, pas la dépense.

**Ordres de grandeur** (à ~4 500 tk/appel) : Game of 24 = 3 appels ≈ 13 500 tk par instance et par bras ; labyrinthe = 3 appels ≈ idem. Un run 2 bras × 3 instances ≈ 80 000 tk.
