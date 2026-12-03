import { useEffect, useState } from 'react'
import { loadLook, LOOK_EVENT, type Look } from '../theme'

/** Aktuelles Design („sanft“ oder „klassisch“), aktualisiert sich beim Umschalten. */
export function useLook(): Look {
  const [look, setLook] = useState<Look>(loadLook)
  useEffect(() => {
    const on = () => setLook(loadLook())
    window.addEventListener(LOOK_EVENT, on)
    return () => window.removeEventListener(LOOK_EVENT, on)
  }, [])
  return look
}
