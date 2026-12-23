/** The size of an object as the camera sees it from the side, in metres. */
export interface Extent {
  width: number
  height: number
}

/** The part of a screen that text and controls leave free, in pixels from its edges. */
function freeArea(width: number, height: number) {
  // The same limits as in the styles: narrow screens stack the text below the object, others keep
  // it in a column on the left.
  const stacked = width <= 760 && height > 520
  const [left, right, top, bottom] = stacked
    ? [10, 55, 195, 300]
    : [305 + width * 0.045, 110, Math.min(80, height * 0.18), Math.min(225, height * 0.29)]
  return { left, top, width: width - left - right, height: height - top - bottom }
}

/**
 * The distance from which an object fits into the free part of the screen, but at least `nearest`
 * metres. `right` and `up` lead from the middle of the screen to the middle of that part, as
 * fractions of the distance. `focal` is the focal length and `pitch` the camera's tilt in radians.
 */
export function frameCloseUp(
  { width, height }: Extent,
  screen: { width: number; height: number; focal: number },
  pitch: number,
  nearest: number,
) {
  const free = freeArea(screen.width, screen.height)
  // Looking down shows the depth too, which is taken to be as large as the width.
  const seen = height * Math.cos(pitch) + width * Math.abs(Math.sin(pitch))
  // The front is closer than the middle and looks larger, so a tenth is added.
  const fit = 1.1 * screen.focal * Math.max(width / free.width, seen / free.height)
  return {
    range: Math.max(nearest, fit),
    right: (free.left + free.width / 2 - screen.width / 2) / screen.focal,
    up: (screen.height / 2 - free.top - free.height / 2) / screen.focal,
  }
}
