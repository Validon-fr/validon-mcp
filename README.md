# Serveur MCP Validon (Model Context Protocol)

Serveur MCP officiel de **[Validon.fr](https://validon.fr)** — *L'app de recherche de pros par bouche-à-oreille connecté*.

Permet aux assistants et agents IA (Claude Desktop, Cursor, Antigravity, Open-WebUI, etc.) de rechercher des professionnels de confiance (artisans, praticiens, prestataires de services, experts locaux) et d'envoyer une demande de contact, de rendez-vous ou de devis avec **Double Opt-In anti-spam**.

- 🌐 Site officiel : [https://validon.fr](https://validon.fr)
- 📖 Intégration IA : [https://validon.fr/integrer-ia](https://validon.fr/integrer-ia)

---

## 🛠️ Outils Disponibles

### 1. `search_artisans`
Recherche des professionnels recommandés (tous métiers : artisans, praticiens, commerçants, prestataires, experts) par métier, ville, code postal ou mot-clé libre.
- **Paramètres** :
  - `q` : Recherche libre (ex: `"plombier montpellier"`, `"ostéopathe 34130"`).
  - `trade` : Métier spécifique (ex: `"électricien"`, `"peintre"`, `"kinésithérapeute"`).
  - `sector` : `"artisan"` | `"praticien"` | `"expert"`.
  - `city` : Ville (ex: `"Montpellier"`).
  - `postalCode` : Code postal français à 5 chiffres (ex: `"34000"`).
  - `limit` : Nombre maximal de résultats (1 à 25, défaut 10).

### 2. `request_quote`
Dépose une demande (devis ou prise de rendez-vous) au nom d'un client avec **Double Opt-In anti-spam**.
- **Paramètres** :
  - `requestType` *(optionnel)* : `"devis"` (défaut) ou `"rdv"` (rendez-vous).
  - `preferredDate` *(optionnel)* : Disponibilités souhaitées (ex: `"Mardi prochain à 14h"`).
  - `clientName` *(requis)* : Nom et prénom du demandeur.
  - `clientEmail` *(requis)* : Adresse e-mail recevant le lien de confirmation sécurisé.
  - `clientPhone` *(optionnel)* : Téléphone direct.
  - `postalCode` *(optionnel)* : Code postal de la prestation.
  - `description` *(requis)* : Description du besoin.
  - `artisanSlugs` *(requis)* : Tableau de 1 à 3 identifiants de professionnels obtenus via `search_artisans`.
  - `agentName` *(optionnel)* : Nom de l'assistant (ex: `"Claude"`, `"Cursor"`).

> 🔒 **Protection Anti-Spam** : Un e-mail de confirmation est immédiatement envoyé au demandeur. Aucun professionnel n'est contacté tant que le demandeur n'a pas validé son accord en un clic.

---

## 🚀 Configuration (zéro dépendance, Node.js 18+)

### Dans Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "validon": {
      "command": "npx",
      "args": ["-y", "github:Validon-fr/validon-mcp"]
    }
  }
}
```

### Dans Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "validon": {
      "command": "npx",
      "args": ["-y", "github:Validon-fr/validon-mcp"]
    }
  }
}
```

---

## 🧪 Test Local

```bash
git clone https://github.com/Validon-fr/validon-mcp.git
cd validon-mcp
node index.js
```
