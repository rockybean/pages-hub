const steps = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const octave = (m) => Math.floor(m / 12) - 1
export const name = (m) => steps[m % 12] + octave(m)
export const black = (m) => steps[m % 12].length > 1
export const hz = (m, a = 440) => a * 2 ** ((m - 69) / 12)
export const nearest = (m) => Math.round(m / 3) * 3
export const writtenMidi = (step, o, alter = 0) =>
  (Number(o) + 1) * 12 + steps.indexOf(step) + Number(alter)
