import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

interface Props {
  label: string
  icon: ReactNode
  disabled?: boolean
  /** Called when the panel opens, before it renders. */
  onOpen?: () => void
  children: ReactNode
}

/** An icon button in the viewer controls that opens a panel to its left. */
export function Popover({ label, icon, disabled, onOpen, children }: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  return (
    <div
      ref={root}
      className="popover"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        event.preventDefault()
        setOpen(false)
        toggle.current?.focus()
      }}
    >
      <button
        ref={toggle}
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        disabled={disabled}
        onClick={() => {
          if (!open) onOpen?.()
          setOpen(!open)
        }}
      >
        {icon}
      </button>
      {open && (
        <div id={id} className="popover-panel">
          {children}
        </div>
      )}
    </div>
  )
}
