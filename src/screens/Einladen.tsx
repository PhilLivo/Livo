/** Freunde einladen: eigener Link, beide bekommen 1 Monat Livoja Plus. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, Gift, Share2, Users } from 'lucide-react'
import { Page } from './Screens'
import { cloudEnabled, supabase, useCloud } from '../data/cloud'
import { einladeLink } from '../data/einladen'
import { showToast } from '../components/Toast'

export function EinladenScreen() {
  const cloud = useCloud()
  const angemeldet = cloudEnabled && !!cloud.session
  const [code, setCode] = useState<string | null>(null)
  const [anzahl, setAnzahl] = useState(0)
  const [status, setStatus] = useState<'laedt' | 'ok' | 'fehlt'>(angemeldet ? 'laedt' : 'fehlt')
  const [kopiert, setKopiert] = useState(false)

  useEffect(() => {
    if (!angemeldet || !supabase) return
    supabase.rpc('my_invite').then(({ data, error }) => {
      if (error || !data) { setStatus('fehlt'); return }
      const d = data as { code: string; count: number }
      setCode(d.code); setAnzahl(d.count); setStatus('ok')
    })
  }, [angemeldet])

  const link = einladeLink(code ?? undefined)
  const text = code
    ? `Ich nutze Livoja für meinen Papierkram: Brief fotografieren, Livoja erklärt ihn und merkt sich die Fristen. Mit meinem Link bekommst du 1 Monat Livoja Plus geschenkt:`
    : `Ich nutze Livoja für meinen Papierkram: Brief fotografieren, Livoja erklärt ihn und merkt sich die Fristen. Schau mal:`

  const teilen = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'Livoja', text, url: link }); return }
    } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return }
    kopieren()
  }
  const kopieren = async () => {
    try { await navigator.clipboard.writeText(`${text} ${link}`); setKopiert(true); showToast('Link kopiert'); setTimeout(() => setKopiert(false), 2500) }
    catch { showToast('Kopieren hat nicht geklappt') }
  }
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`

  return (
    <Page title="Freunde einladen">
      <div className="ei-hero">
        <span className="ei-geschenk"><Gift size={30} /></span>
        <h2>{status === 'ok' ? 'Schenk einen Monat – bekomm einen Monat' : 'Empfiehl Livoja weiter'}</h2>
        <p>{status === 'ok'
          ? 'Wer sich mit deinem Link ein Konto erstellt, bekommt 1 Monat Livoja Plus. Und du auch – für jede Person, bis zu 12 Monate.'
          : 'Kennst du jemanden, dem Papierkram über den Kopf wächst? Schick ihm Livoja.'}</p>
      </div>

      {status === 'ok' && code && (
        <div className="card pad ei-code">
          <small>Dein Einladungs-Code</small>
          <b>{code}</b>
          <button className="ei-kopieren" onClick={kopieren}>{kopiert ? <><Check size={16} /> Kopiert</> : <><Copy size={16} /> Link kopieren</>}</button>
        </div>
      )}

      <button className="btn block big" onClick={teilen} disabled={status === 'laedt'}><Share2 size={18} /> Einladung teilen</button>
      <a className="btn ghost block ei-wa" href={whatsapp} target="_blank" rel="noopener noreferrer">Per WhatsApp schicken</a>

      {status === 'ok' && (
        <div className="card pad ei-stand">
          <span className="ei-stand-ico"><Users size={18} /></span>
          <div><b>{anzahl === 0 ? 'Noch niemand dabei' : `${anzahl} ${anzahl === 1 ? 'Person' : 'Personen'} dabei`}</b>
            <small>{anzahl === 0 ? 'Sobald sich jemand anmeldet, bekommt ihr beide euren Monat.' : `Du hast ${Math.min(anzahl, 12)} ${Math.min(anzahl, 12) === 1 ? 'Monat' : 'Monate'} Livoja Plus geschenkt bekommen.`}</small></div>
        </div>
      )}
      {!angemeldet && cloudEnabled && <p className="muted small ei-hinweis">Mit einem Livoja-Konto bekommst du für jede Einladung 1 Monat Livoja Plus. <Link to="/einstellungen/konto">Zum Konto</Link></p>}
      {status === 'ok' && <p className="muted small ei-hinweis">Gilt für neue Konten. Bezahlst du schon für Livoja Plus, läuft dein Abo einfach normal weiter.</p>}
    </Page>
  )
}
