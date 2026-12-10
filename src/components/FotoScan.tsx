import { useState } from 'react'
import { Camera, Loader2, Sparkles } from 'lucide-react'
import { AiError, scanFoto, type AusweisScan, type VertragScan } from '../data/ai'

type Props =
  | { what: 'ausweis'; onResult: (r: AusweisScan) => void; klein?: boolean }
  | { what: 'vertrag'; onResult: (r: VertragScan) => void; klein?: boolean }

/**
 * „Mit Foto ausfüllen“: Foto machen, die KI liest Ablaufdatum bzw. Vertragsdaten heraus.
 * Das Foto wird nur zum Auslesen geschickt und nirgends gespeichert.
 */
export function FotoScan(props: Props) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; fehler?: boolean } | null>(null)
  const ausweis = props.what === 'ausweis'

  const los = async (file: File) => {
    setBusy(true); setMsg(null)
    try {
      if (props.what === 'ausweis') {
        const r = await scanFoto('ausweis', file)
        props.onResult(r)
        setMsg(r.ablauf ? { text: r.hinweis || 'Erkannt – bitte kurz prüfen.' } : { text: r.hinweis || 'Das Ablaufdatum war nicht lesbar. Versuch es mit einem schärferen Foto oder trag es von Hand ein.', fehler: true })
      } else {
        const r = await scanFoto('vertrag', file)
        props.onResult(r)
        setMsg({ text: r.hinweis || 'Erkannt – bitte kurz prüfen.' })
      }
    } catch (e) {
      const text = e instanceof AiError
        ? (e.notConfigured ? 'Die Foto-Erkennung ist gerade nicht verfügbar. Bitte trag es von Hand ein.' : e.message)
        : 'Das Foto konnte nicht gelesen werden. Bitte trag es von Hand ein.'
      setMsg({ text, fehler: true })
    } finally { setBusy(false) }
  }

  return (
    <div className={`fs-wrap${props.klein ? ' klein' : ''}`}>
      <label className={`fs-btn${busy ? ' busy' : ''}`} aria-busy={busy}>
        {busy ? <Loader2 size={props.klein ? 16 : 19} className="spin" /> : <Camera size={props.klein ? 16 : 19} />}
        <span>
          {busy ? 'Livoja liest …' : props.klein ? 'Foto' : ausweis ? 'Ausweis fotografieren' : 'Vertrag fotografieren'}
          {!props.klein && !busy && <small><Sparkles size={12} /> {ausweis ? 'Ablaufdatum wird automatisch erkannt' : 'Kosten und Fristen werden automatisch erkannt'}</small>}
        </span>
        <input type="file" accept={ausweis ? 'image/*' : 'image/*,application/pdf'} capture={ausweis ? 'environment' : undefined} hidden disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void los(f) }} />
      </label>
      {msg && <p className={`fs-msg${msg.fehler ? ' fehler' : ''}`} role="status">{msg.text}</p>}
    </div>
  )
}
