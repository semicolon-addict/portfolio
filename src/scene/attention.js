// Who he is paying attention to. Left alone, he looks the visitor in the eye.
// When the mouse starts to move he follows it for ten seconds, then looks back at
// the visitor. He follows again the next time the mouse starts moving after a rest.
export const FOLLOW = 10 // seconds
export const REST = 1 // a pause this long makes the next movement a new start

export function createAttention() {
  let began = -Infinity
  let last = -Infinity
  return {
    moved(now) {
      if (now - began >= FOLLOW && now - last >= REST) began = now
      last = now
    },
    following: (now) => now - began < FOLLOW,
  }
}

// When he asks his question: each time he turns back from the mouse to the visitor,
// and once if nobody has moved the mouse for a while.
export const ASK = 5 // seconds the message stays
const TURN = 0.7 // he finishes turning first
export function createQuestion() {
  let was = false
  let due = Infinity
  let began = -Infinity
  let quiet = null
  return {
    // free: he is standing still, somewhere the question makes sense.
    // Returns the seconds since he asked, or -1 while he says nothing.
    update(now, following, free) {
      if (quiet === null && free) due = (quiet = now) + FOLLOW
      if (following) due = Infinity
      else if (was) due = now + TURN
      was = following
      if (free && now >= due) {
        began = now
        due = Infinity
      }
      if (following || !free) began = -Infinity
      return now - began < ASK ? now - began : -1
    },
  }
}

// The eyebrow flash: up twice, quickly, the second a little longer.
const bump = (s) => (s > 0 && s < 1 ? Math.sin(Math.PI * s) ** 2 : 0)
export const browFlash = (s) => (s < 0 ? 0 : bump((s - 0.15) / 0.36) + bump((s - 0.55) / 0.6))

// Watches the mouse. Fingers scroll the page rather than hover, so touch is left out.
export function watchMouse() {
  const attention = createAttention()
  const mouse = { x: 0, y: 0, awake: false, following: () => attention.following(performance.now() / 1000) }
  let px = null
  let py = null
  const move = (e) => {
    if (e.pointerType === 'touch') return
    // Browsers also report a "move" when the page scrolls under a still mouse.
    const same = e.clientX === px && e.clientY === py
    const first = px === null
    px = e.clientX
    py = e.clientY
    mouse.x = (px / window.innerWidth) * 2 - 1
    mouse.y = 1 - (py / window.innerHeight) * 2
    if (!same && !first && mouse.awake) attention.moved(performance.now() / 1000)
  }
  window.addEventListener('pointermove', move, { passive: true })
  mouse.stop = () => window.removeEventListener('pointermove', move)
  return mouse
}
