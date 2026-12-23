import { useRef, useState, type CSSProperties } from 'react'
import { X } from 'lucide-react'
import type { Photo } from './photos'

/** A small picture of a place that opens a large one with its author and licence. */
export function PlacePhoto({ id, name, photo }: { id: string; name: string; photo: Photo }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  // The large file loads on the first opening only.
  const [opened, setOpened] = useState(false)
  const { alt, author, license, licenseUrl, page, width, height } = photo
  if (state === 'failed') return null
  const credit = (
    <>
      <a href={page} target="_blank" rel="noreferrer">
        Photo: {author}
      </a>
      ,{' '}
      <a href={licenseUrl} target="_blank" rel="noreferrer">
        {license}
      </a>
    </>
  )
  return (
    <figure
      className={height > width ? 'photo upright' : 'photo'}
      style={{ '--ratio': width / height } as CSSProperties}
    >
      <button
        aria-label={`Enlarge the photo of ${name}`}
        className={state}
        onClick={() => {
          setOpened(true)
          dialog.current?.showModal()
        }}
      >
        <img
          src={`/photos/${id}-small.webp`}
          alt={alt}
          onLoad={() => setState('ready')}
          onError={() => setState('failed')}
        />
      </button>
      <figcaption>{credit}</figcaption>
      <dialog
        ref={dialog}
        className="photo-dialog"
        aria-label={`Photo of ${name}`}
        onClick={(event) => {
          // The dialog itself is only hit outside the picture and its caption.
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        {opened && (
          <img
            src={`/photos/${id}.webp`}
            alt={alt}
            width={width}
            height={height}
            // The small picture stands in until the large one arrives.
            style={{ backgroundImage: `url(/photos/${id}-small.webp)` }}
          />
        )}
        <p>{credit}</p>
      </dialog>
    </figure>
  )
}
