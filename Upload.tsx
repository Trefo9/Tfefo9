import { useEffect, useRef, useState } from 'react'
import { UploadCloud, FileVideo, LoaderCircle, Cpu, Check } from 'lucide-react'
import { getStatus, analyze, type Mode } from './analyze'
import type { Review } from './metrics'
import { estimateCloudUsage, formatUsd, PRICE_TIERS, tierForDuration } from './pricing'
import { supabase } from './auth'

export function Upload({
  done,
  initial,
}: {
  done: (r: Review) => void
  initial?: File
}) {
  const [status, setStatus] = useState({ offline: false, cloud: false })
  const [mode, setMode] = useState<Mode>('Local')
  const [file, setFile] = useState(initial)
  const [duration, setDuration] = useState<number | null>(null)
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [drag, setDrag] = useState(false)
  const cancel = useRef<AbortController | null>(null)
  useEffect(() => {
    if (!file) {
      setDuration(null)
      return
    }
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => setDuration(Number.isFinite(video.duration) ? video.duration : null)
    video.onerror = () => setDuration(null)
    video.src = url
    return () => {
      video.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [file])
  useEffect(() => {
    getStatus()
      .then((s) => {
        setStatus(s)
      })
      .catch(() => {})
    return () => cancel.current?.abort()
  }, [])
  const select = (f?: File) => {
    if (f) {
      setFile(f)
      setError('')
    }
  }
  async function start() {
    if (!file || progress) return
    setError('')
    const job = (cancel.current = new AbortController())
    try {
      const result = await analyze(file, question, mode, job.signal, setProgress, duration ?? undefined)
      if (!job.signal.aborted) done(result)
    } catch (e) {
      if (!job.signal.aborted)
        setError(e instanceof Error ? e.message : 'Could not read this recording.')
    } finally {
      setProgress('')
    }
  }
  return (
    <>
      <h2>Analyze a video</h2>
      <fieldset disabled={!!progress}>
        <label
          className={'drop ' + (drag ? 'drag' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDrag(false)
            if (!progress) select(e.dataTransfer.files[0])
          }}
        >
          {file ? <FileVideo /> : <UploadCloud />}
          <strong>{file ? file.name : 'Drop a video here or browse files'}</strong>
          <small>
            {file
              ? (file.size / 1048576).toFixed(1) + ' MB · Click to change'
              : 'MP4, WebM or MOV · Up to 100 MB and 5 minutes'}
          </small>
          <input
            aria-label="Choose video"
            type="file"
            accept=".mp4,.mov,.webm"
            onChange={(e) => select(e.target.files?.[0])}
          />
        </label>
        <label className="field">
          {mode === 'Local' ? 'Clip title' : 'Interview question'} <small>(optional)</small>
          <input
            type="text"
            value={question}
            maxLength={160}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={mode === 'Local' ? 'Interview title' : 'What is the speaker’s position?'}
          />
        </label>
        <div className="modes">
          <button aria-pressed={mode === 'Local'} onClick={() => setMode('Local')}>
            <Cpu /> On-device review {mode === 'Local' ? <Check size={16} /> : null}
          </button>
          {status.cloud ? (
            <button aria-pressed={mode === 'Astra'} onClick={() => setMode('Astra')}>
              <FileVideo /> Cloud video review {mode === 'Astra' ? <Check size={16} /> : null}
            </button>
          ) : null}
        </div>
        {mode === 'Astra' ? (
          <p>
            Cloud review sends the clip to Truthscan and OpenAI for a time-coded summary. The service does not keep a copy after the request; it asks OpenAI to delete the uploaded file when the review finishes. Only use a recording you have permission to share.
          </p>
        ) : (
          <p>
            Your clip stays in this browser. The on-device review measures face movement, pitch and pauses
            {status.offline ? ', and checks English captions for repeated words.' : '. English captions are unavailable right now.'}
            {' '}No API token is needed.
          </p>
        )}
      </fieldset>
      <section className="trustBox" aria-label="About this video review">
        <h3>What this review can tell you</h3>
        <p>Findings are linked to moments in the clip so you can replay and judge them yourself. The review describes observable speech and movement; it cannot tell whether a person is lying or prove intent.</p>
        <div className="trustGrid">
          <div><strong>Time-coded</strong><span>Jump back to each reported moment.</span></div>
          <div><strong>Plain language</strong><span>See what was observed and what is uncertain.</span></div>
          <div><strong>Private by default</strong><span>Choose local processing or cloud review when enabled.</span></div>
        </div>
        {!status.cloud ? <small>Cloud review is not configured on this site yet. On-device review is available.</small> : null}
      </section>
      <section className="pricingBox" aria-label="Suggested video prices and cloud cost estimate">
        <div className="pricingHeading">
          <div>
            <h3>Suggested pay-per-video prices</h3>
            <p>{status.cloud ? 'Planned prices only. Checkout is not active.' : 'Planned prices only. Cloud review and checkout are not active.'}</p>
          </div>
          <span className="pricingBadge">USD</span>
        </div>
        <div className="pricingTiers">
          {PRICE_TIERS.map((tier) => {
            const active = duration !== null && tierForDuration(duration)?.name === tier.name
            return (
              <div className={'pricingTier' + (active ? ' active' : '')} key={tier.name}>
                <strong>{tier.name}</strong>
                <span>Up to {tier.maxMinutes} min</span>
                <b>{formatUsd(tier.priceUsd)}</b>
              </div>
            )
          })}
        </div>
        {duration !== null && duration > 0 ? (
          <div className="costEstimate">
            <span>Clip length</span>
            <strong>{Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}</strong>
            {(() => {
              const tier = tierForDuration(duration)
              const usage = estimateCloudUsage(duration)
              return tier ? (
                <>
                  <span>Estimated cloud usage</span>
                  <strong>~{usage.totalTokens.toLocaleString('en-US')} tokens · {formatUsd(usage.estimatedApiCostUsd)}</strong>
                  <span>Suggested customer price</span>
                  <strong>{tier.name} · {formatUsd(tier.priceUsd)}</strong>
                </>
              ) : (
                <strong className="pricingWarning">Over 5 minutes: this preview does not accept longer clips.</strong>
              )
            })()}
          </div>
        ) : null}
        <small className="pricingNote">
          Cloud estimate assumes about 1 low-resolution frame per second plus audio, with a 20% buffer. Actual token use depends on the frames and response. Current on-device analysis uses no paid API tokens.
        </small>
      </section>
      {error && <p role="alert">{error}</p>}
      <button className="primary analyze" disabled={!file || !!progress} onClick={start}>
        {progress ? (
          <>
            <LoaderCircle className="spin" />
            {progress}
          </>
        ) : (
          <>{mode === 'Astra' ? 'Analyze with cloud AI' : 'Analyze on this device'}</>
        )}
      </button>
      {progress ? (
        <button className="text" onClick={() => cancel.current?.abort()}>
          Cancel analysis
        </button>
      ) : null}
    </>
  )
}
