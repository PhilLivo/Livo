import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Crown, Gift, Sparkles, Users } from 'lucide-react'
import { Page } from './Screens'
import { FEATURE_TEXT, FREE, PRICES, kiUsedThisMonth, usePlan, type Feature, type Tier } from '../data/plan'

const euro = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })

const FEATURES: { text: string; free: boolean | string; plus: boolean | string; familie: boolean | string }[] = [
  { text: 'Aufgaben, Plan, Kalender & „Im Plan“', free: true, plus: true, familie: true },
  { text: 'Lebensprojekte', free: '2', plus: 'unbegrenzt', familie: 'unbegrenzt' },
  { text: 'KI-Assistent', free: `${FREE.kiPerMonth}/Monat`, plus: true, familie: true },
  { text: 'KI-Aufgabenlisten', free: false, plus: true, familie: true },
  { text: 'Briefe erklären', free: `${FREE.documents} zum Testen`, plus: true, familie: true },
  { text: 'Ämtersuche vor Ort', free: false, plus: true, familie: true },
  { text: 'Kosten mit KI schätzen', free: false, plus: true, familie: true },
  { text: 'Erinnerungen', free: '2× am Tag', plus: 'bis 7× am Tag', familie: 'bis 7× am Tag' },
  { text: 'Alle Farben & Hintergründe', free: false, plus: true, familie: true },
  { text: 'Familie & Teilen (bis 5 Personen)', free: false, plus: false, familie: true },
]

const TIER_NAME: Record<Tier, string> = { free: 'Livo Free', plus: 'Livo Plus', familie: 'Livo Familie' }

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <Check size={18} strokeWidth={2.6} className="abo-yes" />
  if (v === false) return <span className="abo-no">–</span>
  return <span className="abo-val">{v}</span>
}

export function AboScreen() {
  const plan = usePlan()
  const [params] = useSearchParams()
  const reason = params.get('grund') as Feature | null
  const [yearly, setYearly] = useState(true)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, setPending] = useState<Tier | null>(null)
  const [busy, setBusy] = useState(false)
  const trial = async () => {
    setBusy(true); const err = await plan.startTrial(); setBusy(false); setPending(null)
    setMsg(err ? { ok: false, text: err } : { ok: true, text: 'Plus ist 7 Tage freigeschaltet. Viel Spaß!' })
  }

  const price = (t: 'plus' | 'familie') => yearly ? PRICES[t].year : PRICES[t].month
  const perMonth = (t: 'plus' | 'familie') => PRICES[t].year / 12

  return (
    <Page title="Livo Abo">
      {reason && FEATURE_TEXT[reason] && !(FEATURE_TEXT[reason].tier === 'familie' ? plan.isFamily : plan.isPlus) && (
        <div className="card pad abo-reason">
          <span className="abo-reason-ic">{FEATURE_TEXT[reason].tier === 'familie' ? <Users size={20} /> : <Sparkles size={20} />}</span>
          <div><strong>{FEATURE_TEXT[reason].title}</strong><p>{FEATURE_TEXT[reason].text}</p></div>
        </div>
      )}

      {/* Aktueller Stand */}
      <div className={`card pad abo-now${plan.isPlus ? ' active' : ''}`}>
        <span className="abo-now-lbl">Dein Abo</span>
        <strong className="abo-now-name">{plan.isPlus && <Crown size={20} />} {TIER_NAME[plan.tier]}</strong>
        <span className="abo-now-sub">
          {plan.tier === 'free' ? `${Math.max(0, FREE.kiPerMonth - kiUsedThisMonth())} von ${FREE.kiPerMonth} KI-Fragen diesen Monat übrig`
            : plan.source === 'test' ? `Testzeitraum · noch ${plan.daysLeft} Tag${plan.daysLeft === 1 ? '' : 'e'}`
              : plan.source === 'code' ? 'Per Code freigeschaltet' : plan.source === 'admin' ? 'Admin · alle Funktionen' : 'Aktiv'}
        </span>
      </div>

      <div className="seg abo-seg">
        <button className={!yearly ? 'on' : ''} onClick={() => setYearly(false)}>Monatlich</button>
        <button className={yearly ? 'on' : ''} onClick={() => setYearly(true)}>Jährlich <span className="abo-save">−33 %</span></button>
      </div>

      {/* Pakete */}
      <div className="abo-plans">
        {(['plus', 'familie'] as const).map((t) => {
          const current = plan.tier === t
          return (
            <div key={t} className={`card pad abo-plan${t === 'plus' ? ' featured' : ''}${current ? ' current' : ''}`}>
              {t === 'plus' && <span className="abo-badge">Beliebt</span>}
              <span className="abo-plan-ic">{t === 'plus' ? <Sparkles size={22} /> : <Users size={22} />}</span>
              <h3>{TIER_NAME[t]}</h3>
              <p className="abo-plan-desc">{t === 'plus' ? 'Die volle KI für dich.' : 'Alles aus Plus – für bis zu 5 Personen.'}</p>
              <p className="abo-price"><b>{euro(price(t))}</b> / {yearly ? 'Jahr' : 'Monat'}</p>
              <p className="abo-price-sub">{yearly ? `nur ${euro(perMonth(t))} im Monat` : `oder ${euro(PRICES[t].year)} im Jahr`}</p>
              {current ? <span className="abo-current"><Check size={16} /> Aktiv</span>
                : <button className="btn block" onClick={() => setPending(t)}>{TIER_NAME[t]} wählen</button>}
            </div>
          )
        })}
      </div>

      {pending && (
        <div className="card pad abo-pending">
          <p><strong>{TIER_NAME[pending]}</strong> kannst du bald direkt hier buchen – die Bezahlung kommt mit der App-Store-Version.</p>
          {!plan.trialUsed && !plan.isPlus
            ? <button className="btn block" onClick={trial} disabled={busy}><Gift size={18} /> Stattdessen 7 Tage Plus gratis testen</button>
            : <p className="muted small">Hast du einen Code? Gib ihn unten ein.</p>}
          <button className="link-btn center" onClick={() => setPending(null)}>Schließen</button>
        </div>
      )}

      {!plan.isPlus && !plan.trialUsed && !pending && (
        <button className="btn block big abo-trial" onClick={trial} disabled={busy}>
          <Gift size={20} /> 7 Tage Plus gratis testen
        </button>
      )}
      {msg && <p className={msg.ok ? 'saved-note' : 'form-error'}>{msg.ok && <Check size={16} />} {msg.text}</p>}

      {/* Vergleich */}
      <h2 className="section-title small">Was ist enthalten?</h2>
      <div className="card abo-table">
        <div className="abo-row head"><span /><span>Free</span><span>Plus</span><span>Familie</span></div>
        {FEATURES.map((f) => (
          <div key={f.text} className="abo-row"><span className="abo-feat">{f.text}</span><Cell v={f.free} /><Cell v={f.plus} /><Cell v={f.familie} /></div>
        ))}
      </div>

      {/* Code */}
      <h2 className="section-title small">Code einlösen</h2>
      <form className="card pad abo-code" onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true); const err = await plan.redeem(code); setBusy(false)
        setMsg(err ? { ok: false, text: err } : { ok: true, text: 'Code eingelöst – dein Abo ist freigeschaltet.' })
        if (!err) setCode('')
      }}>
        <div className="join-row">
          <input id="abo-code" className="code-field" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setMsg(null) }} placeholder="CODE" autoCapitalize="characters" autoComplete="off" />
          <button className="btn" disabled={busy}>Einlösen</button>
        </div>
      </form>

      {plan.isPlus && !plan.isAdmin && (
        <button className="btn-danger-link abo-reset" onClick={async () => { await plan.reset(); setMsg({ ok: true, text: 'Du nutzt wieder Livo Free.' }) }}>Zurück zu Livo Free</button>
      )}
      <p className="privacy">Preise inkl. MwSt. Abos verlängern sich automatisch und sind jederzeit kündbar. Die Buchung ist in dieser Testversion noch nicht möglich. {plan.inAccount ? 'Dein Abo gilt für dein Konto auf allen Geräten.' : 'Die Freischaltung gilt nur auf diesem Gerät.'}</p>
    </Page>
  )
}
