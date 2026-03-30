# 🚀 J.A.R.V.I.S. — Deploy op Render.com
## Stap-voor-stap handleiding

---

## Wat je nodig hebt
- [GitHub account](https://github.com) (gratis)
- [Render account](https://render.com) (gratis)
- [Supabase account](https://supabase.com) (gratis)
- [Anthropic API key](https://console.anthropic.com)
- [Lovable account](https://lovable.dev) (voor frontend)

---

## STAP 1 — Code naar GitHub

```bash
# Maak een nieuwe repository op github.com
# Dan lokaal:

mkdir jarvis-backend && cd jarvis-backend

# Kopieer deze bestanden naar de map:
# - server.js
# - package.json
# - render.yaml
# - .env.example (NIET je echte .env!)

git init
git add .
git commit -m "JARVIS v2.0 initial"
git branch -M main
git remote add origin https://github.com/JOUWUSERNAME/jarvis-backend.git
git push -u origin main
```

---

## STAP 2 — Supabase database aanmaken

1. Ga naar **[supabase.com](https://supabase.com)** → Sign up → New project
2. Kies regio: **West EU (Frankfurt)**
3. Wacht tot project klaar is (~2 min)
4. Ga naar **SQL Editor** (linkermenu)
5. Plak de inhoud van `supabase-schema.sql` → klik **Run**
6. Noteer:
   - **Project URL**: `https://xxxx.supabase.co` (Settings → API)
   - **service_role key**: lang token onder "service_role" (Settings → API)

---

## STAP 3 — Backend deployen op Render

### 3a. Nieuw Web Service

1. Ga naar **[render.com](https://render.com)** → Sign up (gebruik GitHub login)
2. Klik **New +** → **Web Service**
3. Koppel je GitHub repo → selecteer `jarvis-backend`
4. Instellingen:

| Veld | Waarde |
|---|---|
| **Name** | `jarvis-backend` |
| **Region** | Frankfurt (EU Central) |
| **Branch** | `main` |
| **Runtime** | Node |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Plan** | Free (of Starter voor always-on) |

### 3b. Environment Variables instellen

Ga naar je service → **Environment** → voeg toe:

| Key | Waarde | Verplicht |
|---|---|---|
| `JARVIS_API_SECRET` | Zelf verzinnen (bijv. `mijn-geheime-key-2024`) | ✅ |
| `ANTHROPIC_API_KEY` | `sk-ant-api03-...` | ✅ |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Aanbevolen |
| `SUPABASE_SERVICE_KEY` | `eyJhbGc...` (lang token) | Aanbevolen |
| `N8N_URL` | `https://n8n.jouwdomein.nl` | Optioneel |
| `N8N_API_KEY` | n8n API key | Optioneel |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID | Optioneel |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Secret | Optioneel |
| `FRONTEND_URL` | `*` (later je Lovable URL) | ✅ |
| `NODE_ENV` | `production` | ✅ |

### 3c. Deploy

Klik **Create Web Service** → Render bouwt en start automatisch.

**Jouw backend URL:** `https://jarvis-backend-xxxx.onrender.com`

### ⚠️ Let op: Free plan slaapt na 15 min inactiviteit
- First request na sleep duurt ~30 sec
- Upgrade naar **Starter ($7/mnd)** voor always-on
- Of gebruik [UptimeRobot](https://uptimerobot.com) (gratis) om elke 14 min te pingen

### Test je backend:
```
https://jarvis-backend-xxxx.onrender.com/api/health
```
Je ziet: `{"status":"operational","name":"J.A.R.V.I.S.",...}`

---

## STAP 4 — Frontend in Lovable

### 4a. Nieuw project

1. Ga naar **[lovable.dev](https://lovable.dev)** → New Project
2. Kies **React + Vite** template
3. Ga naar de file editor → open `src/App.jsx`
4. Vervang de volledige inhoud met `App.jsx` uit dit project

### 4b. Google Fonts (voor het JARVIS design)

Open `index.html` en voeg toe in `<head>`:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@300;400;600&display=swap" rel="stylesheet">
```

### 4c. Environment Variables in Lovable

Ga naar **Project Settings** → **Environment Variables**:

| Key | Waarde |
|---|---|
| `VITE_BACKEND_URL` | `https://jarvis-backend-xxxx.onrender.com` |
| `VITE_API_KEY` | Zelfde als `JARVIS_API_SECRET` hierboven |
| `VITE_GOOGLE_CLIENT` | Jouw Google Client ID (optioneel) |

### 4d. Publish

Klik **Publish** → je frontend is live op `https://jouw-app.lovable.app`

### 4e. CORS updaten

Ga terug naar Render → Environment → update:
```
FRONTEND_URL = https://jouw-app.lovable.app
```
Klik **Save Changes** → Render herstart automatisch.

---

## STAP 5 — Google Calendar koppelen (optioneel)

1. Ga naar [console.cloud.google.com](https://console.cloud.google.com)
2. **New Project** → naam bijv. "JARVIS"
3. **APIs & Services** → **Enable APIs** → zoek "Google Calendar API" → Enable
4. **Credentials** → **Create Credentials** → **OAuth 2.0 Client ID**
5. Application type: **Web application**
6. **Authorized JavaScript origins**: `https://jouw-app.lovable.app`
7. **Authorized redirect URIs**: `https://jouw-app.lovable.app`
8. Kopieer **Client ID** → Lovable env var `VITE_GOOGLE_CLIENT`
9. Kopieer **Client ID** + **Client Secret** → Render env vars

---

## STAP 6 — Testen

Open je Lovable app → ga naar **⚙ Instellingen** → klik **TEST ALLE SYSTEMEN**

**Verwachte output:**
```
anthropic: true
supabase:  ok
n8n:       ok (of unconfigured als niet ingesteld)
google:    true (als ingesteld)
```

### Test via chat:
- *"Maak een landing page voor een restaurant"*
- *"Voeg een afspraak toe voor morgen om 14:00"*
- *"Maak een n8n workflow voor dagelijkse briefing via Slack"*
- *"Wat zijn mijn open taken?"*

---

## 🔧 Troubleshooting

| Probleem | Oplossing |
|---|---|
| Backend `503` | Controleer Render logs → Environment vars |
| `401 Unauthorized` | `VITE_API_KEY` ≠ `JARVIS_API_SECRET` |
| CORS fout | `FRONTEND_URL` updaten in Render env |
| Supabase fout | Check `SUPABASE_SERVICE_KEY` (niet de anon key!) |
| Render slaapt | UptimeRobot instellen of upgraden |
| Google auth fout | Redirect URI exact hetzelfde als in Google Console |

### Render logs bekijken:
Render dashboard → jouw service → **Logs** tab (live logs)

---

## 📁 Bestandsstructuur voor GitHub

```
jarvis-backend/          ← GitHub repo
├── server.js
├── package.json
├── render.yaml          ← Render auto-config
└── .env.example         ← Template (geen echte secrets!)

Lovable (apart project):
└── src/App.jsx          ← Frontend
```
