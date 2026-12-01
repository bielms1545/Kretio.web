import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isDemo, seedDemoIfEmpty, supabase } from './lib/db'
import { toDay } from './lib/dates'
import { IcDiary, IcGoals, IcQuotes, IcStats, IcToday } from './icons'
import Today from './views/Today'
import Goals from './views/Goals'
import Journal from './views/Journal'
import Quotes from './views/Quotes'
import Stats from './views/Stats'

const TABS: { key: string; label: string; icon: ReactNode }[] = [
  { key: 'hoy', label: 'Hoy', icon: <IcToday /> },
  { key: 'objetivos', label: 'Objetivos', icon: <IcGoals /> },
  { key: 'diario', label: 'Diario', icon: <IcDiary /> },
  { key: 'frases', label: 'Frases', icon: <IcQuotes /> },
  { key: 'stats', label: 'Stats', icon: <IcStats /> },
]

const tabFromHash = () => {
  const h = location.hash.replace('#', '')
  return TABS.some((t) => t.key === h) ? h : 'hoy'
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(isDemo)
  const [seeded, setSeeded] = useState(!isDemo)
  const [tab, setTab] = useState(tabFromHash)

  useEffect(() => {
    if (!supabase) {
      seedDemoIfEmpty(toDay()).finally(() => setSeeded(true))
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const goTo = (t: string) => {
    if (t !== tab) {
      history.replaceState(null, '', '#' + t)
      setTab(t)
      window.scrollTo({ top: 0 })
    }
  }

  if (!authReady || !seeded) return <div className="app" />
  if (!isDemo && !session) return <Login />

  return (
    <>
      <main className="app">
        {isDemo && (
          <div className="demo-banner">
            Modo demo: los datos se guardan solo en este navegador. Configura Supabase para sincronizarlos (ver README).
          </div>
        )}
        {tab === 'hoy' && <Today goTo={goTo} />}
        {tab === 'objetivos' && <Goals />}
        {tab === 'diario' && <Journal />}
        {tab === 'frases' && <Quotes />}
        {tab === 'stats' && <Stats />}
        {!isDemo && (
          <p style={{ textAlign: 'center', marginTop: 24 }}>
            <button type="button" className="btn ghost small" onClick={() => supabase!.auth.signOut()}>
              Cerrar sesión
            </button>
          </p>
        )}
      </main>
      <nav className="nav" aria-label="Secciones">
        <div className="nav-inner">
          {TABS.map((t) => (
            <button key={t.key} type="button" className={tab === t.key ? 'on' : ''} onClick={() => goTo(t.key)} aria-current={tab === t.key ? 'page' : undefined}>
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : error.message)
    setBusy(false)
  }

  return (
    <main className="app">
      <form className="login" onSubmit={submit}>
        <h1>Diario</h1>
        <p>Entra para ver tu día.</p>
        <input id="email" className="input" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input id="password" className="input" type="password" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <div className="err">{error}</div>}
        <button className="btn" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
