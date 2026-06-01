# Twilio Call Logger — version Netlify

Redirige les appels entrants d'un numéro Twilio vers un autre numéro et journalise
chaque appel. Version adaptée à Netlify : serveur transformé en **fonction
serverless** et stockage dans **Netlify Blobs** (base intégrée, aucune installation).

Avantage : pas de serveur à garder allumé. Netlify exécute la fonction uniquement
quand un appel arrive — donc rien à payer pour de la mise en veille.

## Déploiement, sans terminal (via GitHub)

Netlify a besoin de récupérer le code depuis un dépôt GitHub. Tout se fait dans le
navigateur.

### 1. Mettre le code sur GitHub
1. Crée un compte gratuit sur https://github.com si tu n'en as pas.
2. Clique sur **New repository**, donne un nom (ex. `call-logger`), laisse en *Private*
   si tu veux, puis **Create repository**.
3. Sur la page du dépôt vide : **Add file → Upload files**.
4. Décompresse le zip sur ton ordinateur, ouvre le dossier, et **glisse-dépose tout
   son contenu** (le fichier `netlify.toml`, `package.json`, et les dossiers `public`
   et `netlify`) dans la zone d'upload de GitHub.
   ⚠️ Important : c'est le **contenu** du dossier qu'on envoie, pour que `netlify.toml`
   se retrouve bien à la racine du dépôt.
5. Clique sur **Commit changes**.

### 2. Déployer sur Netlify
1. Va sur https://app.netlify.com et connecte-toi.
2. **Add new site → Import an existing project**.
3. Choisis **GitHub**, autorise l'accès, et sélectionne ton dépôt `call-logger`.
4. Netlify lit automatiquement `netlify.toml` (dossier publié `public`, fonctions
   dans `netlify/functions`). Laisse les réglages par défaut et clique sur **Deploy**.
5. Après quelques instants, tu obtiens l'URL de ton site, du type
   `https://ton-site.netlify.app`.

### 3. Configurer le numéro de redirection
Ouvre `https://ton-site.netlify.app/settings.html`, saisis ton numéro de destination
(format international, ex. `+351912345678`) et enregistre.

### 4. Brancher Twilio
Dans la console Twilio → ton numéro → **Voice Configuration** → « A call comes in » :
- Type : **Webhook**, méthode **HTTP POST**
- URL : `https://ton-site.netlify.app/voice/incoming`

Appelle ton numéro Twilio : l'appel est redirigé et apparaît dans le dashboard
(`https://ton-site.netlify.app`).

## Enregistrement audio (optionnel)

Active-le depuis la page de réglages. Une annonce de consentement est alors diffusée
au début de l'appel.

⚠️ En France et dans l'UE, enregistrer une conversation sans en informer les
interlocuteurs est illégal. N'active cette option qu'avec une base légale RGPD valable.

## Structure

- `netlify/functions/api.mjs` — la fonction serverless (toutes les routes + stockage Blobs)
- `public/index.html` — dashboard de consultation des appels
- `public/settings.html` — page de réglages
- `netlify.toml` — configuration Netlify
