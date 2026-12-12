/**
 * The Gemini debate, folded away under one line. Open it to see what each of
 * the three interpreters proposed and which one the judge picked.
 */

import { shortModelName, type DebateProgress } from '../lib/translateClient'

interface Props {
  progress: DebateProgress
  /** True while the request is still running. */
  active: boolean
}

export function DebatePanel({ progress, active }: Props) {
  const { candidates, verdict } = progress
  if (candidates.length === 0 && !active) return null

  if (active) {
    return (
      <p className="debate__status">
        <span className="spinner" aria-hidden="true" />
        Gemini is translating…
      </p>
    )
  }

  const allFailed = candidates.length > 0 && candidates.every((c) => c.failed)
  if (allFailed) return <p className="debate__status">Gemini unavailable · fallback shown</p>

  return (
    <details className="debate">
      <summary className="debate__summary">How Gemini chose this</summary>
      <ol className="debate__agents">
        {candidates.map((c) => {
          const chosen = verdict?.choice === c.index
          return (
            <li key={c.index} className={`debate__agent${chosen ? ' debate__agent--chosen' : ''}`}>
              <span className="debate__model">
                {shortModelName(c.model)}
                {chosen && <span className="debate__chosen-tag">picked</span>}
              </span>
              <span className={c.failed ? 'debate__failed' : 'debate__sentence'}>
                {c.failed ? 'no answer' : c.sentence}
              </span>
            </li>
          )
        })}
      </ol>
    </details>
  )
}
