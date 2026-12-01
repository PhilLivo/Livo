import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, Loader2, LogOut, Share2, UserMinus, UserPlus, Users } from 'lucide-react'
import { Page } from './Screens'
import { ProjectArt } from './Home'
import { cloudEnabled, familyErrorText, useCloud, type Participant } from '../data/cloud'
import { LIFE_EVENTS, useStore, type Project, type Task } from '../data/store'
import { initials } from '../components/ui'
import { usePlan } from '../data/plan'

/** Kleine runde Namenskürzel der Beteiligten */
export function People({ people, max = 4 }: { people: Participant[]; max?: number }) {
  return (
    <span className="people">
      {people.slice(0, max).map((p) => <span key={p.id} className={`person${p.isMe ? ' me' : ''}`} title={p.name}>{initials(p.name)}</span>)}
      {people.length > max && <span className="person more">+{people.length - max}</span>}
    </span>
  )
}

export function FamilyScreen() {
  const { projects } = useStore()
  const cloud = useCloud()
  const own = projects.filter((p) => !p.ownerId)
  const shared = projects.filter((p) => p.ownerId)

  if (!cloudEnabled) return (
    <Page title="Familie">
      <div className="card empty"><span className="task-icon tone-green"><Users /></span><h3>Gemeinsam planen</h3>
        <p className="muted">Zum Teilen von Projekten brauchst du ein Livo-Konto.</p></div>
    </Page>
  )

  return (
    <Page title="Familie">
      <p className="muted fam-intro">Teile ein Lebensprojekt mit Partner:in oder Familie. Ihr seht und bearbeitet gemeinsam Aufgaben und Finanzen. Alles andere bleibt privat.</p>

      {!cloud.family.supported && cloud.status !== 'syncing' && (
        <p className="error-detail"><strong>Datenbank-Update nötig:</strong> Bitte in Supabase die Datei <code>supabase/update-3-familie.sql</code> ausführen, dann funktioniert das Teilen.</p>
      )}

      <JoinCard />

      <h2 className="section-title small">Deine Projekte teilen</h2>
      {own.length === 0 && <p className="muted">Du hast noch kein eigenes Lebensprojekt.</p>}
      <div className="task-list">{own.map((p) => <OwnProject key={p.id} project={p} />)}</div>

      {shared.length > 0 && (
        <>
          <h2 className="section-title small">Mit dir geteilt</h2>
          <div className="task-list">{shared.map((p) => <SharedProject key={p.id} project={p} />)}</div>
        </>
      )}
    </Page>
  )
}

function JoinCard() {
  const { acceptInvite } = useCloud()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <form className="card pad join" onSubmit={async (e) => {
      e.preventDefault()
      const c = code.replace(/[\s-]/g, '').toUpperCase()
      if (c.length < 6) { setMsg({ ok: false, text: 'Bitte gib den Code aus der Einladung ein.' }); return }
      setBusy(true); setMsg(null)
      try { const title = await acceptInvite(c); setMsg({ ok: true, text: `Du bist jetzt bei „${title}“ dabei.` }); setCode('') }
      catch (err) { setMsg({ ok: false, text: familyErrorText(err) }) }
      finally { setBusy(false) }
    }}>
      <h3>Einladung erhalten?</h3>
      <div className="join-row">
        <input id="invite-code" className="code-field" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setMsg(null) }}
          placeholder="CODE" autoCapitalize="characters" autoComplete="off" maxLength={12} />
        <button className="btn" disabled={busy}>{busy ? <Loader2 size={18} className="spin" /> : 'Beitreten'}</button>
      </div>
      {msg && <p className={msg.ok ? 'saved-note' : 'form-error'}>{msg.ok && <Check size={16} />} {msg.text}</p>}
    </form>
  )
}

function OwnProject({ project }: { project: Project }) {
  const plan = usePlan()
  const { participants, createInvite, removeMember } = useCloud()
  const people = participants(project)
  const others = people.filter((p) => !p.isMe)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)

  const invite = async () => {
    if (!plan.require('familie')) return
    setBusy(true); setError('')
    try { setCode(await createInvite(project.id)) } catch (err) { setError(familyErrorText(err)) } finally { setBusy(false) }
  }
  const text = `Hallo! Plane mit mir „${project.title}“ in Livo.\n1. Öffne ${location.origin}\n2. Konto erstellen\n3. Familie → Code eingeben: ${code}`
  const share = async () => {
    try { await navigator.share({ title: 'Einladung zu Livo', text }) } catch { /* abgebrochen */ }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setError('Kopieren ging nicht. Bitte den Code abschreiben.') }
  }

  return (
    <div className="card pad fam-project">
      <div className="fam-head">
        <ProjectArt project={project} />
        <div className="grow">
          <h3>{project.title}</h3>
          <p className="muted">{others.length ? `Geteilt mit ${others.map((o) => o.name).join(', ')}` : `${LIFE_EVENTS[project.type].label} · nur du`}</p>
        </div>
        <People people={people} />
      </div>

      {others.map((o) => (
        <div key={o.id} className="member-row">
          <span className="person">{initials(o.name)}</span><span className="grow">{o.name}</span>
          {confirm === o.id ? (
            <span className="member-confirm">
              <button className="btn ghost small" onClick={() => setConfirm(null)}>Abbrechen</button>
              <button className="btn danger small" onClick={async () => { try { await removeMember(project.id, o.id) } catch (err) { setError(familyErrorText(err)) } setConfirm(null) }}>Entfernen</button>
            </span>
          ) : <button className="icon-btn" onClick={() => setConfirm(o.id)} aria-label={`${o.name} entfernen`}><UserMinus size={18} /></button>}
        </div>
      ))}

      {code ? (
        <div className="invite-box">
          <p className="muted">Einladungscode – 7 Tage gültig, einmal verwendbar:</p>
          <p className="invite-code">{code.slice(0, 4)} {code.slice(4)}</p>
          <div className="rem-actions">
            {'share' in navigator ? <button className="btn" onClick={share}><Share2 size={18} /> Teilen</button> : null}
            <button className="btn ghost" onClick={copy}>{copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Kopiert' : 'Kopieren'}</button>
          </div>
        </div>
      ) : (
        <button className="btn ghost block" onClick={invite} disabled={busy}>
          {busy ? <Loader2 size={18} className="spin" /> : <UserPlus size={18} />} Person einladen
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}

function SharedProject({ project }: { project: Project }) {
  const { participants, leaveProject } = useCloud()
  const people = participants(project)
  const owner = people.find((p) => p.isOwner)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="card pad fam-project">
      <Link to={`/projekt/${project.id}`} className="fam-head">
        <ProjectArt project={project} />
        <div className="grow">
          <h3>{project.title}</h3>
          <p className="muted">Von {owner?.name ?? 'jemandem'} geteilt</p>
        </div>
        <People people={people} />
      </Link>
      {!confirm ? (
        <button className="btn-danger-link" onClick={() => setConfirm(true)}><LogOut size={18} /> Projekt verlassen</button>
      ) : (
        <div className="confirm">
          <p>„{project.title}“ verlassen? Du siehst das Projekt dann nicht mehr. Die Daten bleiben bei {owner?.name ?? 'der Besitzerin'} erhalten.</p>
          <div className="confirm-row">
            <button className="btn ghost" onClick={() => setConfirm(false)}>Abbrechen</button>
            <button className="btn danger" onClick={async () => { try { await leaveProject(project) } catch (err) { setError(familyErrorText(err)); setConfirm(false) } }}>Verlassen</button>
          </div>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}

/** Kürzel der zuständigen Person an einer Aufgabe */
export function AssigneeChip({ task }: { task: Task }) {
  const { session, family } = useCloud()
  const { profile } = useStore()
  if (!task.assignee) return null
  const me = task.assignee === session?.user.id
  const name = me ? profile?.name ?? 'Ich' : family.names[task.assignee] ?? '?'
  return <span className={`person small${me ? ' me' : ''}`} title={me ? 'Du kümmerst dich' : `${name} kümmert sich`}>{initials(name)}</span>
}
