import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, CreditCard, Crown, Gift, Sparkles, Users } from 'lucide-react'
import { Page } from './Screens'
import { FEATURE_TEXT, FREE, PRICES, kiUsedThisMonth, usePlan, type Feature, type Tier } from '../data/plan'

const euro = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })

const FEATURES: { text: string; free: boolean | string; plus: boolean | string; familie: boolean | string }[] = [
  { text: 'Aufgaben, Plan, Kalender & „Im Plan“', free: true, plus: true, familie: true },
  { text: 'Lebensprojekte', free: '2', plus: 'unbegrenzt', familie: 'unbegrenzt' },
  { text: 'KI-Assistent', free: `${FREE.kiPerMonth}/Monat`, plus: true, familie: true },
  { text: 'KI-Aufgabenlisten', free: false, plus: true, familie: true },
  { text: 'Briefe erklären', free: `${FREE.documents}/Monat`, plus: true, familie: true },
  { text: 'Ämtersuche vor Ort', free: false, plus: true, familie: true },
  { text: 'Kosten mit KI schätzen', free: false, plus: true, familie: true },
  { text: 'Alle Farben & Hintergründe', free: false, plus: true, familie: true },
  { text: 'Familie & Teilen (bis 5 Personen)', free: false, plus: false, familie: true },
]

const TIER_NAME: Record<Tier, string> = { free: 'Livoja Free', plus: 'Livoja Plus', familie: 'Livoja Familie' }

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

  const paid = params.get('bezahlt') === '1'
  const cancelled = params.get('abgebrochen') === '1'
  const stripe = plan.source === 'stripe'
  // Zurück von der Bezahlseite: kurz warten, bis Stripe die Zahlung gemeldet hat
  const { refresh, isPlus } = plan
  useEffect(() => {
    if (!paid || isPlus) return
    let n = 0
    const id = setInterval(() => { if (++n > 10) clearInterval(id); else refresh() }, 2000)
    return () => clearInterval(id)
  }, [paid, isPlus, refresh])
  const buy = async (t: Tier) => {
    if (!plan.billing || t !== 'plus' || !plan.inAccount) { setPending(t); return }
    setBusy(true); setMsg(null)
    const err = await plan.checkout(yearly ? 'year' : 'month')
    if (err) { setBusy(false); setMsg({ ok: false, text: err }) }
  }
  const manage = async () => {
    setBusy(true); const err = await plan.portal()
    if (err) { setBusy(false); setMsg({ ok: false, text: err }) }
  }

  const price = (t: 'plus' | 'familie') => yearly ? PRICES[t].year : PRICES[t].month
  const perMonth = (t: 'plus' | 'familie') => PRICES[t].year / 12

  return (
    <Page title="Livoja Abo">
      {reason && FEATURE_TEXT[reason] && !(FEATURE_TEXT[reason].tier === 'familie' ? plan.isFamily : plan.isPlus) && (
        <div className="card pad abo-reason">
          <span className="abo-reason-ic">{FEATURE_TEXT[reason].tier === 'familie' ? <Users size={20} /> : <Sparkles size={20} />}</span>
          <div><strong>{FEATURE_TEXT[reason].title}</strong><p>{FEATURE_TEXT[reason].text}</p></div>
        </div>
      )}

      {paid && (
        <div className="card pad abo-reason abo-thanks">
          <span className="abo-reason-ic"><Crown size={20} /></span>
          <div><strong>{plan.isPlus ? 'Danke! Livoja Plus ist aktiv.' : 'Danke! Deine Zahlung wird bestätigt …'}</strong>
            <p>{plan.isPlus ? 'Alle Plus-Funktionen sind ab sofort freigeschaltet – auf all deinen Geräten.' : 'Das dauert meist nur ein paar Sekunden.'}</p></div>
        </div>
      )}
      {cancelled && !plan.isPlus && <p className="muted small center">Bezahlung abgebrochen – es wurde nichts gebucht.</p>}

      {/* Aktueller Stand */}
      <div className={`card pad abo-now${plan.isPlus ? ' active' : ''}`}>
        <span className="abo-now-lbl">Dein Abo</span>
        <strong className="abo-now-name">{plan.isPlus && <Crown size={20} />} {TIER_NAME[plan.tier]}</strong>
        <span className="abo-now-sub">
          {plan.tier === 'free' ? `${Math.max(0, FREE.kiPerMonth - kiUsedThisMonth())} von ${FREE.kiPerMonth} KI-Fragen diesen Monat übrig`
            : plan.source === 'test' ? `Testzeitraum · noch ${plan.daysLeft} Tag${plan.daysLeft === 1 ? '' : 'e'}`
              : stripe ? `Verlängert sich automatisch${plan.until ? ` · nächste Abbuchung um den ${new Date(Date.parse(plan.until) - 3 * 86400000).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}` : ''}`
              : plan.source === 'einladung' ? `Geschenkt durch eine Einladung · noch ${plan.daysLeft} Tag${plan.daysLeft === 1 ? '' : 'e'}`
              : plan.source === 'code' ? 'Per Code freigeschaltet' : plan.source === 'admin' ? 'Admin · alle Funktionen' : 'Aktiv'}
        </span>
        {stripe && <button className="btn ghost block abo-manage" onClick={manage} disabled={busy}><CreditCard size={18} /> Abo verwalten</button>}
      </div>

      <div className="seg abo-seg">
        <button className={!yearly ? 'on' : ''} onClick={() => setYearly(false)}>Monatlich</button>
        <button className={yearly ? 'on' : ''} onClick={() => setYearly(true)}>Jährlich <span className="abo-save">−33 %</span></button>
      </div>

      {/* Pakete */}
      <div className="abo-plans">
        {(plan.tier === 'familie' ? ['plus', 'familie'] as const : ['plus'] as const).map((t) => {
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
                : <button className="btn block" onClick={() => buy(t)} disabled={busy}>{plan.billing && t === 'plus' ? `${TIER_NAME[t]} buchen` : `${TIER_NAME[t]} wählen`}</button>}
            </div>
          )
        })}
      </div>

      {pending && (
        <div className="card pad abo-pending">
          <p>{pending === 'familie' && plan.billing ? <><strong>Livoja Familie</strong> kommt bald – das gemeinsame Planen bauen wir gerade fertig. Bis dahin kannst du Livoja Plus buchen.</>
            : plan.billing && !plan.inAccount ? <>Zum Buchen brauchst du ein <strong>Livoja-Konto</strong>, damit dein Abo auf allen Geräten gilt. Melde dich unter Einstellungen → Konto an.</>
              : <><strong>{TIER_NAME[pending]}</strong> kannst du bald direkt hier buchen.</>}</p>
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
        <div className="abo-row head abo-2"><span /><span>Free</span><span>Plus</span></div>
        {/* Familie und Finanzen sind ausgeblendet (App verschlankt) – die Zeilen bleiben für später im Code */}
        {FEATURES.filter((f) => f.plus !== false && !f.text.startsWith('Kosten')).map((f) => (
          <div key={f.text} className="abo-row abo-2"><span className="abo-feat">{f.text}</span><Cell v={f.free} /><Cell v={f.plus} /></div>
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

      {plan.isPlus && !plan.isAdmin && !stripe && (
        <button className="btn-danger-link abo-reset" onClick={async () => { await plan.reset(); setMsg({ ok: true, text: 'Du nutzt wieder Livoja Free.' }) }}>Zurück zu Livoja Free</button>
      )}
      {stripe && <button className="link-btn center abo-kuendigen" onClick={manage} disabled={busy}>Verträge hier kündigen</button>}
      <p className="privacy">Preise inkl. MwSt. Abos verlängern sich automatisch und sind jederzeit zum Ende des bezahlten Zeitraums kündbar. {plan.billing ? 'Bezahlt wird sicher über Stripe (Karte, Apple Pay, Google Pay u. a.).' : 'Die Buchung ist in dieser Testversion noch nicht möglich.'} {plan.inAccount ? 'Dein Abo gilt für dein Konto auf allen Geräten.' : 'Die Freischaltung gilt nur auf diesem Gerät.'}</p>
    </Page>
  )
}
