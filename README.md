# Livoja – Dein Leben. Unser Plan.

Mobile Web-App (React + TypeScript + Vite) für Lebensereignisse wie Umzug, Geburt, Hochzeit, Jobwechsel und Trennung.

## So wird veröffentlicht

Jeder Push auf `main` wird von Netlify automatisch gebaut und veröffentlicht. Die installierte App auf dem Handy lädt neue Versionen beim nächsten Öffnen selbst nach (`src/updater.ts`).

## KI-Funktionen

- KI-Assistent, KI-Aufgabenlisten und Dokumente verstehen laufen über `server/ai-core.ts`.
- Bei Netlify läuft das als Edge Function unter `/api/ai` (`netlify/edge-functions/ai.ts`).
- Der Schlüssel wird in Netlify unter „Environment variables“ als `ANTHROPIC_API_KEY` eingetragen und gelangt nie in die App.

## Konten & Online-Speicher (Supabase)

- Anmeldung mit E-Mail und Passwort, Passwort ändern im Profil (`src/screens/AuthScreen.tsx`).
- Abgleich Gerät ↔ Cloud mit „neueste Änderung gewinnt“, inkl. Löschungen (`src/data/sync.ts`, `src/data/cloud.tsx`).
- Datenbank-Schema mit Zugriffsschutz (Row Level Security): `supabase/schema.sql`.
- KI und Erinnerungen nehmen nur Anfragen angemeldeter Personen an (`server/auth.ts`), KI max. 40 Anfragen pro Person und Tag.
- Ohne `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` läuft Livoja wie bisher nur auf dem Gerät.

Einrichtung:
1. Projekt auf supabase.com anlegen (Region: Frankfurt).
2. SQL Editor → Inhalt von `supabase/schema.sql` ausführen.
3. Authentication → Sign In / Providers → Email: „Confirm email“ ausschalten (ohne eigenen E-Mail-Versand).
4. In Netlify `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` eintragen und neu veröffentlichen.

## Finanzen

- Budget je Lebensprojekt, Ausgaben (geplant/bezahlt) mit Kategorien (`src/screens/Finance.tsx`).
- „Geld, das dir zustehen kann“: Zuschüsse und Steuertipps je Lebensereignis (`src/data/finance.ts`).
- Kostenschätzung per KI (Aktion `costs` in `server/ai-core.ts`).
- Datenbank: `supabase/update-2-finanzen.sql` (in `schema.sql` enthalten).

## Familie

- Lebensprojekte per Einladungscode teilen (7 Tage gültig, einmal verwendbar), Mitglieder entfernen, Projekt verlassen (`src/screens/Family.tsx`).
- Aufgaben einer Person zuweisen („Wer kümmert sich?“); Erinnerungen nur für eigene oder offene Aufgaben.
- Datenbank-Regeln: geteilte Projekte samt Aufgaben und Ausgaben sind für Mitglieder sichtbar, alles andere bleibt privat (`supabase/update-3-familie.sql`).

## Kontakte & Anlaufstellen

- Bundesweite Anlaufstellen je Lebensereignis (`src/data/contacts.ts`).
- Örtliche Stellen per KI mit Websuche (Aktion `places` in `server/ai-core.ts`), 30 Tage auf dem Gerät zwischengespeichert; ohne KI: Kartensuche und Behördennummer 115.
- Knopf „Zuständiges Amt finden“ an passenden Aufgaben.
- Eigene Kontakte, mit Cloud-Abgleich ab `supabase/update-4-kontakte.sql`.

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

## Update 5: Abo und Einstellungen im Konto

1. In Supabase: **SQL Editor → New query** → Inhalt von `supabase/update-5-abo.sql` einfügen → **Run**.
2. Freischalt-Codes **nicht** ins Repository schreiben (es ist öffentlich), sondern direkt im SQL Editor anlegen:

```sql
insert into public.redeem_codes (code, tier, days, max_uses, note)
values ('MEIN-GEHEIMER-CODE', 'familie', null, 1, 'für mich');
```

- `tier`: `plus` oder `familie`
- `days`: Laufzeit in Tagen, `null` = unbegrenzt
- `max_uses`: wie oft der Code eingelöst werden darf, `null` = beliebig oft

Danach gilt das Abo im Konto auf allen Geräten. Die KI-Grenzen (Free: 5 Fragen und 1 Brief im Monat;
KI-Plan, Kosten und Ämtersuche nur mit Plus; für alle max. 40 Anfragen am Tag) prüft der Server.
Farbe, Hintergrund und die Antworten zur Situation werden ebenfalls im Konto gespeichert.

## Update 6: Admin-Rolle

1. In Supabase: **SQL Editor → New query** → Inhalt von `supabase/update-6-admin.sql` → **Run**.
2. Admin festlegen (nicht ins Repository schreiben):

```sql
insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('deine@mail.de')
on conflict do nothing;
```

Admins haben immer Livoja Familie, 200 statt 40 KI-Anfragen pro Tag und sehen im Profil den Bereich
**Admin → Statistik & Codes** (nur Zahlen, keine persönlichen Daten; Codes anlegen und deaktivieren).

## Bezahlung (Livoja Plus über Stripe)

Solange die Schlüssel fehlen, zeigt die App nur „7 Tage testen“ und „Code einlösen“. So wird die Bezahlung eingeschaltet:

1. In Supabase `supabase/update-7-bezahlung.sql` im SQL Editor ausführen. Unten erscheint ein langer Wert: in Netlify als `LIVO_BILLING_SECRET` eintragen.
2. Bei Stripe (dashboard.stripe.com) unter „Entwickler → API-Schlüssel“ den **Geheimschlüssel** (`sk_…`) kopieren und in Netlify als `STRIPE_SECRET_KEY` eintragen.
3. Bei Stripe unter „Entwickler → Webhooks → Endpunkt hinzufügen“ die Adresse `https://<deine-seite>/api/billing/webhook` eintragen und diese Ereignisse wählen: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`. Das **Signatur-Geheimnis** (`whsec_…`) in Netlify als `STRIPE_WEBHOOK_SECRET` eintragen.
4. Bei Stripe unter „Einstellungen → Billing → Kundenportal“ das Portal aktivieren (Kündigen erlauben).
5. In Netlify neu veröffentlichen.

Zum Ausprobieren erst den **Testmodus** von Stripe nutzen (Schlüssel beginnen mit `sk_test_`, Testkarte `4242 4242 4242 4242`). Kein Schlüssel gehört in den Code oder in einen Chat.
