// PrivacyMixer V6.1 client-side cryptography (browser & Node safe).
//
// Byte-exact TypeScript port of:
//   • sdk/xvault/xvault/mixer_v6.py (RFC 9496 Ristretto255 + Merlin v3 STROBE-128
//     + fixed-base DLEQ linkable ring signatures)
//   • sdk/xvault/xvault/crypto.py   (XELIS Bech32 ':' address decoding)
//
// The private scalar `sk` is generated locally with crypto.getRandomValues and
// NEVER leaves the browser. Only the canonical 32-byte public key P = x*G is
// sent on deposit, and only the zero-knowledge ring signature (I, c0, s[]) is
// broadcast on withdrawal.

import { ristretto255 } from '@noble/curves/ed25519.js'
import { blake3 } from '@noble/hashes/blake3.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import { DENOMS, MIXER_V6_CONTRACT } from './protocol'

// ── Ristretto255 group constants (exact XELIS v1.25.0 PedersenGens::default()) ──

const L = (1n << 252n) + 27742317777372353535851937790883648493n

export const G_HEX = 'e2f2ae0a6abc4e71a884a961c500515f58e30b6aa582dd8db6a65945e08d2d76'
export const H_HEX = '8c9240b456a9e6dc65c377a1048d745f94a08cdb7f44cbcd7b46f34048871134'

const G = ristretto255.Point.fromHex(G_HEX)
const H = ristretto255.Point.fromHex(H_HEX)
const ZERO_POINT_HEX = '00'.repeat(32)

const te = new TextEncoder()

// ── Scalar helpers (little-endian 32-byte canonical representation) ──

function modL(x: bigint): bigint {
  const r = x % L
  return r >= 0n ? r : r + L
}

function bytesToBigIntLE(bytes: Uint8Array): bigint {
  let out = 0n
  for (let i = bytes.length - 1; i >= 0; i--) {
    out = (out << 8n) | BigInt(bytes[i])
  }
  return out
}

function bigIntToBytesLE(v: bigint, len: number): Uint8Array {
  let x = modL(v)
  const out = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    out[i] = Number(x & 0xffn)
    x >>= 8n
  }
  return out
}

function u64ToBytesBE(n: number | bigint): Uint8Array {
  let x = BigInt(n)
  const out = new Uint8Array(8)
  for (let i = 7; i >= 0; i--) {
    out[i] = Number(x & 0xffn)
    x >>= 8n
  }
  return out
}

function u32ToBytesLE(n: number): Uint8Array {
  const out = new Uint8Array(4)
  out[0] = n & 0xff
  out[1] = (n >>> 8) & 0xff
  out[2] = (n >>> 16) & 0xff
  out[3] = (n >>> 24) & 0xff
  return out
}

export function scalarEncode(s: bigint): Uint8Array {
  return bigIntToBytesLE(modL(s), 32)
}

export function scalarDecode(bytes: Uint8Array): bigint {
  if (bytes.length !== 32) throw new Error('Scalar must be 32 bytes')
  const v = bytesToBigIntLE(bytes)
  if (v >= L) throw new Error('Non-canonical scalar (>= L)')
  return v
}

function scalarFromWideBytes(bytes: Uint8Array): bigint {
  if (bytes.length !== 64) throw new Error('Wide scalar must be 64 bytes')
  return modL(bytesToBigIntLE(bytes))
}

function randomScalar(): bigint {
  const buf = new Uint8Array(64)
  while (true) {
    globalThis.crypto.getRandomValues(buf)
    const s = scalarFromWideBytes(buf)
    if (s !== 0n) return s
  }
}

// ── Keccak-f[1600] & STROBE-128 / Merlin v3 Transcript ──

const MASK64 = (1n << 64n) - 1n

const KECCAK_RC: readonly bigint[] = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
]

const KECCAK_RHO: readonly number[] = [
  0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43,
  25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14,
]

const KECCAK_PI: readonly number[] = [
  0, 10, 20, 5, 15, 16, 1, 11, 21, 6, 7, 17, 2,
  12, 22, 23, 8, 18, 3, 13, 14, 24, 9, 19, 4,
]

function rotl64(x: bigint, r: number): bigint {
  if (r === 0) return x
  return ((x << BigInt(r)) | (x >> BigInt(64 - r))) & MASK64
}

function keccakF1600(state: Uint8Array): void {
  const lanes = new Array<bigint>(25)
  const dv = new DataView(state.buffer, state.byteOffset, 200)
  for (let i = 0; i < 25; i++) {
    lanes[i] = dv.getBigUint64(i * 8, true)
  }

  const c = new Array<bigint>(5)
  const b = new Array<bigint>(25)

  for (let round = 0; round < 24; round++) {
    for (let x = 0; x < 5; x++) {
      c[x] = lanes[x] ^ lanes[x + 5] ^ lanes[x + 10] ^ lanes[x + 15] ^ lanes[x + 20]
    }
    for (let x = 0; x < 5; x++) {
      const d = c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1)
      for (let y = 0; y < 25; y += 5) {
        lanes[x + y] ^= d
      }
    }
    for (let i = 0; i < 25; i++) {
      b[KECCAK_PI[i]] = rotl64(lanes[i], KECCAK_RHO[i])
    }
    for (let y = 0; y < 25; y += 5) {
      const t0 = b[y]
      const t1 = b[y + 1]
      const t2 = b[y + 2]
      const t3 = b[y + 3]
      const t4 = b[y + 4]
      lanes[y] = t0 ^ ((~t1 & MASK64) & t2)
      lanes[y + 1] = t1 ^ ((~t2 & MASK64) & t3)
      lanes[y + 2] = t2 ^ ((~t3 & MASK64) & t4)
      lanes[y + 3] = t3 ^ ((~t4 & MASK64) & t0)
      lanes[y + 4] = t4 ^ ((~t0 & MASK64) & t1)
    }
    lanes[0] ^= KECCAK_RC[round]
  }

  for (let i = 0; i < 25; i++) {
    dv.setBigUint64(i * 8, lanes[i], true)
  }
}

const STROBE_R = 166
const FLAG_I = 1
const FLAG_A = 2
const FLAG_C = 4
const FLAG_T = 8
const FLAG_M = 16
const FLAG_K = 32

class Strobe128 {
  private state = new Uint8Array(200)
  private pos = 0
  private posBegin = 0
  private curFlags = 0

  constructor(protocolLabel: Uint8Array) {
    const header = new Uint8Array([1, STROBE_R + 2, 1, 0, 1, 96])
    const strobeTag = te.encode('STROBEv1.0.2')
    this.state.set(header, 0)
    this.state.set(strobeTag, header.length)
    keccakF1600(this.state)
    this.metaAd(protocolLabel, false)
  }

  private runF(): void {
    this.state[this.pos] ^= this.posBegin
    this.state[this.pos + 1] ^= 0x04
    this.state[STROBE_R + 1] ^= 0x80
    keccakF1600(this.state)
    this.pos = 0
    this.posBegin = 0
  }

  private absorb(data: Uint8Array): void {
    for (let i = 0; i < data.length; i++) {
      this.state[this.pos] ^= data[i]
      this.pos += 1
      if (this.pos === STROBE_R) this.runF()
    }
  }

  private squeeze(n: number): Uint8Array {
    const out = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      out[i] = this.state[this.pos]
      this.state[this.pos] = 0
      this.pos += 1
      if (this.pos === STROBE_R) this.runF()
    }
    return out
  }

  private beginOp(flags: number, more: boolean): void {
    if (more) {
      if (this.curFlags !== flags) throw new Error('STROBE more flag mismatch')
      return
    }
    if ((flags & FLAG_T) !== 0) throw new Error('STROBE T flag unused in Merlin')
    const oldBegin = this.posBegin
    this.posBegin = this.pos + 1
    this.curFlags = flags
    this.absorb(new Uint8Array([oldBegin, flags]))
    const forceF = (flags & (FLAG_C | FLAG_K)) !== 0
    if (forceF && this.pos !== 0) this.runF()
  }

  metaAd(data: Uint8Array, more: boolean): void {
    this.beginOp(FLAG_M | FLAG_A, more)
    this.absorb(data)
  }

  ad(data: Uint8Array, more: boolean): void {
    this.beginOp(FLAG_A, more)
    this.absorb(data)
  }

  prf(n: number, more: boolean): Uint8Array {
    this.beginOp(FLAG_I | FLAG_A | FLAG_C, more)
    return this.squeeze(n)
  }
}

class MerlinTranscript {
  private strobe: Strobe128

  constructor(label: string) {
    this.strobe = new Strobe128(te.encode('Merlin v1.0'))
    this.appendMessage('dom-sep', te.encode(label))
  }

  appendMessage(label: string, message: Uint8Array): void {
    this.strobe.metaAd(te.encode(label), false)
    this.strobe.metaAd(u32ToBytesLE(message.length), true)
    this.strobe.ad(message, false)
  }

  appendPoint(label: string, pointBytes: Uint8Array): void {
    if (pointBytes.length !== 32) throw new Error('Ristretto255 point must be 32 bytes')
    this.appendMessage(label, pointBytes)
  }

  challengeBytes(label: string, n: number): Uint8Array {
    this.strobe.metaAd(te.encode(label), false)
    this.strobe.metaAd(u32ToBytesLE(n), true)
    return this.strobe.prf(n, false)
  }

  challengeScalar(label: string): bigint {
    return scalarFromWideBytes(this.challengeBytes(label, 64))
  }
}

// ── XELIS custom Bech32 (separator ':') — exact mirror of Silex Address::to_bytes() ──

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
const BECH32_GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]

function polymod(values: number[]): number {
  let chk = 1
  for (const v of values) {
    const top = chk >> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) {
      if ((top >> i) & 1) chk ^= BECH32_GEN[i]
    }
  }
  return chk
}

function hrpExpand(hrp: string): number[] {
  const out: number[] = []
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >> 5)
  out.push(0)
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 31)
  return out
}

function convertBits(data: number[], fromBits: number, toBits: number, pad: boolean): number[] {
  let acc = 0
  let bits = 0
  const maxVal = (1 << toBits) - 1
  const out: number[] = []
  for (const v of data) {
    if (v < 0 || v >> fromBits) throw new Error('Invalid Bech32 value range')
    acc = (acc << fromBits) | v
    bits += fromBits
    while (bits >= toBits) {
      bits -= toBits
      out.push((acc >> bits) & maxVal)
    }
  }
  if (pad) {
    if (bits > 0) out.push((acc << (toBits - bits)) & maxVal)
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxVal) !== 0) {
    throw new Error('Invalid Bech32 padding')
  }
  return out
}

export function addressToBytes(address: string): Uint8Array {
  const s = address.trim()
  if (s.length > 2048) throw new Error('Address too long')
  if (s.toLowerCase() !== s && s.toUpperCase() !== s) {
    throw new Error('Mixed case address')
  }
  const lower = s.toLowerCase()
  const pos = lower.lastIndexOf(':')
  if (pos < 1 || pos + 7 > lower.length) throw new Error('Missing ":" separator in XELIS address')
  const hrp = lower.slice(0, pos)
  if (hrp !== 'xel' && hrp !== 'xet') {
    throw new Error(`Invalid prefix "${hrp}:" (expected xel: or xet:)`)
  }
  const dataPart = lower.slice(pos + 1)
  const fullData: number[] = []
  for (let i = 0; i < dataPart.length; i++) {
    const idx = BECH32_CHARSET.indexOf(dataPart[i])
    if (idx === -1) throw new Error(`Invalid Bech32 character "${dataPart[i]}"`)
    fullData.push(idx)
  }
  if (polymod([...hrpExpand(hrp), ...fullData]) !== 1) {
    throw new Error('Invalid XELIS address checksum')
  }
  const payload = convertBits(fullData.slice(0, -6), 5, 8, false)
  if (payload.length !== 33) {
    throw new Error(`Expected 33-byte address payload, got ${payload.length}`)
  }
  if (payload[32] !== 0) {
    throw new Error('Only Normal XELIS addresses are supported (integrated Data addresses rejected)')
  }
  const out = new Uint8Array(34)
  out[0] = hrp === 'xel' ? 1 : 0
  out.set(payload, 1)
  return out
}

export function isValidXelisAddress(address: string, expectedHrp: 'xel' | 'xet' = 'xel'): boolean {
  try {
    const s = address.trim().toLowerCase()
    if (!s.startsWith(`${expectedHrp}:`)) return false
    addressToBytes(s)
    return true
  } catch {
    return false
  }
}

// ── Key generation & derivation ──

export interface MixerKeypair {
  sk: bigint
  skHex: string
  pkHex: string
  kiHex: string
}

export function keygen(): MixerKeypair {
  const sk = randomScalar()
  const skHex = bytesToHex(scalarEncode(sk))
  const pkHex = G.multiply(sk).toHex()
  const kiHex = H.multiply(sk).toHex()
  return { sk, skHex, pkHex, kiHex }
}

export function deriveFromSecretHex(skHexInput: string): MixerKeypair {
  const clean = skHexInput.trim().toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    throw new Error('Secret scalar must be exactly 64 hex characters')
  }
  const sk = scalarDecode(hexToBytes(clean))
  if (sk === 0n) throw new Error('Secret scalar cannot be zero')
  const pkHex = G.multiply(sk).toHex()
  const kiHex = H.multiply(sk).toHex()
  return { sk, skHex: clean, pkHex, kiHex }
}

/** Storage key for spent key-image nullifier: `ki:` + blake3(ki_bytes).hex(). */
export function spentKeyOf(kiHex: string): string {
  return `ki:${bytesToHex(blake3(hexToBytes(kiHex.trim().toLowerCase())))}`
}

// ── Fixed-base DLEQ linkable ring signature (PrivacyMixer V6.1) ──

function ringPrefix(
  contractHash: Uint8Array,
  denomIdx: number,
  recipientBytes: Uint8Array,
  relayerFee: bigint,
  notBeforeTopo: number,
  keyImageBytes: Uint8Array,
  ringIndices: readonly number[],
  ringPks: readonly Uint8Array[],
): Uint8Array {
  const t = new MerlinTranscript('XVMIX6:RING:V1')
  t.appendMessage('contract', contractHash)
  t.appendMessage('denom', u64ToBytesBE(denomIdx))
  t.appendMessage('rcpt', recipientBytes)
  t.appendMessage('rfee', u64ToBytesBE(relayerFee))
  t.appendMessage('nbf', u64ToBytesBE(notBeforeTopo))
  t.appendMessage('ki', keyImageBytes)
  for (let i = 0; i < ringIndices.length; i++) {
    t.appendMessage('idx', u64ToBytesBE(ringIndices[i]))
    t.appendMessage('pk', ringPks[i])
  }
  return t.challengeBytes('prefix', 32)
}

function stepChallenge(
  prefix: Uint8Array,
  j: number,
  ljBytes: Uint8Array,
  rjBytes: Uint8Array,
): bigint {
  const step = new MerlinTranscript('XVMIX6:STEP:V1')
  step.appendMessage('pfx', prefix)
  step.appendMessage('j', u64ToBytesBE(j))
  step.appendPoint('L', ljBytes)
  step.appendPoint('R', rjBytes)
  return step.challengeScalar('c')
}

export interface RingSignatureHex {
  keyImageHex: string
  c0Hex: string
  responsesHex: string[]
}

export interface SignRingInput {
  contractHashHex?: string
  denomIdx: number
  recipientAddress: string
  ringIndices: readonly number[]
  ringPksHex: readonly string[]
  signerPos: number
  sk: bigint
  relayerFee?: bigint
  notBeforeTopo?: number
}

function isStrictlyAscending(indices: readonly number[]): boolean {
  for (let i = 1; i < indices.length; i++) {
    if (indices[i] <= indices[i - 1]) return false
  }
  return true
}

export function signRing(input: SignRingInput): RingSignatureHex {
  const {
    contractHashHex = MIXER_V6_CONTRACT,
    denomIdx,
    recipientAddress,
    ringIndices,
    ringPksHex,
    signerPos,
    sk,
    relayerFee = 0n,
    notBeforeTopo = 0,
  } = input

  const k = ringPksHex.length
  if (k === 0 || ringIndices.length !== k) {
    throw new Error('ringIndices and ringPksHex must be non-empty and equal length')
  }
  if (!isStrictlyAscending(ringIndices)) {
    throw new Error('ringIndices must be strictly ascending')
  }
  if (signerPos < 0 || signerPos >= k) {
    throw new Error('signerPos out of bounds')
  }

  const contractHash = hexToBytes(contractHashHex)
  const recipientBytes = addressToBytes(recipientAddress)
  const ringPks = ringPksHex.map((h) => hexToBytes(h))
  const kiPt = H.multiply(sk)
  const kiBytes = kiPt.toBytes()
  const prefix = ringPrefix(
    contractHash,
    denomIdx,
    recipientBytes,
    relayerFee,
    notBeforeTopo,
    kiBytes,
    ringIndices,
    ringPks,
  )

  // Retry only in the 2^-252 event that c[0] == 0
  for (let attempt = 0; attempt < 8; attempt++) {
    const alpha = randomScalar()
    const s = new Array<bigint>(k).fill(0n)
    const c = new Array<bigint>(k).fill(0n)

    const lStart = G.multiply(alpha).toBytes()
    const rStart = H.multiply(alpha).toBytes()
    c[(signerPos + 1) % k] = stepChallenge(prefix, signerPos, lStart, rStart)

    for (let offset = 1; offset < k; offset++) {
      const j = (signerPos + offset) % k
      s[j] = randomScalar()
      const pj = ristretto255.Point.fromBytes(ringPks[j])
      const lj = pj.multiply(c[j]).add(G.multiply(s[j])).toBytes()
      const rj = H.multiply(s[j]).add(kiPt.multiply(c[j])).toBytes()
      c[(j + 1) % k] = stepChallenge(prefix, j, lj, rj)
    }

    s[signerPos] = modL(alpha - c[signerPos] * sk)
    if (c[0] !== 0n) {
      return {
        keyImageHex: bytesToHex(kiBytes),
        c0Hex: bytesToHex(scalarEncode(c[0])),
        responsesHex: s.map((sj) => bytesToHex(scalarEncode(sj))),
      }
    }
  }
  throw new Error('Failed to generate non-zero ring challenge')
}

export function verifyRing(input: {
  contractHashHex?: string
  denomIdx: number
  recipientAddress: string
  ringIndices: readonly number[]
  ringPksHex: readonly string[]
  sig: RingSignatureHex
  relayerFee?: bigint
  notBeforeTopo?: number
}): boolean {
  const {
    contractHashHex = MIXER_V6_CONTRACT,
    denomIdx,
    recipientAddress,
    ringIndices,
    ringPksHex,
    sig,
    relayerFee = 0n,
    notBeforeTopo = 0,
  } = input

  const k = ringPksHex.length
  if (k === 0 || ringIndices.length !== k || sig.responsesHex.length !== k) return false
  if (!isStrictlyAscending(ringIndices)) return false

  try {
    const contractHash = hexToBytes(contractHashHex)
    const recipientBytes = addressToBytes(recipientAddress)
    const kiBytes = hexToBytes(sig.keyImageHex)
    if (sig.keyImageHex.toLowerCase() === ZERO_POINT_HEX) return false
    const kiPt = ristretto255.Point.fromBytes(kiBytes)
    if (kiPt.is0()) return false
    const c0Bytes = hexToBytes(sig.c0Hex)
    const c0 = scalarDecode(c0Bytes)
    if (c0 === 0n) return false
    const sVals = sig.responsesHex.map((h) => scalarDecode(hexToBytes(h)))
    const ringPks = ringPksHex.map((h) => hexToBytes(h))
    const pkPts = ringPks.map((b) => ristretto255.Point.fromBytes(b))

    const prefix = ringPrefix(
      contractHash,
      denomIdx,
      recipientBytes,
      relayerFee,
      notBeforeTopo,
      kiBytes,
      ringIndices,
      ringPks,
    )

    let c = c0
    for (let j = 0; j < k; j++) {
      const lj = pkPts[j].multiply(c).add(G.multiply(sVals[j])).toBytes()
      const rj = H.multiply(sVals[j]).add(kiPt.multiply(c)).toBytes()
      c = stepChallenge(prefix, j, lj, rj)
    }
    return bytesToHex(scalarEncode(c)) === sig.c0Hex.toLowerCase()
  } catch {
    return false
  }
}

// ── Gamma-weighted decoy selection (recent spend-age skew + uniform fallback) ──

function randUniform(): number {
  const arr = new Uint32Array(1)
  globalThis.crypto.getRandomValues(arr)
  return (arr[0] + 0.5) / 0x1_0000_0000
}

/** Gamma(shape=2, scale=0.25) via sum of two Exponentials. */
function sampleGamma2ScaleQuarter(): number {
  const u1 = Math.max(1e-12, randUniform())
  const u2 = Math.max(1e-12, randUniform())
  return -0.25 * (Math.log(u1) + Math.log(u2))
}

export function selectDecoys(
  poolCount: number,
  ownIndex: number,
  ringSize: number,
  unlockedMask?: readonly boolean[],
): number[] {
  if (ownIndex < 0 || ownIndex >= poolCount) {
    throw new Error('ownIndex out of range')
  }
  const candidates: number[] = []
  for (let i = 0; i < poolCount; i++) {
    if (i !== ownIndex && (!unlockedMask || unlockedMask[i])) {
      candidates.push(i)
    }
  }
  const need = ringSize - 1
  if (need < 0 || candidates.length < need) {
    throw new Error(`Not enough unlocked decoys (need ${need}, have ${candidates.length})`)
  }

  const chosen = new Set<number>([ownIndex])
  const maxIdx = candidates.length - 1
  let attempts = 0
  while (chosen.size < ringSize && attempts < ringSize * 20) {
    attempts++
    const ageFrac = Math.min(1, sampleGamma2ScaleQuarter())
    const pos = Math.max(0, Math.min(maxIdx, Math.round(maxIdx * (1 - ageFrac))))
    chosen.add(candidates[pos])
  }
  if (chosen.size < ringSize) {
    const rest = candidates.filter((i) => !chosen.has(i))
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(randUniform() * (i + 1))
      const tmp = rest[i]
      rest[i] = rest[j]
      rest[j] = tmp
    }
    for (const idx of rest) {
      if (chosen.size >= ringSize) break
      chosen.add(idx)
    }
  }
  return Array.from(chosen).sort((a, b) => a - b)
}

// ── Portable Note format (interoperable with CLI `NoteV6` JSON & `xvmix6:` token) ──

export interface MixerNoteV6 {
  version: 6
  network: 'mainnet'
  contract: string
  denom_idx: 0 | 1 | 2 | 3
  amount_atomic: number
  sk_hex: string
  pk_hex: string
  key_image_hex: string
  note_index?: number
  deposit_tx?: string
  unlock_topo?: number
  created_at?: string
}

export function createNoteV6(denomIdx: 0 | 1 | 2 | 3): { note: MixerNoteV6; kp: MixerKeypair } {
  const kp = keygen()
  const note: MixerNoteV6 = {
    version: 6,
    network: 'mainnet',
    contract: MIXER_V6_CONTRACT,
    denom_idx: denomIdx,
    amount_atomic: Number(DENOMS[denomIdx].atomic),
    sk_hex: kp.skHex,
    pk_hex: kp.pkHex,
    key_image_hex: kp.kiHex,
    created_at: new Date().toISOString(),
  }
  return { note, kp }
}

function toBase64Url(str: string): string {
  const bytes = te.encode(str)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64u: string): string {
  let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/')
  while (b64.length % 4) b64 += '='
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

export function encodeNoteToken(note: MixerNoteV6): string {
  return `xvmix6:${toBase64Url(JSON.stringify(note))}`
}

export function decodeNoteInput(
  raw: string,
  fallbackDenomIdx: 0 | 1 | 2 | 3 = 0,
): { note: MixerNoteV6; kp: MixerKeypair } {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Paste a note token (xvmix6:...), JSON backup, or 64-hex secret scalar')

  // 1. Raw 64-hex secret scalar
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    const kp = deriveFromSecretHex(trimmed)
    return {
      kp,
      note: {
        version: 6,
        network: 'mainnet',
        contract: MIXER_V6_CONTRACT,
        denom_idx: fallbackDenomIdx,
        amount_atomic: Number(DENOMS[fallbackDenomIdx].atomic),
        sk_hex: kp.skHex,
        pk_hex: kp.pkHex,
        key_image_hex: kp.kiHex,
      },
    }
  }

  // 2. Compact xvmix6: token or raw JSON
  let jsonText = trimmed
  if (trimmed.startsWith('xvmix6:')) {
    jsonText = fromBase64Url(trimmed.slice('xvmix6:'.length))
  }
  const obj = JSON.parse(jsonText) as Record<string, unknown>
  const skHex = String(obj.sk_hex ?? obj.secret ?? obj.sk ?? '').trim().toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(skHex)) {
    throw new Error('Note is missing a valid 64-hex secret scalar (sk_hex)')
  }
  const rawDenom = Number(obj.denom_idx ?? fallbackDenomIdx)
  if (![0, 1, 2, 3].includes(rawDenom)) {
    throw new Error(`Invalid denom_idx "${rawDenom}" (expected 0..3)`)
  }
  const denomIdx = rawDenom as 0 | 1 | 2 | 3
  const kp = deriveFromSecretHex(skHex)

  const note: MixerNoteV6 = {
    version: 6,
    network: 'mainnet',
    contract: typeof obj.contract === 'string' && obj.contract.length === 64
      ? obj.contract.toLowerCase()
      : MIXER_V6_CONTRACT,
    denom_idx: denomIdx,
    amount_atomic: Number(DENOMS[denomIdx].atomic),
    sk_hex: kp.skHex,
    pk_hex: kp.pkHex,
    key_image_hex: kp.kiHex,
    note_index: typeof obj.note_index === 'number' ? obj.note_index : (typeof obj.index === 'number' ? obj.index : undefined),
    deposit_tx: typeof obj.deposit_tx === 'string' ? obj.deposit_tx : (typeof obj.tx_hash === 'string' ? obj.tx_hash : undefined),
    unlock_topo: typeof obj.unlock_topo === 'number' ? obj.unlock_topo : undefined,
    created_at: typeof obj.created_at === 'string' ? obj.created_at : undefined,
  }
  return { note, kp }
}
