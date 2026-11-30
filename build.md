# Notes de build

La procédure détaillée pour lancer, construire et héberger la version web se
trouve dans le
[guide d'installation et d'hébergement local](docs/local-installation.md).

## Web

```shell
npm ci
npm run dev      # serveur de développement
npm run build    # build de production dans dist/
npm run preview  # validation locale du build uniquement
```

Le build web utilise actuellement le chemin de base `/Tools/EasyCodec/`.

Chaque build web génère aussi `version.json`. La version web vérifie ce fichier
sans cache au chargement, au retour sur l'onglet et toutes les cinq minutes. Un
numéro de version différent déclenche une seule tentative de rechargement
automatique au démarrage. S'il apparaît pendant l'utilisation, un bouton de
mise à jour permet de recharger l'application sans dépendre du cache de la page
parente ou de son iframe.

### Déploiement en production

Le script PowerShell construit l'application, télécharge et sauvegarde la
production actuelle localement, puis synchronise `dist/` sur l'hébergement OVH
en SFTP :

```powershell
.\deployToProd.ps1
```

Copier d'abord `deploy.config.example.ps1` vers `deploy.config.ps1`, puis y
renseigner le mot de passe, l'empreinte SSH et, si nécessaire, le chemin de
`WinSCPnet.dll`. Ce fichier local est ignoré par Git.

Le script utilise le paquet d'automatisation WinSCP, qui doit contenir
`WinSCPnet.dll` et `WinSCP.exe`. Il peut être installé normalement, extrait dans
`tools/WinSCP/`, ou indiqué avec `$WinSCPPath` dans la configuration locale.

Pour lire l'empreinte présentée par le serveur avant de la faire vérifier par
l'administrateur :

```powershell
.\deployToProd.ps1 -ScanHostKey
```

Deux sauvegardes complètes sont conservées par défaut dans `.deploy-backups/`.
Ce dossier local est également ignoré par Git. La limite peut être ramenée à
une sauvegarde :

```powershell
.\deployToProd.ps1 -MaxBackups 1
```

Le script signale également les différences entre les dossiers `config/` et
`localisation/` du serveur et ceux du build avant l'envoi.

Pour consulter les sauvegardes disponibles :

```powershell
.\deployToProd.ps1 -ListBackups
```

La commande affiche, lorsqu'elle est connue, la version contenue dans chaque
sauvegarde. Le script déploie aussi un fichier `deployment.json`.

Pour restaurer la sauvegarde la plus récente :

```powershell
.\deployToProd.ps1 -Revert
```

Une sauvegarde précise peut être sélectionnée avec son identifiant :

```powershell
.\deployToProd.ps1 -Revert -BackupId "20261123-162045"
```

Le build automatique peut être ignoré uniquement si le contenu actuel de `dist/`
a déjà été validé :

```powershell
.\deployToProd.ps1 -SkipBuild
```

### Mettre à jour uniquement les configurations en production

Pour publier un JSON depuis `public/config/` avec le même accès SFTP :

```powershell
.\deployToProd.ps1 -ConfigFiles "50-70-236-999-Alt'o-Dev.json"
```

Si tu ajoutes un capteur ou modifies sa fiche dans le catalogue, inclus aussi le catalogue :

```powershell
.\deployToProd.ps1 -ConfigFiles "50-70-236-999-Alt'o-Dev.json", "AvailableProductList.json"
```

Le script valide les JSON, liste les fichiers à envoyer et demande confirmation.
Il sauvegarde les fichiers qu’il remplace dans `config/` sous le dossier de sauvegarde,
puis publie le catalogue en dernier s’il est sélectionné. Seuls les fichiers nommés
sont transférés. Aucun build ni changement de version de l’application n’est nécessaire.
Recharge la page web pour lire le catalogue à jour.

## iOS / Capacitor

La plateforme iOS est maintenant présente dans le projet.

Avant le premier build, ou après une modification des dépendances, lancer `npm install`.
Après l'ajout d'un plugin Capacitor, lancer `npm run ios` pour construire les assets et synchroniser aussi les dépendances natives CocoaPods. Le script `ios:debug` utilise `cap copy ios` et ne met pas à jour les Pods.

Si `pod install` échoue avec `ffi_c.bundle` et `incompatible architecture (have 'x86_64', need 'arm64e' or 'arm64')`, vérifier quel CocoaPods est utilisé avec `which pod`. Sur ce Mac, Ruby et CocoaPods ARM sont déjà installés via Homebrew. Pour les sélectionner dans le terminal courant :

```sh
export PATH="/opt/homebrew/opt/ruby/bin:/opt/homebrew/lib/ruby/gems/4.0.0/bin:$PATH"
pod --version
npm run sync:ios
```

Le chemin des exécutables des gems dépend de la version Ruby installée. Après une mise à jour de Ruby, le vérifier avec `ruby -r rubygems -e 'puts Gem.bindir'`.

### Commandes utiles

- Build web iOS avec la bonne configuration Capacitor :
  - `npm run build:ios`

- Synchroniser le projet iOS :
  - `npm run sync:ios`

- Faire le build + sync iOS en une seule commande :
  - `npm run ios`

- Préparer un build iOS avec le mode développeur BLE :
  - `npm run ios:debug`
  - Incrémente automatiquement la version `-dev.N` avant le build si Git contient des changements, puis affiche la version générée à la fin, comme `android:debug`.
  - Puis relancer l'application sur l'iPhone depuis Xcode. Dans les paramètres de l'application, cinq appuis rapides sur la version activent le mode développeur pour cette session.

### Remarques importantes

- Sur Windows, ces commandes préparent correctement la partie Capacitor iOS, mais ne permettent pas de compiler l'application native.
- La finalisation iOS nécessite :
  - macOS
  - Xcode
  - CocoaPods

### Workflow recommandé

1. préparer les assets avec :
   - `npm run ios`
2. ouvrir ensuite le projet iOS sur un Mac
3. lancer les étapes natives Xcode / CocoaPods si nécessaire

### Archivage Xcode

Ouvrir `ios/App/App.xcworkspace`, sélectionner une destination iOS générique, puis lancer **Product > Archive**.

La version native est synchronisée depuis `package.json` par `npm run ios`, `npm run ios:debug`, les builds iOS et `npm run sync:ios`. Par exemple, `0.11.15-dev.366` devient **Version 0.11.15 / Build 367** : la version conserve les trois nombres, et le build vaut le compteur `dev` + 1. Une version sans suffixe utilise le build `1`.

Si seule la version du package a changé, lancer `npm run version:ios` avant d'archiver. L'action Archive seule ne relit pas `package.json`. Les archives déjà créées conservent leur ancienne version. Pour plusieurs envois d'une même version sur App Store Connect, veiller à augmenter le compteur `dev` afin d'obtenir un nouveau numéro de build.

Si `rsync` signale `../../../IntermediateBuildFilesPath/UninstalledProducts/iphoneos/Capacitor.framework: (l)stat: No such file or directory`, relancer `npm run sync:ios` puis l'archive. Le `Podfile` applique après génération des scripts le correctif CocoaPods de résolution des liens symboliques (`readlink -f`), nécessaire avec CocoaPods antérieur à 1.12.1.

## Android / Capacitor

Pour éviter les problèmes de `base path` sur Android, utiliser les scripts npm dédiés.

### Commandes utiles

- Build web Android avec la bonne configuration Capacitor :
  - `npm run build:android`

- Synchroniser le projet Android :
  - `npm run sync:android`

- Faire le build + sync Android en une seule commande :
  - `npm run android`

- Ouvrir le projet Android dans Android Studio :
  - `npm run open:android`

- Build Android autorisant le mode développeur BLE (5 appuis rapides sur la version dans les paramètres pour afficher/masquer le panneau debug et le bouton Skip BLE) :
  - `npm run android:debug`

## Pourquoi ces scripts existent

Le projet utilise une base Vite différente selon le contexte :

- Web hébergé : `/Tools/EasyCodec/`
- Build Capacitor Android : `/`

Si on lance un build standard avant un `cap sync android`, les assets peuvent être générés avec un chemin du type :

- `/Tools/EasyCodec/assets/...`

Alors que Capacitor Android attend :

- `/assets/...`

Dans ce cas, l'application Android peut démarrer sur un écran vide avec des erreurs du type :

- `Unable to open asset URL: https://localhost/Tools/EasyCodec/assets/...`

## Recommandation

Pour Android, utiliser de préférence :

- `npm run android`

Puis ouvrir Android Studio si nécessaire avec :

- `npm run open:android`
