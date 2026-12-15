import { AUFGABE_KEY, loadList, useAlltagVersion, type AlltagAufgabe } from '../data/alltag'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Bell, BellOff, Check, Loader2, Share, SquarePlus, Smartphone, X } from 'lucide-react'
import { useStore } from '../data/store'
import { useCloud } from '../data/cloud'
import { usePlan } from '../data/plan'
import {
  FREQUENCIES, disablePush, enablePush, loadPushSettings, pushSupport, remindersFrom, savePushSettings, sendTestPush, setErledigtAm, syncPush, updateAppBadge,
  type PushSettings,
} from '../push'

interface Ctx { settings: PushSettings; setSettings: (s: PushSettings) => void }
const PushContext = createContext<Ctx | null>(null)
const usePush = () => useContext(PushContext)!
/** Sind Erinnerungen auf diesem Gerät eingeschaltet? */
export const usePushEnabled = () => usePush().settings.enabled

/** Hält Fristen und Zahl am App-Symbol automatisch aktuell. */
export function PushProvider({ children }: { children: ReactNode }) {
  const { tasks, projects } = useStore()
  const myId = useCloud().session?.user.id
  const [settings, setSettingsState] = useState(loadPushSettings)
  const setSettings = (s: PushSettings) => { savePushSettings(s); setSettingsState(s) }
  const last = useRef('')
  const alltag = useAlltagVersion()

  useEffect(() => { updateAppBadge(tasks) }, [tasks])

  useEffect(() => {
    if (!settings.enabled) return
    const reminders = remindersFrom(tasks, projects, myId)
    // Was zuletzt erledigt wurde (nur das Datum) – für „Diese Woche geschafft“ am Sonntag
    const seit = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)
    const erledigt = [
      ...tasks.filter((t) => t.status === 'erledigt' && t.updatedAt).map((t) => t.updatedAt!.slice(0, 10)),
      ...loadList<AlltagAufgabe>(AUFGABE_KEY).flatMap((a) => (a.done ? [a.done.slice(0, 10)] : [])),
    ].filter((d) => d >= seit).sort().reverse()
    setErledigtAm(erledigt)
    const sig = JSON.stringify([reminders, settings.times, settings.weekly, erledigt])
    if (sig === last.current) return
    const t = setTimeout(async () => {
      try {
        const known = await syncPush(settings, reminders)
        if (known) last.current = sig
        else if (pushSupport() === 'ok' && Notification.permission === 'granted') {
          // Server kennt das Gerät nicht mehr: still neu anmelden
          await enablePush(settings, reminders); last.current = sig
        }
      } catch { /* offline: beim nächsten Mal */ }
    }, 1500)
    return () => clearTimeout(t)
  }, [tasks, projects, settings, myId, alltag])

  return <PushContext.Provider value={{ settings, setSettings }}>{children}</PushContext.Provider>
}


/** Karte im Profil: Erinnerungen ein-/ausschalten, Uhrzeit, Test. */
export function ReminderSettings() {
  const plan = usePlan()
  const { tasks, projects } = useStore()
  const { settings, setSettings } = usePush()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const support = pushSupport()

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg(null)
    try { await fn() } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Etwas ist schiefgelaufen.' }) }
    finally { setBusy(false) }
  }
  const turnOn = () => run(async () => {
    setSettings(await enablePush(settings, remindersFrom(tasks, projects)))
    setMsg({ ok: true, text: `Erinnerungen sind an: ${settings.times}× am Tag, wenn etwas fällig ist.` })
  })
  const turnOff = () => run(async () => { setSettings(await disablePush(settings)); setMsg({ ok: true, text: 'Erinnerungen sind aus.' }) })
  const test = () => run(async () => { await sendTestPush(settings); setMsg({ ok: true, text: 'Test gesendet. Die Mitteilung sollte gleich erscheinen.' }) })

  return (
    <div className="card pad reminders">
      <div className="rem-head">
        <span className={`task-icon ${settings.enabled ? 'tone-green' : 'tone-orange'}`}>{settings.enabled ? <Bell size={22} /> : <BellOff size={22} />}</span>
        <div className="grow">
          <h3>Erinnerungen</h3>
          <p className="muted">{settings.enabled ? `An · ${settings.times}× am Tag` : 'Aus'}</p>
        </div>
      </div>

      {support === 'install' && (
        <IphoneAnleitung />
      )}
      {support === 'unsupported' && <p className="rem-note">Dieses Gerät oder dieser Browser unterstützt keine Mitteilungen. Auf dem iPhone ist mindestens iOS 16.4 nötig.</p>}
      {support === 'denied' && <p className="rem-note">Mitteilungen sind blockiert. Erlaube sie in den iPhone-Einstellungen unter „Mitteilungen → Livoja“.</p>}

      {support === 'ok' && (
        <>
          <p className="muted">Livoja meldet sich, wenn Aufgaben überfällig, heute oder morgen fällig sind. Die erste Erinnerung des Tages zeigt alles, spätere nur noch, was heute offen ist. Ohne Fristen bleibt es still – nur sonntags kommt auf Wunsch ein kurzer Wochenüberblick.</p>
          <div className="freq">
            {FREQUENCIES.map((f) => (
              <button key={f.times} type="button" className={`freq-opt${settings.times === f.times ? ' on' : ''}`} disabled={busy}
                onClick={() => { if (f.times > 2 && !plan.require('erinnerungen')) return; setSettings({ ...settings, times: f.times }) }}>
                <strong>{f.label}</strong><span>{f.hours}</span>
              </button>
            ))}
          </div>
          <label className="calc-toggle rem-weekly">
            <input type="checkbox" checked={settings.weekly !== false} disabled={busy} onChange={(e) => setSettings({ ...settings, weekly: e.target.checked })} />
            <span><b>Sonntags-Überblick</b><small>Sonntags um 18 Uhr: Was nächste Woche ansteht – und was du geschafft hast</small></span>
          </label>
          {settings.enabled ? (
            <div className="rem-actions">
              <button className="btn ghost" onClick={test} disabled={busy}>Test senden</button>
              <button className="btn ghost" onClick={turnOff} disabled={busy}>Ausschalten</button>
            </div>
          ) : (
            <button className="btn block" onClick={turnOn} disabled={busy}>
              {busy ? <Loader2 size={18} className="spin" /> : <Bell size={18} />} Erinnerungen einschalten
            </button>
          )}
          <p className="privacy">Für die Erinnerungen werden die Titel und Fristen deiner Aufgaben der nächsten 7 Tage auf unserem Server gespeichert.</p>
        </>
      )}
      {msg && <p className={msg.ok ? 'saved-note' : 'form-error'}>{msg.ok && <Check size={16} />} {msg.text}</p>}
    </div>
  )
}

/** Hinweis auf der Startseite, solange Erinnerungen aus sind (einmal wegklickbar). */
/** Schritt für Schritt: Livoja auf den Home-Bildschirm legen – nur dann erlaubt das iPhone Mitteilungen */
export function IphoneAnleitung() {
  return (
    <div className="rem-ios">
      <p className="rem-ios-lead">Auf dem iPhone kommen Erinnerungen nur, wenn Livoja auf deinem <b>Home-Bildschirm</b> liegt. So geht’s – dauert 20 Sekunden:</p>
      <ol>
        <li><span className="rem-ios-ico"><Share size={20} /></span><span>Unten in Safari auf <b>Teilen</b> tippen<small>das Viereck mit dem Pfeil nach oben</small></span></li>
        <li><span className="rem-ios-ico"><SquarePlus size={20} /></span><span><b>„Zum Home-Bildschirm“</b> wählen<small>evtl. etwas nach unten scrollen – dann „Hinzufügen“</small></span></li>
        <li><span className="rem-ios-ico"><Smartphone size={20} /></span><span>Livoja über das <b>neue Symbol</b> öffnen<small>und hier die Erinnerungen einschalten</small></span></li>
      </ol>
    </div>
  )
}

export function ReminderPrompt({ onOpen }: { onOpen: () => void }) {
  const { settings } = usePush()
  const { tasks } = useStore()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('livo-rem-prompt') === 'hidden' } catch { return false } })
  const support = pushSupport()
  if (settings.enabled || hidden || !tasks.some((t) => t.due && t.status !== 'erledigt') || support === 'unsupported' || support === 'denied') return null
  const hide = () => { setHidden(true); try { localStorage.setItem('livo-rem-prompt', 'hidden') } catch { /* egal */ } }
  return (
    <div className="card rem-prompt">
      <button className="rem-prompt-main" onClick={onOpen}>
        <span className="task-icon tone-orange"><Bell size={22} /></span>
        <div className="task-body"><h4>Keine Frist mehr verpassen</h4><p>{support === 'install' ? 'iPhone: so bekommst du Erinnerungen' : 'Erinnerungen einschalten'}</p></div>
      </button>
      <button className="icon-btn" onClick={hide} aria-label="Ausblenden"><X size={18} /></button>
    </div>
  )
}
