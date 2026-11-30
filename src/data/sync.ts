/**
 * Abgleich zwischen diesem Gerät und dem Online-Speicher.
 *
 * Grundregel: Pro Eintrag gewinnt die jüngste Änderung (auch Löschungen).
 * Neue oder geänderte Einträge auf dem Gerät werden hochgeladen,
 * neuere Einträge aus der Cloud werden übernommen.
 */
import type { Contact, Expense, Profile, Project, SavedDocument, State, SyncTable, Task, Tombstone } from './store'

// ---------- Zeilen, wie sie in der Datenbank stehen ----------

export interface ProfileRow { id: string; name: string; city: string | null; photo: string | null; created_at: string; updated_at: string }
export interface ProjectRow {
  user_id: string; id: string; title: string; type: string; date: string | null
  budget_cents: number | null; benefits: Project['benefits'] | null; updated_at: string; deleted_at: string | null
}
export interface ExpenseRow {
  user_id: string; id: string; project_id: string; title: string; amount_cents: number; category: string
  status: string; date: string | null; note: string | null; updated_at: string; deleted_at: string | null
}
export interface TaskRow {
  user_id: string; id: string; project_id: string; title: string; note: string | null; due: string | null
  status: string; kind: string; updated_at: string; deleted_at: string | null; assignee?: string | null
}
export interface DocumentRow { user_id: string; id: string; data: Omit<SavedDocument, 'id' | 'createdAt' | 'updatedAt'>; created_at: string; updated_at: string; deleted_at: string | null }

export interface ContactRow { user_id: string; id: string; data: Omit<Contact, 'id' | 'updatedAt'>; updated_at: string; deleted_at: string | null }
export interface RemoteData { profile: ProfileRow | null; projects: ProjectRow[]; tasks: TaskRow[]; documents: DocumentRow[]; expenses: ExpenseRow[]; contacts?: ContactRow[] }

export interface PushPlan {
  profile: ProfileRow | null
  projects: ProjectRow[]
  tasks: TaskRow[]
  documents: DocumentRow[]
  expenses: ExpenseRow[]
  contacts: ContactRow[]
  /** Löschvermerke, die nach erfolgreichem Hochladen entfernt werden dürfen */
  doneTombstones: Tombstone[]
}

// ---------- Umwandlung ----------

const EPOCH = '1970-01-01T00:00:00.000Z'
const time = (iso?: string | null) => (iso ? Date.parse(iso) || 0 : 0)

const toProject = (r: ProjectRow, userId: string): Project => ({
  id: r.id, title: r.title, type: r.type as Project['type'], date: r.date ?? undefined,
  ...(r.user_id !== userId ? { ownerId: r.user_id } : {}),
  budget: r.budget_cents ?? undefined, benefits: r.benefits ?? undefined, updatedAt: r.updated_at,
})
const fromProject = (p: Project, userId: string): ProjectRow => ({
  user_id: p.ownerId ?? userId, id: p.id, title: p.title, type: p.type, date: p.date ?? null,
  budget_cents: p.budget ?? null, benefits: p.benefits ?? null, updated_at: p.updatedAt ?? EPOCH, deleted_at: null,
})

const toContact = (r: ContactRow): Contact => ({ ...r.data, id: r.id, updatedAt: r.updated_at })
const fromContact = (c: Contact, userId: string): ContactRow => {
  const { id, updatedAt, ...data } = c
  return { user_id: userId, id, data, updated_at: updatedAt ?? EPOCH, deleted_at: null }
}

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id, projectId: r.project_id, title: r.title, amount: Number(r.amount_cents), category: r.category as Expense['category'],
  status: r.status as Expense['status'], date: r.date ?? undefined, note: r.note ?? undefined, updatedAt: r.updated_at,
})
const fromExpense = (e: Expense, ownerId: string): ExpenseRow => ({
  user_id: ownerId, id: e.id, project_id: e.projectId, title: e.title, amount_cents: e.amount, category: e.category,
  status: e.status, date: e.date ?? null, note: e.note ?? null, updated_at: e.updatedAt ?? EPOCH, deleted_at: null,
})

const toTask = (r: TaskRow): Task => ({
  id: r.id, projectId: r.project_id, title: r.title, note: r.note ?? undefined, due: r.due ?? undefined,
  status: r.status as Task['status'], kind: r.kind as Task['kind'], ...(r.assignee ? { assignee: r.assignee } : {}), updatedAt: r.updated_at,
})
const fromTask = (t: Task, ownerId: string): TaskRow => ({
  user_id: ownerId, id: t.id, project_id: t.projectId, title: t.title, note: t.note ?? null, due: t.due ?? null,
  status: t.status, kind: t.kind, updated_at: t.updatedAt ?? EPOCH, deleted_at: null,
  // Spalte nur mitschicken, wenn gesetzt (ältere Datenbanken ohne Update 3 bleiben kompatibel)
  ...(t.assignee ? { assignee: t.assignee } : {}),
})

const toDocument = (r: DocumentRow): SavedDocument => ({ ...r.data, id: r.id, createdAt: r.created_at, updatedAt: r.updated_at })
const fromDocument = (d: SavedDocument, userId: string): DocumentRow => {
  const { id, createdAt, updatedAt, ...data } = d
  return { user_id: userId, id, data, created_at: createdAt, updated_at: updatedAt ?? EPOCH, deleted_at: null }
}

const toProfile = (r: ProfileRow): Profile => ({ name: r.name, city: r.city ?? undefined, photo: r.photo ?? undefined, createdAt: r.created_at, updatedAt: r.updated_at })
const fromProfile = (p: Profile, userId: string): ProfileRow => ({
  id: userId, name: p.name, city: p.city ?? null, photo: p.photo ?? null, created_at: p.createdAt, updated_at: p.updatedAt ?? EPOCH,
})

// ---------- Zusammenführen ----------

function mergeTable<L extends { id: string; updatedAt?: string }, R extends { id: string; updated_at: string; deleted_at: string | null }>(
  table: SyncTable, local: L[], remote: R[], tombstones: Tombstone[],
  toLocal: (r: R) => L, toRow: (l: L) => R,
  /** Nur lokal vorhandene Einträge, die nicht hochgeladen, sondern entfernt werden (z. B. Zugriff auf geteiltes Projekt beendet) */
  dropLocalOnly: (l: L) => boolean = () => false,
) {
  const localById = new Map(local.map((l) => [l.id, l]))
  const remoteById = new Map(remote.map((r) => [r.id, r]))
  const tombById = new Map(tombstones.filter((t) => t.table === table).map((t) => [t.id, t]))
  const ids = new Set([...localById.keys(), ...remoteById.keys(), ...tombById.keys()])

  const result: L[] = []
  const push: R[] = []
  const doneTombstones: Tombstone[] = []
  const keptTombstones: Tombstone[] = []

  for (const id of ids) {
    const l = localById.get(id)
    const r = remoteById.get(id)
    const t = tombById.get(id)
    const tl = l ? time(l.updatedAt) : -1
    const tt = t ? time(t.at) : -1
    const tr = r ? time(r.deleted_at ?? r.updated_at) : -1

    if (tr >= tl && tr >= tt) {
      // Cloud ist am neuesten (bei Gleichstand gewinnt die Cloud)
      if (r && !r.deleted_at) result.push(toLocal(r))
      if (t) doneTombstones.push(t)
    } else if (tt > tl) {
      // Auf diesem Gerät gelöscht
      if (r) { push.push({ ...r, updated_at: t!.at, deleted_at: t!.at }); keptTombstones.push(t!) }
      else doneTombstones.push(t!) // war nie in der Cloud
    } else if (!r && dropLocalOnly(l!)) {
      // Geteiltes Projekt nicht mehr sichtbar → hier entfernen statt hochladen
      if (t) doneTombstones.push(t)
    } else {
      // Auf diesem Gerät neuer oder nur hier vorhanden
      result.push(l!)
      push.push(toRow(l!))
      if (t) doneTombstones.push(t)
    }
  }
  return { result, push, doneTombstones, pendingTombstones: keptTombstones }
}

export function merge(local: State, remote: RemoteData, userId: string): { next: State; plan: PushPlan } {
  // Wem gehört welches Projekt? (geteilte Projekte gehören einer anderen Person)
  const owner = new Map<string, string>()
  for (const lp of local.projects) owner.set(lp.id, lp.ownerId ?? userId)
  for (const rp of remote.projects) owner.set(rp.id, rp.user_id)
  const ownerOf = (projectId: string) => owner.get(projectId) ?? userId
  const visibleForeign = new Set(remote.projects.filter((r) => r.user_id !== userId && !r.deleted_at).map((r) => r.id))
  const goneShared = (projectId: string) => ownerOf(projectId) !== userId && !visibleForeign.has(projectId)

  const p = mergeTable('projects', local.projects, remote.projects, local.tombstones, (r) => toProject(r, userId), (x) => fromProject(x, userId),
    (l) => !!l.ownerId && l.ownerId !== userId)
  const t = mergeTable('tasks', local.tasks, remote.tasks, local.tombstones, toTask, (x) => fromTask(x, ownerOf(x.projectId)), (l) => goneShared(l.projectId))
  const d = mergeTable('documents', local.documents, remote.documents, local.tombstones, toDocument, (x) => fromDocument(x, userId))
  const e = mergeTable('expenses', local.expenses ?? [], remote.expenses ?? [], local.tombstones, toExpense, (x) => fromExpense(x, ownerOf(x.projectId)), (l) => goneShared(l.projectId))

  let profile = local.profile
  let pushProfile: ProfileRow | null = null
  if (remote.profile && (!local.profile || time(remote.profile.updated_at) >= time(local.profile.updatedAt))) {
    profile = toProfile(remote.profile)
  } else if (local.profile) {
    pushProfile = fromProfile(local.profile, userId)
  }

  // Reihenfolge wie bisher beibehalten, neue Einträge hinten anfügen
  const order = <X extends { id: string }>(prev: X[], next: X[]) => {
    const pos = new Map(prev.map((x, i) => [x.id, i]))
    return [...next].sort((a, b) => (pos.get(a.id) ?? Infinity) - (pos.get(b.id) ?? Infinity))
  }
  // Kontakte nur abgleichen, wenn die Datenbank sie kennt (Update 4); sonst bleiben sie auf dem Gerät
  const c = remote.contacts
    ? mergeTable('contacts', local.contacts ?? [], remote.contacts, local.tombstones, toContact, (x) => fromContact(x, userId))
    : { result: local.contacts ?? [], push: [] as ContactRow[], doneTombstones: [] as Tombstone[], pendingTombstones: [] as Tombstone[] }
  const handled = new Set([...p.doneTombstones, ...t.doneTombstones, ...d.doneTombstones, ...e.doneTombstones, ...c.doneTombstones])

  return {
    next: {
      ...local,
      ownerId: userId,
      profile,
      projects: order(local.projects, p.result),
      tasks: order(local.tasks, t.result),
      documents: order(local.documents, d.result).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      expenses: order(local.expenses ?? [], e.result),
      contacts: order(local.contacts ?? [], c.result),
      tombstones: local.tombstones.filter((x) => !handled.has(x)),
    },
    plan: {
      profile: pushProfile, projects: p.push, tasks: t.push, documents: d.push, expenses: e.push, contacts: c.push,
      doneTombstones: [...p.pendingTombstones, ...t.pendingTombstones, ...d.pendingTombstones, ...e.pendingTombstones, ...c.pendingTombstones],
    },
  }
}

export const planIsEmpty = (p: PushPlan) => !p.profile && !p.projects.length && !p.tasks.length && !p.documents.length && !p.expenses.length && !p.contacts.length
