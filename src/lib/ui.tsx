import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Check } from '../icons'

type Toast = { msg: string; err?: boolean } | null
const ToastCtx = createContext<(msg: string, err?: boolean) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = useCallback((msg: string, err = false) => {
    setToast({ msg, err })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), err ? 4000 : 2000)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast && (
        <div className={'toast' + (toast.err ? ' err' : '')} role="status">
          {toast.msg}
        </div>
      )}
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)

/** Ejecuta una acción de datos y muestra un aviso si falla. */
export function useAction() {
  const toast = useToast()
  return useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
      try {
        return await fn()
      } catch (e) {
        toast('No se pudo guardar: ' + (e instanceof Error ? e.message : 'error desconocido'), true)
        return undefined
      }
    },
    [toast],
  )
}

export function CheckBox({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" className={'ck' + (on ? ' on' : '')} onClick={onClick} aria-label={label} aria-pressed={on}>
      <Check />
    </button>
  )
}

export function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="progress-row">
      <div className={'bar' + (pct === 100 ? ' full' : '')}>
        <i style={{ width: pct + '%' }} />
      </div>
      <b>{pct}%</b>
    </div>
  )
}
