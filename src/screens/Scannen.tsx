/**
 * „Fotografieren“: ein Knopf für allen Papierkram.
 * Die KI erkennt selbst, ob es ein Brief, ein Vertrag oder ein Ausweis ist,
 * und Livoja legt es an der richtigen Stelle ab – Fristen inklusive.
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, FileText, IdCard, Loader2, ScrollText, Sparkles } from 'lucide-react'
import { Page } from './Screens'
import { AusweisForm, VertragForm } from './Alltag'
import { showToast } from '../components/Toast'
import { takePendingDocs } from '../data/pendingDocs'
import { useStore } from '../data/store'
import { AiError, buildContext, scanFoto, type AutoScan } from '../data/ai'
import {
  AUFGABE_KEY, AUSWEIS_KEY, bereichFuer, loadList, saveList, VERTRAG_ARTEN, VERTRAG_KEY,
  type AlltagAufgabe, type Ausweis, type Vertrag,
} from '../data/alltag'

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export function ScanScreen() {
  const { profile, projects, tasks, addDocument, addTasks } = useStore()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [fehler, setFehler] = useState('')
  const [ergebnis, setErgebnis] = useState<AutoScan | null>(null)

  /** Fristen aus einem Brief gleich als Erinnerung anlegen – im passenden Projekt, im Alltag oder allgemein */
  const fristenAnlegen = (doc: NonNullable<AutoScan['brief']>) => {
    const fristen = doc.fristen.filter((f) => f.datum && !tasks.some((t) => t.title === f.titel))
    if (!fristen.length) return 0
    const projekt = projects.find((p) => p.type === doc.lebensbereich && !p.ownerId)
    const bereich = projekt ? undefined : bereichFuer([doc.titel, doc.absender, doc.zusammenfassung, ...doc.fristen.map((f) => f.titel)].join(' '))
    if (bereich) {
      const alt = loadList<AlltagAufgabe>(AUFGABE_KEY)
      const neu = fristen.filter((f) => !alt.some((a) => a.title === f.titel && !a.done)).map((f) => ({
        id: uid(), bereich, title: f.titel, due: f.datum!, note: [f.beschreibung, `Aus dem Brief: ${doc.titel}`].filter(Boolean).join(' – '),
      }))
      saveList(AUFGABE_KEY, [...alt, ...neu])
      return neu.length
    }
    addTasks(fristen.map((f) => ({
      projectId: projekt?.id ?? '', title: f.titel, note: [f.beschreibung, `Aus: ${doc.titel}`].filter(Boolean).join(' – '),
      due: f.datum!, kind: 'dokument' as const, status: 'offen' as const,
    })))
    return fristen.length
  }

  const los = async (file: File) => {
    setBusy(true); setFehler(''); setErgebnis(null)
    try {
      const r = await scanFoto('auto', file, buildContext(profile, projects, tasks))
      try { localStorage.setItem('livo-foto-genutzt', '1') } catch { /* egal */ } // große Foto-Karte auf der Startseite nicht mehr nötig
      if (r.art === 'brief' && r.brief) {
        const doc = addDocument({ ...r.brief, fileName: r.name, thumb: r.thumb })
        const n = fristenAnlegen(r.brief)
        showToast(n ? `Erkannt: Brief · ${n === 1 ? '1 Frist' : `${n} Fristen`} gespeichert` : 'Erkannt: Brief – gespeichert')
        navigate(`/dokumente/${doc.id}`, { replace: true })
        return
      }
      if ((r.art === 'ausweis' && r.ausweis) || (r.art === 'vertrag' && r.vertrag)) { setErgebnis(r); return }
      setFehler('Livoja konnte nicht erkennen, was auf dem Foto ist. Versuch es mit einem schärferen Foto bei gutem Licht.')
    } catch (e) {
      setFehler(e instanceof AiError
        ? (e.notConfigured ? 'Die Foto-Erkennung ist gerade nicht verfügbar. Bitte versuch es später noch einmal.' : e.message)
        : 'Das Foto konnte nicht gelesen werden. Bitte versuch es noch einmal.')
    } finally { setBusy(false) }
  }

  // Über den Kamera-Knopf unten gekommen: Foto sofort auswerten
  useEffect(() => {
    const nimm = () => { const f = takePendingDocs()[0]; if (f) void los(f) }
    nimm()
    window.addEventListener('livo-scan-neu', nimm)
    return () => window.removeEventListener('livo-scan-neu', nimm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fertig = (wohin: string, text: string) => { showToast(text); navigate(wohin, { replace: true }) }

  if (ergebnis?.art === 'ausweis' && ergebnis.ausweis) {
    const a = ergebnis.ausweis
    const start: Ausweis = { id: uid(), art: a.art, titel: a.art === 'sonstiges' ? a.titel : undefined, ablauf: a.ablauf ?? '' }
    return (
      <Page title="Ausweis erkannt" subtitle="Bitte kurz prüfen – dann erinnert Livoja dich rechtzeitig.">
        {a.hinweis && <p className="fs-msg scan-hinweis">{a.hinweis}</p>}
        <AusweisForm start={start} titel="Stimmt das?" ohneFoto onCancel={() => setErgebnis(null)}
          onSave={(x) => { saveList(AUSWEIS_KEY, [...loadList<Ausweis>(AUSWEIS_KEY), x]); fertig('/ausweise', 'Gespeichert – Livoja erinnert dich rechtzeitig') }} />
      </Page>
    )
  }

  if (ergebnis?.art === 'vertrag' && ergebnis.vertrag) {
    const v = ergebnis.vertrag
    const start: Vertrag = {
      id: uid(), art: v.art, name: v.name.trim() || VERTRAG_ARTEN[v.art], anbieter: v.anbieter.trim() || undefined,
      kosten: v.kosten_eur != null && v.kosten_eur > 0 ? Math.round(v.kosten_eur * 100) : undefined, turnus: v.turnus,
      ende: v.ende ?? undefined, frist: v.frist_monate && v.frist_monate > 0 ? Math.min(24, Math.round(v.frist_monate)) : v.art === 'versicherung' ? 3 : 1,
      nummer: v.nummer.trim() || undefined,
    }
    return (
      <Page title="Vertrag erkannt" subtitle="Bitte kurz prüfen – dann behält Livoja die Kündigungsfrist im Blick.">
        {v.hinweis && <p className="fs-msg scan-hinweis">{v.hinweis}</p>}
        <VertragForm start={start} titel="Stimmt das?" ohneFoto onCancel={() => setErgebnis(null)}
          onSave={(x) => { saveList(VERTRAG_KEY, [...loadList<Vertrag>(VERTRAG_KEY), x]); fertig('/vertraege', 'Vertrag gespeichert') }} />
      </Page>
    )
  }

  return (
    <Page title="Fotografieren" subtitle="Brief, Vertrag oder Ausweis – Livoja erkennt selbst, was es ist.">
      <input ref={input} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void los(f) }} />
      {busy ? (
        <section className="sf-card scan-busy" role="status">
          <Loader2 size={34} className="spin" />
          <b>Livoja liest …</b>
          <span>Das dauert meist nur ein paar Sekunden.</span>
        </section>
      ) : (
        <>
          <button className="scan-karte gross" onClick={() => input.current?.click()}>
            <span className="scan-cam"><Camera size={34} /></span>
            <span className="scan-txt"><b>Foto machen oder auswählen</b><small>auch PDFs funktionieren</small></span>
          </button>
          {fehler && <p className="form-error">{fehler}</p>}
          <div className="sf-card scan-was">
            <div><span className="sf-ico sm"><FileText size={17} /></span><span className="scan-txt"><b>Brief</b><small>Livoja erklärt ihn und merkt sich alle Fristen.</small></span></div>
            <div><span className="sf-ico sm"><ScrollText size={17} /></span><span className="scan-txt"><b>Vertrag</b><small>Kosten und Kündigungsfrist landen bei deinen Verträgen.</small></span></div>
            <div><span className="sf-ico sm"><IdCard size={17} /></span><span className="scan-txt"><b>Ausweis</b><small>Livoja erinnert dich, bevor er abläuft.</small></span></div>
          </div>
          <p className="privacy"><Sparkles size={13} /> Das Foto wird nur zum Auslesen an die KI geschickt. Bei Ausweisen und Verträgen speichert Livoja nur die erkannten Angaben, bei Briefen ein kleines Vorschaubild.</p>
        </>
      )}
    </Page>
  )
}
