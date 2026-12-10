import type { ReactNode } from 'react'
import { ANBIETER } from './Legal'

function S({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card pad"><h3>{title}</h3>{children}</section>
}

export const DATENSCHUTZ_STAND = 'Dezember 2026'

/** Datenschutzerklärung nach Art. 13 DSGVO. Bei neuen Diensten hier ergänzen. */
export function DatenschutzContent() {
  return (
    <div className="legal">
      <p className="muted small">Stand: {DATENSCHUTZ_STAND}</p>

      <S title="1. Kurz gesagt">
        <p>Livoja speichert nur, was für die App nötig ist. Es gibt keine Werbung, kein Tracking und keine Analyse-Dienste. Deine Daten werden nicht verkauft. Du kannst sie jederzeit herunterladen oder mit deinem Konto vollständig löschen.</p>
      </S>

      <S title="2. Verantwortlicher">
        <p>{ANBIETER.name}<br />E-Mail: <a href={`mailto:${ANBIETER.email}`}>{ANBIETER.email}</a></p>
        <p className="muted small">Weitere Angaben findest du im Impressum.</p>
      </S>

      <S title="3. Welche Daten Livoja verarbeitet">
        <ul>
          <li><strong>Konto:</strong> E-Mail-Adresse und Passwort (nur verschlüsselt gespeichert).</li>
          <li><strong>Profil:</strong> Name, optional Wohnort und Profilbild.</li>
          <li><strong>Deine Inhalte:</strong> Lebensprojekte, Aufgaben, Fristen, Notizen, Finanzen, Kontakte, erklärte Briefe (Zusammenfassung und kleines Vorschaubild, nicht das Original) und Angaben zu deiner Situation.</li>
          <li><strong>Ausweise, Verträge und Steuer-Belege:</strong> Art und Ablaufdatum deiner Ausweise (keine Ausweisnummern), deine Verträge mit Anbieter, Kosten, Laufzeit und – falls du sie einträgst – Vertragsnummer sowie Steuer-Belege mit Betrag, Datum und einem verkleinerten Foto, wenn du eins hinzufügst.</li>
          <li><strong>Mein Alltag:</strong> wiederkehrende Aufgaben wie TÜV oder Zahnarzt-Kontrolle mit Datum, Wiederholung, deiner Notiz und – falls du sie einträgst – Kosten, wer sich kümmert und einem verkleinerten Foto. Außerdem, welche Bereiche (z. B. Auto, Kinder) du ausgeblendet hast.</li>
          <li><strong>Gemeinsame Projekte:</strong> Wenn du ein Projekt teilst, sehen die eingeladenen Personen dieses Projekt und deinen Namen.</li>
          <li><strong>Technische Daten:</strong> Beim Aufruf der App verarbeitet unser Hoster automatisch IP-Adresse, Zeitpunkt und Browser-Angaben, damit die App sicher ausgeliefert werden kann.</li>
        </ul>
        <p><strong>Rechtsgrundlagen:</strong> Für die Funktionen der App Art. 6 Abs. 1 lit. b DSGVO (Nutzungsvertrag). Für technische Daten und Sicherheit Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem sicheren Betrieb).</p>
      </S>

      <S title="4. Besonders sensible Angaben">
        <p>Bei manchen Lebensereignissen trägst du vielleicht Gesundheitsdaten ein, z. B. eine Schwangerschaft, oder Briefe und Steuer-Belege (z. B. Arztrechnungen) enthalten solche Angaben. Diese verarbeitet Livoja nur mit deiner ausdrücklichen Einwilligung (Art. 9 Abs. 2 lit. a DSGVO), die du bei der Registrierung gibst. Du kannst sie jederzeit widerrufen, indem du die Angaben löschst oder dein Konto löschst.</p>
      </S>

      <S title="5. Hosting und Speicherung">
        <p><strong>Netlify</strong> (Netlify, Inc., USA) stellt die App bereit, verarbeitet die technischen Daten aus Abschnitt 3 und speichert für die Erinnerungen die Titel und Fristen deiner Aufgaben der nächsten 7 Tage – dazu gehören auch Hinweise auf ablaufende Ausweise und Kündigungsfristen. Außerdem gehen Nachrichten aus dem Kontakt- und Feedback-Formular über Netlify an mich.</p>
        <p><strong>Supabase</strong> (Supabase, Inc., USA) speichert dein Konto und deine Inhalte auf Servern in Frankfurt am Main. Nur so kannst du Livoja auf mehreren Geräten nutzen und Projekte teilen.</p>
        <p><strong>Stripe</strong> (Stripe Payments Europe, Ltd., Irland) wickelt die Bezahlung von Livoja Plus ab. Wenn du ein Abo buchst, gibst du deine Zahlungsdaten direkt bei Stripe ein – Livoja sieht sie nie. Livoja erhält von Stripe nur, ob und bis wann dein Abo bezahlt ist, sowie eine Kundennummer. Rechtsgrundlage ist die Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Stripe ist für die Zahlung selbst eigener Verantwortlicher und muss Zahlungsdaten aus gesetzlichen Gründen aufbewahren.</p>
        <p>Mit Netlify und Supabase bestehen Verträge zur Auftragsverarbeitung (Art. 28 DSGVO).</p>
      </S>

      <S title="6. Künstliche Intelligenz">
        <p>Wenn du eine KI-Funktion nutzt, z. B. den Assistenten, den KI-Plan, die Kostenschätzung, die Suche nach Anlaufstellen, das Erklären eines Briefes oder das Auslesen eines Ausweis- bzw. Vertragsfotos, werden die dafür nötigen Inhalte an <strong>Anthropic</strong> (Anthropic, PBC, USA) übermittelt. Das sind deine Frage bzw. der Brief sowie zum Verständnis dein Name, Wohnort, deine Projekte und Aufgaben.</p>
        <p>Anthropic verwendet diese Daten nicht zum Training seiner Modelle und speichert sie nur für eine begrenzte Zeit, z. B. zur Missbrauchserkennung. Die KI wird nur aktiv, wenn du sie selbst startest.</p>
        <p><strong>Ausweis- und Vertragsfotos:</strong> Wenn du „Foto“ bzw. „fotografieren“ wählst, wird das Foto nur an Anthropic geschickt, um das Ablaufdatum bzw. Kosten, Laufzeit und Kündigungsfrist herauszulesen. Livoja speichert das Foto nicht; übernommen werden nur die erkannten Angaben, die du vor dem Speichern prüfen kannst. Namen und Ausweisnummern werden nicht übernommen.</p>
        <p><strong>Tipp:</strong> Schwärze in Briefen Angaben, die für die Erklärung nicht nötig sind, z. B. Kontonummern.</p>
      </S>

      <S title="7. Übermittlung in die USA">
        <p>Netlify, Supabase und Anthropic sind US-Unternehmen; Stripe kann Daten an die Stripe, Inc. in den USA weitergeben. Die Übermittlung ist abgesichert über das EU-US Data Privacy Framework, soweit der Anbieter zertifiziert ist, und über EU-Standardvertragsklauseln (Art. 46 DSGVO).</p>
      </S>

      <S title="8. Erinnerungen (Mitteilungen)">
        <p>Wenn du Erinnerungen einschaltest, gibt dein Gerät eine Push-Adresse an Livoja weiter. Die Mitteilungen werden über den Push-Dienst deines Geräts zugestellt, also Apple, Google oder Mozilla. Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), die du jederzeit durch Ausschalten der Erinnerungen widerrufen kannst.</p>
      </S>

      <S title="9. Kalender, Musterbriefe und Rechner">
        <p><strong>Fristen in den Kalender:</strong> Für die Kalenderdatei werden Titel, Notizen und Fristen deiner offenen Aufgaben einmalig über unseren Hoster Netlify an dein Gerät zurückgegeben. Dabei wird nichts gespeichert. Die Termine landen danach in deinem eigenen Kalender.</p>
        <p><strong>Musterbriefe und Rechner:</strong> Was du dort eingibst, z. B. Adresse, Empfänger oder Einkommen, bleibt nur auf diesem Gerät und wird nicht an Livoja übertragen.</p>
      </S>

      <S title="10. Speicher auf deinem Gerät">
        <p>Livoja legt Daten im Speicher deines Browsers ab, z. B. deine Einstellungen, Farbe, Abo-Status und eine Kopie deiner Inhalte für die Nutzung ohne Internet. Das ist technisch nötig (§ 25 Abs. 2 TDDDG). Es werden keine Cookies zu Werbe- oder Analysezwecken verwendet. Schriftarten werden direkt von Livoja geladen, nicht von Google.</p>
      </S>

      <S title="11. Kontakt- und Feedback-Formular">
        <p>Wenn du mir schreibst, verarbeite ich deine Angaben nur, um deine Anfrage zu beantworten oder Livoja zu verbessern (Art. 6 Abs. 1 lit. b bzw. f DSGVO). Beim Feedback werden zusätzlich die App-Version und der Gerätetyp mitgeschickt. Die Nachrichten lösche ich, sobald sie erledigt sind.</p>
      </S>

      <S title="12. Wie lange Daten gespeichert werden">
        <p>Deine Inhalte bleiben gespeichert, bis du sie löschst oder dein Konto löschst. Beim Löschen des Kontos werden alle Inhalte auf dem Server entfernt. Technische Protokolle löscht der Hoster nach kurzer Zeit automatisch.</p>
      </S>

      <S title="13. Deine Rechte">
        <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO). Vieles kannst du direkt in der App erledigen:</p>
        <ul>
          <li><strong>Herunterladen:</strong> Profil → Meine Daten</li>
          <li><strong>Löschen:</strong> Profil → Konto &amp; Sicherheit → Konto löschen</li>
        </ul>
        <p>Für alles andere schreib mir einfach. Erteilte Einwilligungen kannst du jederzeit für die Zukunft widerrufen. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. bei der Behörde deines Bundeslandes.</p>
      </S>

      <S title="14. Statistik für den Betrieb">
        <p>Für den Betrieb wertet Livoja nur Gesamtzahlen aus, z. B. wie viele Konten, Projekte oder KI-Anfragen es gibt. Diese Zahlen lassen keine Rückschlüsse auf einzelne Personen zu (Art. 6 Abs. 1 lit. f DSGVO). Es gibt kein Tracking und keine Analyse-Dienste.</p>
      </S>

      <S title="15. Alter">
        <p>Livoja richtet sich an Personen ab 16 Jahren.</p>
      </S>
    </div>
  )
}
