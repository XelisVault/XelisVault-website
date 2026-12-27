export const days = Array.from({ length: 29 }, (_, i) => i + 2)
export const drawHours: Record<number, number> = { 7: 6, 14: 6, 21: 12, 28: 12, 30: 24 }
export const startOf = (day: number) => Date.UTC(2026, 11, 26 + day, 18)
export const solveAt = (day: number) => startOf(day) + 20 * 60000
export const closeAt = (day: number) => solveAt(day) + (drawHours[day] || 0) * 3600000
export const isoDay = (day: number) => new Date(startOf(day)).toISOString().slice(0, 10)
export const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s_·.,:;|/‐‑‒–—−-]+/gu, '')
export const cluePages = ['learn', 'security', 'docs', 'developers', 'about', 'community']
export type Quest = {
  day: number
  title: string
  prompt: string
  final: string
  hint: string
  example: string
  category: string
  paths: string[]
  file: string
  spentKey: string
  commitment?: string
  end?: number
}
export type Edition = { now: number; quests: Quest[] }
