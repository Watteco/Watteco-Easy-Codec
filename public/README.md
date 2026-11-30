# Guide Dev - Créer un fichier de configuration Easy Codec (version simple)

Ce guide aide à créer un fichier JSON de configuration quand vous connaissez le capteur et sa configuration par défaut sous forme de trames, mais pas l'outil.

Objectif: partir d'une configuration par défaut sous forme de trames hexadécimales et arriver à un JSON lisible, testable, et prêt pour l'interface.

## Sommaire

- [Capteurs en préversion](#capteurs-en-préversion)
- [Démarrage rapide](#démarrage-rapide-à-suivre-dans-lordre)
- [Squelette minimal recommandé](#squelette-minimal-recommandé)
- [Méthode pas à pas](#méthode-pas-à-pas)
- [Référence rapide: types, UI et conversion](#référence-rapide-types-ui-et-conversion)
- [Exemples utiles](#exemples-utiles)
- [Cas de logique entre champs](#cas-de-logique-entre-champs)
- [Paramètres d'affichage de section](#paramètres-daffichage-de-section)
- [Aperçu visuel des champs UI](#aperçu-visuel-des-champs-ui)
- [Exemples existants](#exemples-existants)
- [Checklist avant validation](#checklist-avant-validation)

## Capteurs en préversion

Dans `config/AvailableProductList.json`, utilisez `"category": "PREVIEW"` pour masquer un capteur dans le catalogue web habituel d’Easy Codec. Ouvrez la page du configurateur avec `?preview=1` dans l’URL pour afficher cette catégorie. Si l’URL contient déjà des paramètres, ajoutez `&preview=1`. Les fichiers JSON restent accessibles à leur URL publique. Sur mobile, un capteur en préversion reste reconnu lorsqu’il est connecté en BLE.

## Démarrage rapide (à suivre dans l'ordre)

1. Créez un squelette JSON minimal (voir section suivante).
2. Classez chaque trame dans `general_params`, `batch_params` ou `standard_params`.
3. Remplacez les valeurs configurables par des placeholders `(paramName)` dans `cfg_block`.
4. Déclarez chaque paramètre dans la bonne section (`fields`) avec `type`, bornes, valeur par défaut et `HMI.visual_type`.
5. Vérifiez les clés de localisation `@...` dans `public/localisation/` (FR + EN).
6. Testez dans l'app et comparez les trames générées aux trames attendues.

## Squelette minimal recommandé

```json
{
    "capabilities": {
        "reporting_configuration_read": true
    },
    "general_params": {
        "remove_config": {},
        "confirmed": {},
        "cfg_block": []
    },
    "batch_params": {
        "batch_X_params": {},
        "global_params": {},
        "cfg_block": []
    },
    "standard_params": {
        "standard_X_params": {},
        "cfg_block": []
    },
    "blob_only_configurations": []
}
```

La propriété racine optionnelle `capabilities.reporting_configuration_read` affiche l'action BLE permettant de lire la configuration de reporting courante et de la reporter dans l'interface. Activez-la uniquement lorsque les trames `batch_params` et `standard_params` du capteur sont prises en charge et testées par le parseur de configuration.

### Configurations supplémentaires réservées au BLOB

La propriété racine optionnelle `blob_only_configurations` permet d'ajouter des configurations fixes qui ne créent aucun champ dans l'interface et ne sont jamais envoyées via `APP_TX`.

Chaque sous-tableau représente une configuration distincte. Renseignez les trames sans leur octet de longueur et sans ajouter vous-même les séparateurs `00` ou le marqueur final `FF` :

```json
"blob_only_configurations": [
    [
        "11 50 00 50 02 03",
        "15 11 02 0050 FB1E 41 0D 01 1E 05 0014 00FA 0014 007D 003C"
    ],
    [
        "11 50 00 50 02 03",
        "71 06 000F 1D 0402 00 803C 80F0 00000000 00000001 14"
    ]
]
```

Lorsqu'au moins une trame générée est envoyée par BLOB, ces configurations sont toujours ajoutées à sa suite. L'application insère un séparateur `00` avant chacune d'elles, ajoute les longueurs des trames et termine le BLOB par `FF`.

## Méthode pas à pas

### 1) Partir de la configuration par défaut

Exemple:

```
11 50 00 50 02 03
11 06 04 02 15 00 00 00 80 0A 80 3C 00 00 00 0A 03
31 06 04 02 15 00 00 00 80 0A 80 3C 00 00 00 0A 0B
11 06 00 50 15 00 06 04 85 A0 85 A0 00 00 00 64 2B
```

### 2) Repérer ce qui est variable

Pour chaque trame:

1. Identifiez sa famille: général, batch, standard.
2. Repérez les octets qui doivent être modifiables.
3. Donnez un nom clair à chaque variable.

Exemple:

```
11 06 04 02 15 00 00 00 80 0A 80 3C 00 00 00 0A 03
                         ^^^   ^^^
             échantillonnage   émission
```

### 3) Remplacer dans les trames (`cfg_block`)

Format attendu: `["<trame>", "@commentaire"]`

```json
"cfg_block": [
    ["11 06 04 02 15 00 00 00 (tBatchEchant) (gBatchEmission) 00 00 00 0A 03", "@cfgCommentBatchTemp"]
]
```

### 4) Déclarer les paramètres (`fields`)

Pour chaque paramètre, renseignez au minimum:

- `type`
- `default_value`
- `min_value` / `max_value` (si pertinent)
- `HMI.label`
- `HMI.visual_type`

Exemple:

```json
"tBatchEchant": {
    "type": "timeVal",
    "default_value": "10",
    "min_value": "1",
    "max_value": "60",
    "depends_on": "gBatchEmission",
    "HMI": {
        "label": "@echantLabel",
        "visual_type": "timeSlider"
    }
}
```

### 5) Vérifier les libellés localisés

Toutes les clés `@...` doivent exister dans les deux fichiers de langue (`fr_FR` et `en_US`).

### 6) Cas fréquent: configuration par défaut avec uniquement des trames batch

Même si la configuration par défaut ne contient que du batch, il est généralement pertinent d'ajouter les champs standards correspondants dans `standard_params` vec une section standard désactivée au chargement (`default_state: "false"`).

Cela permet d'exposer les options standard dans l'UI sans les activer par défaut.

## Référence rapide: types, UI et conversion

| Type | Visual type conseillé | Usage | Conversion trame |
|------|------------------------|-------|------------------|
| `timeVal` | `timeSlider`, `timeSliderHHMM` | Durée en secondes/minutes, ou horaire HH:MM | Le bit de poids fort sélectionne l'unité : `10s` → `000A`, `10` minutes → `800A` |
| `hex[x]B` | `doubleSlider`, `slider` ou `numInput` | Entier sur x octets | Décimal → hexa sur x octets (ex: hex2B, 21 → 0015) |
| `bool` | `checkbox` | Booléen | true/false → 01/00 |
| `float` | `slider` (ou `numInput`) | Décimal | IEEE 754 simple précision (4 octets, 8 chars hexa) |
| `stringPad[x]` | `textInput` | Chaîne paddée | Pad à gauche avec `0` (ex: stringPad4, 7 → 0007) |
| `string` | `textInput` ou `customValue` | Texte libre ou valeur fixe | Selon contenu |
| `frame` | `customFrame` | Trame fixe non éditable | Injectée telle quelle |
| `dropdown` | `dropdown` | Choix listé | Valeur choisie injectée |
| `hex2B` | `pattern` | Pattern binaire MultiBinary (`Val Gap`) | Deux valeurs sur 2 octets via les placeholders suffixés `1` et `2` |
| `hex2B` | `occurrences` | Occurrences haute et basse d'un pattern | Deux valeurs sur 2 octets via les placeholders suffixés `1` et `2` |

Remarques:

- Une valeur `timeVal` sans suffixe reste exprimée en minutes pour préserver la compatibilité des configurations existantes. Le suffixe `s` sélectionne explicitement les secondes (`10s`).
- Avec `HMI.allow_seconds: true`, le slider utilise des pas d'une seconde sous la minute. Sans cette option, le champ reste strictement en minutes. `HMI.seconds_min` et `HMI.seconds_step` personnalisent la zone des secondes.
- Pour les durées en minutes, le slider utilise par défaut des pas progressifs : 1 minute jusqu'à 1 heure, 5 minutes jusqu'à 6 heures, 15 minutes jusqu'à 12 heures, 30 minutes jusqu'à 24 heures, puis 1 heure. Le `step` déclaré reste la granularité minimale. Une configuration peut remplacer ce profil avec `HMI.time_steps`, sous la forme `[[0, 1], [60, 5], [360, 15]]`, où chaque paire contient le seuil en minutes et le pas à appliquer. La variante `timeSliderHHMM` conserve son pas fixe.
- `step` règle les positions proposées par le slider, mais ne limite pas la saisie ni une valeur chargée depuis le capteur : toute valeur comprise entre `min_value` et `max_value` est conservée et ajoutée comme position ponctuelle du curseur.
- `timeSliderHHMM` est une variante de `timeSlider` utilisée pour afficher et modifier des durées/horaires au format heures:minutes. Elle ne propose pas la zone en secondes.
- `customValue` est utile pour une valeur fixe affichée mais non éditable.
- Pour `float`, utilisez en général `precision` et `step` (ex: `2` et `0.01`).

## Exemples utiles

### Aide sur les champs de configuration

Le bouton (i) ouvre les descriptions associées au champ, sans afficher les trames. Les commentaires de `cfg_block` sont associés par placeholders exacts, y compris les valeurs doubles suffixées `1`/`2`, puis dédupliqués. Les trames fixes sans placeholder ne sont pas associées automatiquement à un champ.

Pour remplacer ces descriptions (paramètre global, commentaire trop générique, association ambiguë), ajoutez une clé localisée dans `HMI.description` :

```json
"HMI": {
    "label": "@emitLabel",
    "visual_type": "timeSlider",
    "description": "@helpBatchEmission"
}
```

La description explicite prend priorité sur tous les commentaires automatiques. Une chaîne vide masque volontairement l'aide. Sans description disponible, aucun bouton n'est affiché. Les clés doivent exister en français et en anglais.

### Dropdown

```json
"mode": {
    "type": "hex1B",
    "default_value": "3",
    "choices": [
        ["1", "@modeA"],
        ["2", "@modeB"],
        ["3", "@modeC"]
    ],
    "HMI": {
        "label": "@modeLabel",
        "visual_type": "dropdown"
    }
}
```

### Float avec slider

```json
"Distance1": {
    "type": "float",
    "default_value": "1.50",
    "min_value": "0",
    "max_value": "10",
    "precision": 2,
    "step": "0.01",
    "HMI": {
        "label": "D1: @altoTestDistance1Label (m)",
        "visual_type": "slider"
    }
}
```

### Entier avec slider

```json
"nbRegistres": {
    "type": "hex2B",
    "default_value": "1",
    "min_value": "1",
    "max_value": "10",
    "HMI": {
        "label": "@nbRegistresLabel",
        "visual_type": "slider"
    }
}
```

### Pattern binaire MultiBinary

Le `visual_type` `pattern` affiche une entrée à trois états pour chaque bit :

- ignorée ;
- attendue à `0` ;
- attendue à `1`.

La valeur du champ est stockée sous la forme décimale `Val Gap`. Un bit à `1` dans `Gap` fait participer l'entrée correspondante au pattern ; lorsqu'elle participe, le même bit dans `Val` indique la valeur attendue. L'entrée 1 correspond au bit 0. Par exemple, `5 263` représente `[X0XXXXX101]` sur 10 entrées.

```json
"multiStatePattern": {
    "type": "hex2B",
    "default_value": "0 0",
    "bit_count": 4,
    "allow_empty": true,
    "HMI": {
        "label": "@patternLabel",
        "visual_type": "pattern"
    }
}
```

- `bit_count` définit le nombre d'entrées affichées, de 1 à 16.
- `allow_empty` est optionnel et vaut `false` par défaut. Avec `true`, `Gap = 0` est présenté comme un état valide de reporting périodique. Sans cette option, l'interface avertit qu'au moins une entrée doit participer au pattern.
- `allow_empty` ne déclenche pas la logique MultiBinary et ne choisit aucune trame : il adapte uniquement la présentation du pattern vide.

Dans une trame, les placeholders suffixés donnent accès aux deux valeurs :

```json
"... F1 (multiStatePattern1) (multiStatePattern2) ..."
```

### Occurrences d'un pattern

Le `visual_type` `occurrences` expose les deux compteurs du mode threshold : le nombre de mesures consécutives correspondant au pattern, puis le nombre de mesures consécutives différentes avant report.

```json
"multiStatePatternOccurrences": {
    "type": "hex2B",
    "default_value": "1 1",
    "min_value": "1",
    "max_value": "65535",
    "HMI": {
        "label": "@patternOccurrencesLabel",
        "visual_type": "occurrences"
    }
}
```

Comme pour `pattern`, les deux valeurs sont référencées dans la trame avec les suffixes `1` et `2`.

## Cas de logique entre champs

### 1) Checkbox inversée (`inverted`)

Permet d'inverser la valeur hex générée:

- cochée → `00`
- non cochée → `01`

```json
"remove": {
    "type": "bool",
    "default_value": "false",
    "inverted": "true",
    "HMI": {
        "label": "@removeHeaderLabel",
        "visual_type": "checkbox"
    }
}
```

### 2) Dépendance dynamique (`depends_on`)

Usage très courant (présent dans la quasi-totalité des fichiers): `tBatchEchant` dépend de `gBatchEmission`.

Effet: la valeur max du champ dépendant est limitée automatiquement à la valeur courante du champ parent (sans dépasser son propre max initial).

### 3) Relation entre champs (`field_relationships`)

⚠️ Cas plus avancé / WIP (actuellement surtout utilisé pour Alt'O).

Types supportés:

- `lessThan`
- `greaterThan`

```json
"field_relationships": [
    {
        "type": "lessThan",
        "field1": "AlarmLow",
        "field2": "AlarmHigh",
        "margin": 0.01
    }
]
```

### 4) Reporting MultiBinary standard et pattern dans un même groupe

Easy Codec combine automatiquement les deux interfaces lorsqu'un même groupe contient :

- un champ `HMI.visual_type: "pattern"` référencé par une trame de `cfg_block` ;
- un champ booléen `checkbox` référencé par une autre trame standard du groupe.

Le nom des champs, le produit et les octets fixes de la trame ne sont pas imposés. La liaison est détectée à partir des placeholders. Les périodes de mesure et d'émission peuvent être partagées en utilisant les mêmes placeholders dans les deux trames.

Le choix de la trame devient alors :

| État | Trame générée |
|------|---------------|
| Checkbox « sur variation » cochée | Trame standard avec notification sur variation ; le pattern est masqué |
| Checkbox décochée et `Gap = 0` | Trame standard sans notification sur variation, pour le reporting périodique |
| Checkbox décochée et `Gap != 0` | Trame pattern ; les occurrences sont affichées si elles sont référencées par cette trame |

Si aucune trame ne référence le champ `pattern`, aucune combinaison n'est activée et les composants conservent leur comportement indépendant. Un champ `pattern` peut donc être utilisé seul ; dans ce cas, omettez généralement `allow_empty`.

## Paramètres d'affichage de section

- `default_state`: active/désactive au chargement (`"true"` / `"false"`)
- `folded`: section repliée au chargement
- `outputCardOverride`: autorise la carte de sortie même sans catégorie cochée
- `outputCardHidden`: masque la carte de sortie
- `image`: image capteur associée (dans `public/img/`)

## Aperçu visuel des champs UI

| Type | Champ UI | Capture |
|------|----------|---------|
| `timeVal` | `timeSlider`, `timeSliderHHMM` | ![timeSlider](img/readme-ui/timeSlider.png) |
| `hex[x]B` | `doubleSlider` | ![doubleSlider](img/readme-ui/doubleSlider.png) |
| `bool` | `checkbox` | ![checkbox](img/readme-ui/checkbox.png) |
| `float` / `hex[x]B` | `slider` | ![sliderFloat](img/readme-ui/sliderFloat.png) |
| `hex[x]B` | `numInput` | ![numInput](img/readme-ui/numInput.png) |
| `string` / `stringPad[x]` | `textInput` | ![textInput](img/readme-ui/textInput.png) |
| `dropdown` | `dropdown` | ![dropDown](img/readme-ui/dropDown.png) |
| `frame` | `customFrame` | N/A |
| `string` (fixe) | `customValue` | N/A |
| `hex2B` | `pattern` | N/A |
| `hex2B` | `occurrences` | N/A |

Astuce: gardez des noms de fichiers d'images stables pour éviter de retoucher la doc à chaque update UI.

## Exemples existants

Plutôt qu'un exemple artificiel, utilisez les fichiers déjà présents dans `public/config/` comme base de travail.

Recommandation pratique:

1. Prenez le fichier le plus proche du capteur ciblé.
2. Dupliquez-le puis adaptez les trames et les champs.
3. Gardez la structure existante (noms de sections, style des `cfg_block`, conventions de labels `@...`).

Pour voir des exemples complets, consultez les fichiers de `public/config/`.

## Checklist avant validation

1. JSON valide (syntaxe OK).
2. Toutes les trames d'origine présentes dans les `cfg_block`.
3. Tous les placeholders `(paramName)` correspondent à un champ déclaré.
4. Toutes les clés `@...` existent en FR et EN.
5. Le rendu UI est correct et les valeurs sont modifiables.
6. Les trames générées correspondent au comportement attendu capteur.

---
