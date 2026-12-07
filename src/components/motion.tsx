import { useEffect, useRef, useState } from 'react'
import { useStore, type Task } from '../data/store'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Zahl zählt beim ersten Anzeigen bzw. bei Änderung kurz hoch. */
export function CountUp({ value, format = (n) => String(Math.round(n)), duration = 700 }: {
  value: number; format?: (n: number) => string; duration?: number
}) {
  const [shown, setShown] = useState(reduced() ? value : 0)
  const from = useRef(reduced() ? value : 0)
  useEffect(() => {
    if (reduced()) { setShown(value); return }
    const start = performance.now(); const a = from.current; const b = value
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration)
      const e = 1 - Math.pow(1 - k, 3) // weich auslaufen
      setShown(a + (b - a) * e)
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = b
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{format(shown)}</>
}

/** Konfetti über den ganzen Bildschirm (kurz, ohne Bibliothek). */
export function celebrate() {
  if (reduced()) return
  const box = document.createElement('div')
  box.className = 'confetti'
  const accent = document.documentElement.getAttribute('data-accent')
  const colors = accent === 'blau' ? ['#8eaad6', '#4c72a8', '#b9cbe6', '#7f8fbf', '#f2f5f3', '#e8cf8f']
    : accent === 'schwarz' ? ['#ffffff', '#9aa29e', '#2a2e2c', '#d4d8d6', '#f0c56a', '#5b625e']
    : accent === 'burgund' ? ['#d495a2', '#7d2e3d', '#e8c3cb', '#a8566a', '#f2f5f3', '#e8cf8f']
    : accent === 'pink' ? ['#dba0b4', '#b5627f', '#ecc6d3', '#a98bc4', '#f2f5f3', '#e8cf8f']
    : ['#7cbf9d', '#3d8b67', '#a9d3bd', '#6aa9a0', '#f2f5f3', '#e8cf8f']
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i')
    const x = Math.random() * 100
    s.style.left = `${x}vw`
    s.style.background = colors[i % colors.length]
    s.style.setProperty('--dx', `${(Math.random() - 0.5) * 160}px`)
    s.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`)
    s.style.animationDelay = `${Math.random() * 0.25}s`
    s.style.animationDuration = `${1.4 + Math.random() * 0.9}s`
    s.style.width = `${6 + Math.random() * 6}px`
    s.style.height = `${8 + Math.random() * 8}px`
    box.appendChild(s)
  }
  document.body.appendChild(box)
  setTimeout(() => box.remove(), 2600)
}

/** Abhaken mit kurzer Animation; beim letzten offenen Punkt eines Projekts gibt es Konfetti. */
export function useComplete() {
  const { tasks, projects, toggleTask } = useStore()
  const [leaving, setLeaving] = useState<string | null>(null)
  const complete = (t: Task) => {
    if (t.status === 'erledigt') { toggleTask(t.id); return }
    const last = t.projectId && projects.find((p) => p.id === t.projectId)?.type !== 'todesfall'
      && tasks.filter((x) => x.projectId === t.projectId && x.status !== 'erledigt').length === 1
    setLeaving(t.id)
    try { (navigator as Navigator & { vibrate?: (n: number) => void }).vibrate?.(12) } catch { /* egal */ }
    setTimeout(() => { toggleTask(t.id); setLeaving(null); if (last) celebrate() }, reduced() ? 0 : 420)
  }
  return { complete, leaving }
}

/** Wie weit ist gescrollt? 0 = oben, 1 = um „distance“ Pixel gescrollt (für schrumpfende Überschriften). */
export function useScrollProgress(start = 8, distance = 48) {
  const [p, setP] = useState(0)
  useEffect(() => {
    let raf = 0
    const read = () => { raf = 0; setP(Math.min(1, Math.max(0, (window.scrollY - start) / distance))) }
    const on = () => { if (!raf) raf = requestAnimationFrame(read) }
    read()
    window.addEventListener('scroll', on, { passive: true })
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [start, distance])
  return p
}
