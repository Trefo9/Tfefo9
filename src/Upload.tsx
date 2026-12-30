import { useEffect, useRef, useState } from 'react'
import { UploadCloud, FileVideo, LoaderCircle, Cpu, Check } from 'lucide-react'
import { getStatus, analyze, type Mode } from './analyze'
import type { Review } from './metrics'

export function Upload({
  done,
  initial,
}: {
  done: (r: Review) => void
  initial?: File
}) {
  const [status, setStatus] = useState({ offline: false })
  const [mode, setMode] = useState<Mode>('Local')
  const [file, setFile] = useState(initial)
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [drag, setDrag] = useState(false)
  const cancel = useRef<AbortController | null>(null)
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
      const result = await analyze(file, question, mode, job.signal, setProgress)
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
          <button aria-pressed="true" disabled>
            <Cpu /> On-device review <Check size={16} />
          </button>
        </div>
        <p>
          Your clip stays in this browser. The open-source project measures face movement, pitch and pauses
          {status.offline ? ', and checks English captions for repeated words.' : '. English captions are unavailable right now.'}
          {' '}No API token is needed.
        </p>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="primary analyze" disabled={!file || !!progress} onClick={start}>
        {progress ? (
          <>
            <LoaderCircle className="spin" />
            {progress}
          </>
        ) : (
          <>Analyze video</>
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
