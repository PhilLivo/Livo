import type { Profile, Task, TaskStatus } from '../data/store'
import { daysUntil } from '../data/templates'

export function ProgressRing({ value, size = 128, stroke = 10 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--track)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          stroke="var(--green)" strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset .6s ease' }}
        />
      </svg>
      <span className="ring-label">{Math.round(value)} %</span>
    </div>
  )
}

export function Bar({ value }: { value: number }) {
  return (
    <div className="bar">
      <div className="bar-fill" style={{ width: `${value}%` }} />
    </div>
  )
}

const STATUS_LABEL: Record<TaskStatus, string> = { offen: 'Offen', geplant: 'Geplant', erledigt: 'Erledigt' }

export function StatusPill({ task }: { task: Pick<Task, 'status' | 'due'> }) {
  if (task.status !== 'erledigt' && task.due && daysUntil(task.due) < 0)
    return <span className="pill pill-ueberfaellig">Überfällig</span>
  return <span className={`pill pill-${task.status}`}>{STATUS_LABEL[task.status]}</span>
}

export function initials(name: string) {
  return name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
}

export function Avatar({ profile, size = 52 }: { profile: Pick<Profile, 'name' | 'photo'> | null; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {profile?.photo ? <img src={profile.photo} alt="" /> : initials(profile?.name ?? '')}
    </span>
  )
}

/** Illustration als Platzhalter für Projektbilder (später durch Fotos ersetzbar). */
export function HouseArt() {
  return (
    <svg viewBox="0 0 170 120" className="house-art" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bcd6ea" />
          <stop offset="1" stopColor="#eef4f7" />
        </linearGradient>
      </defs>
      <rect width="170" height="120" fill="url(#sky)" />
      <rect y="98" width="170" height="22" fill="#6c9a5b" />
      <circle cx="22" cy="86" r="16" fill="#4f7d44" />
      <circle cx="152" cy="84" r="18" fill="#4f7d44" />
      <rect x="40" y="38" width="96" height="62" fill="#f3f1ec" />
      <rect x="40" y="32" width="100" height="8" fill="#3d4246" />
      <rect x="90" y="56" width="50" height="44" fill="#e6e2da" />
      <rect x="86" y="52" width="58" height="6" fill="#3d4246" />
      {[[48, 46], [66, 46], [48, 72], [66, 72], [98, 64], [118, 64]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="14" height="20" fill="#f4b45f" stroke="#3d4246" strokeWidth="2" />
      ))}
      <rect x="108" y="86" width="12" height="14" fill="#5a4636" />
    </svg>
  )
}
