import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { db } from '../lib/db'
import type { Quote } from '../lib/types'
import { useAction, useToast } from '../lib/ui'
import { Pin, Trash } from '../icons'

export default function Quotes() {
  const run = useAction()
  const toast = useToast()
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [text, setText] = useState('')
  const [author, setAuthor] = useState('')

  const load = useCallback(async () => {
    const q = await run(() => db.quotes())
    if (q) setQuotes(q)
  }, [run])

  useEffect(() => {
    load()
  }, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    const clean = text.trim().replace(/^["“”«»]+|["“”«»]+$/g, '')
    if (!clean) return
    const q = await run(() => db.addQuote({ text: clean, author: author.trim() }))
    if (q) {
      // Si es la primera frase, se fija automáticamente
      if (!quotes.some((x) => x.pinned)) {
        await run(() => db.pinQuote(q.id))
        q.pinned = true
      }
      setQuotes((xs) => [q, ...xs])
      setText('')
      setAuthor('')
    }
  }

  async function pin(q: Quote) {
    const target = q.pinned ? null : q.id
    const ok = await run(() => db.pinQuote(target).then(() => true))
    if (ok) {
      setQuotes((xs) => xs.map((x) => ({ ...x, pinned: x.id === target })))
      toast(target ? 'Frase fijada en «Hoy»' : 'Frase desfijada')
    }
  }

  async function remove(q: Quote) {
    const ok = await run(() => db.deleteQuote(q.id).then(() => true))
    if (ok) setQuotes((xs) => xs.filter((x) => x.id !== q.id))
  }

  const sorted = [...quotes].sort((a, b) => Number(b.pinned) - Number(a.pinned))

  return (
    <>
      <div className="head">
        <div>
          <div className="sub">Tu colección</div>
          <h1>Frases</h1>
        </div>
        <span className="pill">{quotes.length} guardadas</span>
      </div>

      <section className="sec">
        <h2 className="sec-title">Nueva frase</h2>
        <form className="add" onSubmit={add}>
          <textarea
            id="new-quote"
            className="textarea"
            style={{ fontFamily: 'var(--f-diary)', fontSize: '1rem' }}
            placeholder="Escribe o pega la frase…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            rows={3}
          />
          <div className="add-row">
            <input id="new-quote-author" className="input" placeholder="Autor (opcional)" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={120} />
            <button className="btn" disabled={!text.trim()}>
              Guardar
            </button>
          </div>
        </form>
      </section>

      <section className="sec">
        <h2 className="sec-title">
          Todas <span className="count">📌 = la que ves en «Hoy»</span>
        </h2>
        {quotes.length === 0 && <p className="empty">Guarda tu primera frase arriba. Se fijará automáticamente en la pantalla de inicio.</p>}
        <ul className="list">
          {sorted.map((q) => (
            <li key={q.id} className={'item quote-item' + (q.pinned ? ' pinned' : '')}>
              <div className="item-body">
                <p>“{q.text}”</p>
                <small>
                  {q.author ? '— ' + q.author : ''}
                  {q.pinned && <span className="chip ok" style={{ marginLeft: q.author ? 8 : 0 }}>Fijada</span>}
                </small>
              </div>
              <div className="quote-actions">
                <button
                  type="button"
                  className={'icon-btn' + (q.pinned ? ' star-on' : '')}
                  onClick={() => pin(q)}
                  aria-label={q.pinned ? 'Desfijar frase' : 'Fijar esta frase en Hoy'}
                  title={q.pinned ? 'Desfijar' : 'Fijar en «Hoy»'}
                >
                  <Pin filled={q.pinned} />
                </button>
                <button type="button" className="icon-btn" onClick={() => remove(q)} aria-label="Borrar frase">
                  <Trash />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
