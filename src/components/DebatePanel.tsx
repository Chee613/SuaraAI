/**
 * The debate, shown in full underneath the translation.
 *
 * Every interpreter's answer is on screen from the moment its model replies,
 * with the judge's pick marked. Rows fill in individually rather than all at
 * once, so a slow model does not hold up the two that already answered.
 *
 * This used to be a collapsed accordion, on the reasoning that the finished
 * sentence is the point and the machinery behind it should not compete with it.
 * That was the wrong call for this app: the multi-model debate IS the thing
 * worth showing, and hiding it behind a control meant it was never seen. It is
 * open, always, with no toggle to find.
 */

import { shortModelName, STAGE_LABELS, type DebateProgress } from '../lib/translateClient'

interface Props {
  progress: DebateProgress
  /** True while the request is still running. */
  active: boolean
}

export function DebatePanel({ progress, active }: Props) {
  const { candidates, verdict, stage } = progress
  if (candidates.length === 0 && !active) return null

  const answered = candidates.filter((c) => c.sentence !== null).length
  const failed = candidates.filter((c) => c.failed).length

  const heading = active
    ? STAGE_LABELS[stage] || 'Gemini interpreters at work…'
    : `Gemini debate: ${answered} of ${candidates.length} interpreters answered`

  return (
    <section className="debate">
      <div className="debate__header-row">
        <h3 className="debate__heading">
          {active && <span className="spinner" aria-hidden="true" />}
          {heading}
        </h3>
        <span className="debate__gonka-tag" title="Three Gemini models interpret, a fourth Gemini call judges">
          Gemini API
        </span>
      </div>

      <ol className="debate__agents">
        {candidates.map((c) => {
          const chosen = verdict?.choice === c.index
          return (
            <li
              key={c.index}
              className={`debate__agent${chosen ? ' debate__agent--chosen' : ''}`}
            >
              <div className="debate__model-row">
                <span className="debate__model">
                  {shortModelName(c.model)}
                  {chosen && <span className="debate__chosen-tag">judge's pick</span>}
                </span>
                {c.requestId && (
                  <span
                    className="debate__req-badge"
                    title={`Request ID: ${c.requestId}`}
                  >
                    req:{c.requestId.length > 20 ? c.requestId.slice(0, 18) + '…' : c.requestId}
                  </span>
                )}
              </div>
              {c.failed ? (
                <span className="debate__failed">unavailable / timed out</span>
              ) : c.sentence ? (
                <span className="debate__sentence">{c.sentence}</span>
              ) : (
                <span className="debate__pending">thinking…</span>
              )}
            </li>
          )
        })}
      </ol>

      {verdict && (
        <div className="debate__verdict-block">
          <p className="debate__verdict">
            <strong>Judge ({verdict.model ?? 'Gemini'}):</strong> {verdict.reason || 'picked the most faithful reading'}
          </p>
          {verdict.requestId && (
            <span className="debate__verdict-req" title={`Judge request ID: ${verdict.requestId}`}>
              Judge Req ID: {verdict.requestId}
            </span>
          )}
        </div>
      )}

      {failed > 0 && failed === candidates.length && !active && (
        <p className="debate__note">
          Gemini did not answer (no network, or the API key has no credit), so a fallback
          sentence is shown.
        </p>
      )}

      {failed > 0 && failed < candidates.length && (
        <p className="debate__note">
          {failed} interpreter{failed > 1 ? 's' : ''} did not answer in time — the judge chose
          among the rest.
        </p>
      )}
    </section>
  )
}
