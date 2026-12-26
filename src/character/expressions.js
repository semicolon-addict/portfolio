// Each expression is a small set of numbers. The face glides between them, so a
// new mood is one more line here.
//   jaw      0 closed .. 1 wide open      smile   -1 frown .. 1 big smile
//   width    mouth width multiplier       browL/R  lift (+) or drop (-)
//   slant    + worried, - determined      glasses  slide down (-) or pop up (+)
//   crook    glasses tilt                 eyes     size, for when they show
//   lids     how open the eyes are       teeth    0 closed lips .. 1 teeth showing
//   pitch/roll  head tilt                 clench   1 = gritted teeth
export const NEUTRAL = {
  jaw: 0, smile: 0.72, width: 1, browL: 0, browR: 0, slant: 0,
  glasses: 0, crook: 0, eyes: 1, lids: 1, teeth: 0, pitch: 0, roll: 0, clench: 0,
}

const mood = (label, values) => ({ label, values: { ...NEUTRAL, ...values } })

export const EXPRESSIONS = {
  relaxed: mood('Relaxed', {}),
  nervous: mood('Nervous', { jaw: 0.34, smile: -0.1, width: 0.92, browL: 0.1, browR: 0.1, slant: 0.7, clench: 1, teeth: 1, pitch: 0.05 }),
  thrilled: mood('Thrilled', { jaw: 1, teeth: 1, smile: 0.85, width: 1.08, browL: 0.2, browR: 0.2, glasses: 0.04, eyes: 1.2, pitch: -0.14 }),
  focused: mood('Focused', { smile: 0.3, width: 0.78, lids: 0.8, browL: -0.07, browR: 0.17, slant: -0.6, pitch: 0.1, roll: -0.04 }),
  confident: mood('Confident', { smile: 0.62, width: 0.86, browL: 0.15, browR: -0.03, slant: -0.25, pitch: -0.06, roll: 0.09 }),
  amazed: mood('Amazed', { jaw: 0.62, smile: 0.1, width: 0.55, browL: 0.1, browR: 0.1, slant: 0.1, glasses: 0.95, eyes: 1.12 }),
  exhausted: mood('Exhausted', { smile: -0.8, width: 0.7, lids: 0.45, browL: -0.05, browR: -0.07, slant: 0.95, glasses: -0.2, crook: 0.13, pitch: 0.16, roll: 0.1 }),
  overjoyed: mood('Overjoyed', { jaw: 0.78, teeth: 1, smile: 1, width: 1.14, browL: 0.22, browR: 0.22, slant: 0.1, pitch: -0.1, roll: -0.08 }),
  proud: mood('Proud', { smile: 0.8, width: 1.02, browL: 0.05, browR: 0.05, pitch: -0.13, roll: -0.03 }),
  eager: mood('Eager', { jaw: 0.3, teeth: 1, smile: 0.95, width: 1.05, browL: 0.15, browR: 0.15, pitch: -0.05, roll: 0.06 }),
  curious: mood('Curious', { smile: 0.95, width: 1.04, browL: 0.05, browR: 0.09, eyes: 1.06, pitch: -0.04, roll: 0.06 }),
  playful: mood('Playful', { jaw: 0.12, teeth: 1, smile: 1, width: 1.12, browL: 0.16, browR: 0.02, roll: -0.15 }),
}
