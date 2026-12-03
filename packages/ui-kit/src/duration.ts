/** A length of time in minutes, short ("45 min", "2 h", "1 h 05"), for any app. */
export function durationText(minutes: number): string {
  const whole = Math.round(minutes)
  const h = Math.floor(whole / 60)
  const m = whole % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}
