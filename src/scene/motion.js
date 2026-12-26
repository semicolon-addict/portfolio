// Timing of the opening, in seconds, and how the head moves.
import { smooth } from '../character/shape.js'

export const HELLO = 0.9 // "hello" starts writing itself
export const WRITTEN = 2.9 // and is finished
export const NAME = 2.5 // the headline rises
export const SETTLED = 4

// Springs up from below the screen, a little too far, and settles.
const spring = (t) => (t <= 0 ? -5.5 : -5.5 * Math.exp(-2.5 * t) * Math.cos(4.3 * t))
// Then floats gently for as long as the page is open.
const drift = (t) => 0.05 * Math.sin(t * 1.15) + 0.02 * Math.sin(t * 2.1 + 1)
export const heightAt = (t) => spring(t - 0.15) + drift(t) * smooth(1.5, SETTLED, t)

export function openingMood(t) {
  if (t < 1.3) return 'thrilled'
  if (t > WRITTEN - 0.3 && t < WRITTEN + 1.1) return 'overjoyed'
  return 'relaxed'
}

// The face while he moves aside for Skills, as p goes from 0 to 1.
export const scrollMood = (p) => (p < 0.08 ? null : 'thrilled')

// The face for each link at the end of the page.
export const LINK_MOODS = { bye: 'relaxed', linkedin: 'confident', gmail: 'eager', github: 'focused', hire: 'overjoyed', freelance: 'overjoyed' }
// And the glasses, where it is not the usual sunglasses.
export const LINK_GLASSES = { linkedin: 'rimless', gmail: 'everyday', freelance: 'browline' }
