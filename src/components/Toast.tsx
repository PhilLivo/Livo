import { useEffect, useState } from 'react'

/** Kurzer Hinweis unten (z. B. „Gelöscht · Rückgängig“) */
interface ToastData { id: number; text: string; action?: { label: string; run: () => void } }
const EVENT = 'livo-toast'

export function showToast(text: string, action?: ToastData['action']) {
  window.dispatchEvent(new CustomEvent<ToastData>(EVENT, { detail: { id: Date.now(), text, action } }))
}

export function ToastHost() {
  const [toast, setToast] = useState<ToastData | null>(null)
  useEffect(() => {
    const on = (e: Event) => setToast((e as CustomEvent<ToastData>).detail)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])
  if (!toast) return null
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.action && <button onClick={() => { toast.action!.run(); setToast(null) }}>{toast.action.label}</button>}
    </div>
  )
}
