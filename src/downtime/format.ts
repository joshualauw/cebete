/** A length of time as short words: "45 min", "1 h" or "1 h 30 min". */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  if (hours === 0) {
    return `${String(rest)} min`
  }

  return rest === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(rest)} min`
}
