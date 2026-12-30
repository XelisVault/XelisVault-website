// XELIS ValueCell — builders & parser
// Port of the official CLI's protocol.py (parse_cell + val_* builders).
// Storage keys/values and tx parameters are exchanged as JSON "ValueCell" trees.
// CRITICAL: u64/u128 arrive as STRINGS (64/128-bit safe) — parse with BigInt.

export type PrimitiveType =
  | 'null' | 'boolean' | 'u8' | 'u16' | 'u32' | 'u64' | 'u128' | 'u256'
  | 'string' | 'range' | 'opaque'

export interface ValueCell {
  type: 'primitive' | 'bytes' | 'object' | 'map'
  value: any
}

// ---- Builders (for tx parameters & storage keys) ----

function prim(type: PrimitiveType, value: any): ValueCell {
  return { type: 'primitive', value: { type, value } }
}

export const valU8 = (n: number | bigint | string): ValueCell => prim('u8', Number(n))
export const valU16 = (n: number | bigint | string): ValueCell => prim('u16', Number(n))
export const valU32 = (n: number | bigint | string): ValueCell => prim('u32', Number(n))
export const valU64 = (n: number | bigint | string): ValueCell => prim('u64', BigInt(n).toString())
export const valU128 = (n: number | bigint | string): ValueCell => prim('u128', BigInt(n).toString())
export const valBool = (b: boolean): ValueCell => prim('boolean', b)
export const valStr = (s: string): ValueCell => prim('string', s)
export const valHash = (h: string): ValueCell => prim('opaque', { type: 'Hash', value: h })
export const valAddr = (a: string): ValueCell => prim('opaque', { type: 'Address', value: a })
export const valBytes = (hex: string): ValueCell => ({ type: 'bytes', value: hex })
// An array parameter is encoded as an "object" cell containing the list
export const valArray = (cells: ValueCell[]): ValueCell => ({ type: 'object', value: cells })

// Storage key helpers
export const keyStr = (s: string): ValueCell => valStr(s)

// ---- Parser (storage reads → JS values) ----
// Supports both XELIS v1.25 ValueCell envelopes (`{ type: 'primitive', value: ... }`)
// and XELIS v1.26 / xelis-vm v2.0 OwnedValue structures (unwrapped primitives,
// direct typed variants, byte arrays, and raw arrays/maps).
// Returns: number | bigint | boolean | string | null | arrays/records of those.
function bytesToHex(bytes: number[]): string {
  return bytes.map((b) => (b & 0xff).toString(16).padStart(2, '0')).join('')
}

function parsePrimitiveVariant(vt: string, val: any): any {
  switch (vt) {
    case 'u8': case 'u16': case 'u32':
      return Number(val)
    case 'u64': case 'u128': case 'u256': case 'amount': case 'balance': case 'nonce': case 'fee':
      // served as string for precision — keep as BigInt
      return BigInt(val)
    case 'boolean':
      return Boolean(val)
    case 'string':
      return String(val)
    case 'opaque':
      // Hash / Address / PublicKey
      return val && typeof val === 'object' ? val.value : val
    case 'null':
      return null
    default:
      return val
  }
}

export function parseCell(cell: any): any {
  if (cell == null) return null

  // XELIS 1.26 OwnedValue: raw JSON primitives & arrays
  if (typeof cell === 'boolean' || typeof cell === 'string' || typeof cell === 'bigint') {
    return cell
  }
  if (typeof cell === 'number') {
    return cell
  }
  if (Array.isArray(cell)) {
    return cell.map((i: any) => parseCell(i))
  }
  if (typeof cell !== 'object') return null

  const t = cell.type
  if (t === 'primitive') {
    const v = cell.value ?? {}
    return parsePrimitiveVariant(v.type, v.value)
  }
  // XELIS 1.26 direct typed primitive / opaque variant (without outer 'primitive' wrapper)
  if (
    t === 'u8' || t === 'u16' || t === 'u32' ||
    t === 'u64' || t === 'u128' || t === 'u256' ||
    t === 'amount' || t === 'balance' || t === 'nonce' || t === 'fee' ||
    t === 'boolean' || t === 'string' || t === 'opaque' || t === 'null'
  ) {
    return parsePrimitiveVariant(t, cell.value)
  }
  if (t === 'Hash' || t === 'Address' || t === 'PublicKey') {
    return cell.value
  }
  if (t === 'bytes') {
    if (Array.isArray(cell.value)) return bytesToHex(cell.value)
    return cell.value // hex string
  }
  if (t === 'object') {
    // Silex struct → ordered list of fields (decode by position)
    const items = cell.value ?? []
    return Array.isArray(items) ? items.map((i: any) => parseCell(i)) : parseCell(items)
  }
  if (t === 'map') {
    const pairs = cell.value ?? []
    const out: Record<string, any> = {}
    if (Array.isArray(pairs)) {
      for (const pair of pairs) {
        if (Array.isArray(pair) && pair.length === 2) {
          out[String(parseCell(pair[0]))] = parseCell(pair[1])
        }
      }
    } else if (pairs && typeof pairs === 'object') {
      for (const [k, v] of Object.entries(pairs)) {
        out[k] = parseCell(v)
      }
    }
    return out
  }
  // XELIS 1.26 unwrapped data envelope fallback
  if ('value' in cell && Object.keys(cell).length === 1) {
    return parseCell(cell.value)
  }
  return null
}

// ---- Amount formatting (all XELIS assets use 8 decimals) ----

export const DECIMALS = 8
export const ATOMIC = 100_000_000n

export function toAtomic(amount: number | string | bigint): bigint {
  // Input in human units (e.g. 1.5 XEL) → atomic bigint
  const s = typeof amount === 'string' ? amount : amount.toString()
  const [int, frac = ''] = s.split('.')
  const fracPadded = (frac + '0'.repeat(DECIMALS)).slice(0, DECIMALS)
  return BigInt(int + fracPadded)
}

export function fromAtomic(atomic: bigint | number | string | null | undefined): number {
  if (atomic == null) return 0
  try {
    const b = BigInt(atomic)
    return Number(b) / Number(ATOMIC)
  } catch {
    return 0
  }
}

export function formatAmount(atomic: bigint | number | string | null | undefined, maxFractionDigits = 2): string {
  const v = fromAtomic(atomic)
  return v.toLocaleString('en-US', { maximumFractionDigits: maxFractionDigits })
}

export function shortenHash(hash: string | null | undefined, size = 8): string {
  if (!hash) return ''
  return `${hash.slice(0, size)}...${hash.slice(-size)}`
}

export function shortenAddress(addr: string | null | undefined): string {
  if (!addr) return ''
  return `${addr.slice(0, 8)}...${addr.slice(-6)}`
}
