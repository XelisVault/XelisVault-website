// Matches scripts/mixer62.py. The cleartext stays in the browser.
import { scryptAsync } from '@noble/hashes/scrypt.js'
import { deriveFromSecretHex, type MixerKeypair } from './crypto'
import { MIXER_V6_CONTRACT } from './protocol'

const utf8 = new TextEncoder()
const magic = utf8.encode('XV621NOTE1')
const offset = magic.length + 16 + 12
export type Pool = 0 | 1 | 2 | 3
export type Note = { pool: Pool, key: MixerKeypair }

async function cipher(password: string, header: Uint8Array) {
  if (Array.from(password).length < 16) throw Error('Use at least 16 characters for the note password.')
  const salt = header.slice(magic.length, magic.length + 16)
  const raw = await scryptAsync(utf8.encode(password), salt, {N: 131072, r: 8, p: 1, dkLen: 32, asyncTick: 12})
  try {
    return await crypto.subtle.importKey('raw', new Uint8Array(raw), 'AES-GCM', false, ['encrypt','decrypt'])
  } finally { raw.fill(0) }
}

export async function sealNote(note: Note, password: string) {
  const header = crypto.getRandomValues(new Uint8Array(offset))
  header.set(magic)
  const key = await cipher(password, header)
  const data = utf8.encode(JSON.stringify(['mainnet', MIXER_V6_CONTRACT, note.pool, note.key.skHex]))
  const bytes = await crypto.subtle.encrypt({name:'AES-GCM', iv:header.slice(-12), additionalData:header}, key, data)
  data.fill(0)
  const result = new Uint8Array(offset + bytes.byteLength)
  result.set(header)
  result.set(new Uint8Array(bytes), offset)
  return result
}

export async function openNote(file: Blob, password: string): Promise<Note> {
  if (file.size < 81 || file.size >= 1024) throw Error('Select an encrypted V6.2.1 .xv62 note.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!magic.every((b,i) => bytes[i] === b)) throw Error('Wrong file format. Use a V6.2.1 .xv62 note.')
  const header = bytes.slice(0,offset)
  const key = await cipher(password,header)
  const clear = await crypto.subtle.decrypt({name:'AES-GCM', iv:header.slice(-12), additionalData:header}, key, bytes.slice(offset))
    .catch(() => { throw Error('Wrong note password or damaged backup.') })
  const [network, contract, pool, secret] = JSON.parse(new TextDecoder().decode(clear))
  new Uint8Array(clear).fill(0)
  if (network !== 'mainnet' || contract !== MIXER_V6_CONTRACT || ![0,1,2,3].includes(pool))
    throw Error('This note belongs to a different contract, network or pool.')
  return { pool, key: deriveFromSecretHex(secret) }
}
