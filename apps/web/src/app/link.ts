import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { parseEarthLink, type EarthView } from '../domain/share/link'
import type { Globe } from '../scenes/globe/createGlobe'
import { clock } from './clock'

/**
 * Applies a shared Earth link once on arrival, then clears it from the address bar so a
 * reload doesn't freeze the clock again. Returns a notice when parts of the link were ignored.
 */
export function useEarthLink(globe: Globe | null) {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [pending, setPending] = useState<EarthView>()
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!/^\/earth(\/|$)/.test(pathname) || !search) return
    const { link, ignored } = parseEarthLink(search)
    if (link.time === 'now') clock.returnToNow()
    else {
      clock.seek(link.time)
      clock.pause()
    }
    // A place brings its own view.
    if (pathname === '/earth') setPending(link.view)
    setNotice(
      ignored.length
        ? 'Parts of this link were invalid, so the default view is shown for them.'
        : '',
    )
    void navigate(pathname, { replace: true })
  }, [pathname, search, navigate])

  useEffect(() => {
    if (!globe || !pending) return
    globe.goTo(pending)
    setPending(undefined)
  }, [globe, pending])

  return notice
}
