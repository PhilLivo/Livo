# Livo – Dein Leben. Unser Plan.

Mobile-first Web-App (React + TypeScript + Vite) für Lebensereignisse wie Umzug, Geburt, Hochzeit, Jobwechsel und Trennung.

## Starten

```bash
npm install
npm run dev
```

Dann im Browser `http://localhost:5173` öffnen (am besten in der Handy-Ansicht der Entwicklertools).

## Struktur

- `src/screens/Home.tsx` – Startseite
- `src/screens/Screens.tsx` – Projekt, Plan, Kalender, KI-Assistent, Dokumente, Familie, Finanzen, Profil
- `src/data/store.tsx` – Datenmodell (Lebensprojekte, Aufgaben), lokal im Browser gespeichert
- `src/styles.css` – Design

## Stand

- KI-Assistent antwortet noch mit festen Platzhalter-Texten (`mockAnswer`). Als Nächstes: Backend, das das KI-Modell aufruft (der API-Schlüssel gehört nie in die App selbst).
- Dokumente, Familie und Finanzen sind noch Platzhalter.
