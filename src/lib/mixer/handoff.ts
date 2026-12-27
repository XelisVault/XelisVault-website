import type { Note } from './backup'

// In-memory single-use handoff for a freshly unlocked giveaway note so
// the secret never touches localStorage, sessionStorage, or the URL.
let pendingNote: Note | null = null

export function setHandoffNote(note: Note) {
  pendingNote = note
}

export function consumeHandoffNote(): Note | null {
  const note = pendingNote
  pendingNote = null
  return note
}
