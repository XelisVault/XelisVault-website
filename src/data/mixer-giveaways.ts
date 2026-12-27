import type { Pool } from '@/lib/mixer/backup'

export interface GiveawayChallenge {
  id: string
  day: number
  /** ISO date string, e.g. '2026-12-28' */
  date: string
  title: string
  /** PrivacyMixer pool index: 0 = 1 XEL, 1 = 10 XEL, 2 = 100 XEL, 3 = 1,000 XEL */
  pool: Pool
  category: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  prompt: string
  /** Optional formatting clue shown under the prompt (e.g. 'lowercase, no spaces') */
  passwordFormat?: string
  /** Optional collapsible hint revealed on click */
  hint?: string
  /** Optional external clue link (Discord, X, docs, explorer, etc.) */
  clueUrl?: string
  clueLabel?: string
  /**
   * Public PrivacyMixer V6.2.1 spent nullifier key (`ki:<64-hex>`) or raw
   * 32-byte key image hex (`<64-hex>`). Safe to publish: lets anyone verify
   * on-chain spent status without exposing the secret scalar or deposit link.
   */
  spentKey?: string
  /** Optional URL to download the encrypted .xv62 note file (e.g. '/giveaways/day-01.xv62') */
  noteUrl?: string
  /** Optional inline Base64-encoded encrypted .xv62 file produced by the Organizer Studio */
  noteBase64?: string
  noteFilename: string
  status?: 'live' | 'upcoming'
}

/**
 * Daily 1 XEL PrivacyMixer V6.2.1 Giveaway Schedule.
 *
 * To publish a new daily challenge:
 *   1. Open /mixer/giveaway -> "Organizer Studio · Prepare a daily drop".
 *   2. Load your deposited 1 XEL .xv62 note locally and set the riddle password.
 *   3. Click "Build giveaway package" to generate `spentKey` + `noteBase64`.
 *   4. Paste the generated object into MIXER_GIVEAWAYS below and redeploy.
 *
 * Example live entry:
 * {
 *   id: 'day-001',
 *   day: 1,
 *   date: '2026-12-28',
 *   title: 'The First Ring',
 *   pool: 0,
 *   category: 'Cryptography',
 *   difficulty: 'Easy',
 *   prompt: 'Solve today’s XELIS riddle to unlock the 1 XEL .xv62 note.',
 *   passwordFormat: 'Lowercase, hyphen-separated words',
 *   hint: 'Check PrivacyMixer V6.2.1 release notes.',
 *   spentKey: 'ki:<64-hex-blake3-hash-of-key-image>',
 *   noteBase64: '<base64-encoded-encrypted-xv62-bytes>',
 *   noteFilename: 'xelisvault-giveaway-day-01.xv62',
 *   status: 'live',
 * }
 */
export const MIXER_GIVEAWAYS: readonly GiveawayChallenge[] = [
  {
    id: 'day-001',
    day: 1,
    date: 'Coming soon',
    title: 'Day 1 — First 1 XEL Drop',
    pool: 0,
    category: 'Launch drop',
    difficulty: 'Easy',
    prompt:
      'The daily PrivacyMixer V6.2.1 giveaway series is preparing its first 1 XEL note. Once published, download the encrypted .xv62 file here, solve the daily challenge to recover its password, and withdraw the 1 XEL privately through the Mixer.',
    passwordFormat: 'Password format will appear with each daily challenge',
    noteFilename: 'xelisvault-giveaway-day-01.xv62',
    status: 'upcoming',
  },
]
