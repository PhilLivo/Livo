# E-Mail-Vorlagen für Supabase (Deutsch)

In Supabase unter **Authentication → Emails → Templates** einfügen.
Funktioniert erst, wenn eigener E-Mail-Versand (SMTP) eingerichtet ist.

---

## Confirm signup

**Subject:** `Bitte bestätige deine E-Mail-Adresse für Fristo`

**Body (Message):**

```html
<div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0e1512;">
  <h2 style="margin: 0 0 12px;">Willkommen bei Fristo!</h2>
  <p style="line-height: 1.5;">Bitte bestätige deine E-Mail-Adresse, damit dein Konto aktiv wird.</p>
  <p style="margin: 28px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #14a06a; color: #ffffff; padding: 14px 22px; border-radius: 12px; text-decoration: none; font-weight: 600;">E-Mail-Adresse bestätigen</a>
  </p>
  <p style="line-height: 1.5; color: #637069; font-size: 14px;">Danach meldest du dich in der Fristo-App mit deiner E-Mail-Adresse und deinem Passwort an.</p>
  <p style="line-height: 1.5; color: #637069; font-size: 14px;">Du hast kein Konto bei Fristo erstellt? Dann kannst du diese E-Mail einfach ignorieren.</p>
</div>
```

---

## Reset password

**Subject:** `Passwort zurücksetzen – Fristo`

**Body (Message):**

```html
<div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0e1512;">
  <h2 style="margin: 0 0 12px;">Passwort zurücksetzen</h2>
  <p style="line-height: 1.5;">Du hast ein neues Passwort für Fristo angefordert. Tippe auf den Knopf und leg ein neues Passwort fest.</p>
  <p style="margin: 28px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #14a06a; color: #ffffff; padding: 14px 22px; border-radius: 12px; text-decoration: none; font-weight: 600;">Neues Passwort festlegen</a>
  </p>
  <p style="line-height: 1.5; color: #637069; font-size: 14px;">Der Link ist 1 Stunde gültig und funktioniert nur einmal.</p>
  <p style="line-height: 1.5; color: #637069; font-size: 14px;">Du hast das nicht angefordert? Dann ignoriere diese E-Mail. Dein Passwort bleibt unverändert.</p>
</div>
```
