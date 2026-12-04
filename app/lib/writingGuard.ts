let lost = (): boolean => false
let discard = (): void => {}
let release = (): void => {}

export function setWritingGuard(
  check: () => boolean,
  onDiscard: () => void,
  onRelease: () => void,
): void {
  lost = check
  discard = onDiscard
  release = onRelease
}

export function writingWouldBeLost(): boolean {
  return lost()
}

/** True when the page may be left. A dirty draft asks first. */
export function confirmWritingLeave(): boolean {
  if (!lost()) {
    return true
  }
  if (!window.confirm('Leave without saving?')) {
    return false
  }
  discard()
  lost = () => false
  return true
}

/** Drop a focus session that has nothing unsaved, so a later visit starts clean. */
export function releaseWritingIfClean(): void {
  if (!lost()) {
    release()
  }
}
