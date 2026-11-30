# Livo – Dein Leben. Unser Plan.

Mobile Web-App (React + TypeScript + Vite) für Lebensereignisse wie Umzug, Geburt, Hochzeit, Jobwechsel und Trennung.

## So wird veröffentlicht

Jeder Push auf `main` wird von Netlify automatisch gebaut und veröffentlicht. Die installierte App auf dem Handy lädt neue Versionen beim nächsten Öffnen selbst nach (`src/updater.ts`).

## KI-Funktionen

- KI-Assistent, KI-Aufgabenlisten und Dokumente verstehen laufen über `server/ai-core.ts`.
- Bei Netlify läuft das als Edge Function unter `/api/ai` (`netlify/edge-functions/ai.ts`).
- Der Schlüssel wird in Netlify unter „Environment variables“ als `ANTHROPIC_API_KEY` eingetragen und gelangt nie in die App.

## Lokal starten

```bash
npm install
cp .env.example .env   # Schlüssel eintragen, optional
npm run dev
```

## Struktur

- `src/screens/` – Bildschirme (Start, Projekte, Plan, Kalender, KI, Dokumente, Profil)
- `src/data/store.tsx` – Daten (derzeit nur auf dem Gerät gespeichert)
- `src/data/templates.ts` – Aufgabenvorlagen je Lebensereignis
- `src/data/ai.ts` – Verbindung der App zum KI-Server
