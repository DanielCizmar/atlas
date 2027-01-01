import { useId, useRef, useState, type ReactNode } from 'react'
import { Share2 } from 'lucide-react'
import { Popover } from './Popover'

interface Props {
  /** What the link opens, as in "Share this view". */
  name: string
  /** For the share sheet of the system. */
  title: string
  url: string
  /** What the reader will see. */
  about: string
  disabled?: boolean
  onOpen: () => void
  /** Choices that change the link. */
  children?: ReactNode
}

/** A link to the current view with ways to copy or send it. */
export function ShareMenu({ name, title, url, about, disabled, onOpen, children }: Props) {
  // Belongs to one link, so that a changed link does not look copied.
  const [done, setDone] = useState<{ url: string; copied: boolean }>()
  const field = useRef<HTMLInputElement>(null)
  const id = useId()
  // The Web Share and Clipboard APIs need HTTPS or localhost.
  const canShare = typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setDone({ url, copied: true })
    } catch {
      field.current?.select()
      setDone({ url, copied: false })
    }
  }

  return (
    <Popover
      label={`Share this ${name}`}
      icon={<Share2 />}
      disabled={disabled ?? false}
      onOpen={() => {
        setDone(undefined)
        onOpen()
      }}
    >
      <div className="share-panel">
        <label htmlFor={id}>Link to this {name}</label>
        <p>{about}</p>
        <input
          ref={field}
          id={id}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
        {children}
        <div className="share-actions">
          {canShare && (
            <button onClick={() => void navigator.share({ title, url }).catch(() => {})}>
              Share…
            </button>
          )}
          <button onClick={() => void copy()}>Copy link</button>
        </div>
        <p className="share-status" role="status">
          {done?.url === url &&
            (done.copied
              ? 'Link copied.'
              : 'Copying is blocked here. The link is selected, copy it by hand.')}
        </p>
      </div>
    </Popover>
  )
}
