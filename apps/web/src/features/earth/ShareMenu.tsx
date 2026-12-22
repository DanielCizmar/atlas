import { useRef, useState } from 'react'
import { Share2 } from 'lucide-react'
import { clock } from '../../app/clock'
import { encodeEarthLink } from '../../domain/share/link'
import type { Globe } from '../../scenes/globe/createGlobe'
import { Popover } from '../viewer/Popover'

type Status = '' | 'copied' | 'manual'

export function ShareMenu({ globe }: { globe: Globe | null }) {
  const [url, setUrl] = useState('')
  const [live, setLive] = useState(true)
  const [status, setStatus] = useState<Status>('')
  const field = useRef<HTMLInputElement>(null)
  // The Web Share and Clipboard APIs need HTTPS or localhost.
  const canShare = typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches

  function capture() {
    const { live } = clock.getState()
    const query = encodeEarthLink({ time: live ? 'now' : clock.now(), view: globe?.view() })
    setUrl(`${location.origin}/earth?${query}`)
    setLive(live)
    setStatus('')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      field.current?.select()
      setStatus('manual')
    }
  }

  return (
    <Popover label="Share this view" icon={<Share2 />} disabled={!globe} onOpen={capture}>
      <div className="share-panel">
        <label htmlFor="share-url">Link to this view</label>
        <p>
          {live
            ? 'Opens at the reader’s current time with the same camera.'
            : 'Opens at this exact UTC time with the same camera, paused.'}
        </p>
        <input
          ref={field}
          id="share-url"
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
        <div className="share-actions">
          {canShare && (
            <button
              onClick={() => void navigator.share({ title: 'ATLAS Earth', url }).catch(() => {})}
            >
              Share…
            </button>
          )}
          <button onClick={() => void copy()}>Copy link</button>
        </div>
        <p className="share-status" role="status">
          {status === 'copied' && 'Link copied.'}
          {status === 'manual' && 'Copying is blocked here. The link is selected, copy it by hand.'}
        </p>
      </div>
    </Popover>
  )
}
