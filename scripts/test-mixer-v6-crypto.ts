// Cross-verification test: TypeScript src/lib/mixer/crypto.ts ↔ Python xvault.mixer_v6
// Run with: bun scripts/test-mixer-v6-crypto.ts

import { execFileSync } from 'node:child_process'
import { bytesToHex } from '@noble/hashes/utils.js'
import {
  addressToBytes,
  createNoteV6,
  decodeNoteInput,
  deriveFromSecretHex,
  encodeNoteToken,
  isValidXelisAddress,
  keygen,
  selectDecoys,
  signRing,
  spentKeyOf,
  verifyRing,
} from '../src/lib/mixer/crypto'
import { MIXER_V6_CONTRACT } from '../src/lib/mixer/protocol'

const PY = '/Users/adrien/.xelis-vault/relayer/venv/bin/python'
const RECIPIENT = 'xel:sel92pcaegt0kenv3q35ycnzpd4xfl0md93usnkxq0rsjtha6cjsqe2xwch'

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`)
}

// 1. Address decoding & validation
assert(isValidXelisAddress(RECIPIENT, 'xel'), 'mainnet address valid')
assert(!isValidXelisAddress('xel:invalid', 'xel'), 'invalid address rejected')
const tsAddrHex = bytesToHex(addressToBytes(RECIPIENT))
const pyAddrHex = execFileSync(PY, [
  '-c',
  `import sys; sys.path.insert(0, '/Users/adrien/.gemini/antigravity/scratch/xelis-vault/sdk/xvault'); from xvault.crypto import address_to_bytes; print(address_to_bytes('${RECIPIENT}').hex())`,
]).toString().trim()
assert(tsAddrHex === pyAddrHex, `addressToBytes mismatch: ts=${tsAddrHex} py=${pyAddrHex}`)
console.log('✓ addressToBytes exact match:', tsAddrHex)

// 2. Build a 4-member ring & sign in TypeScript
const kps = [keygen(), keygen(), keygen(), keygen()]
const signerPos = 2
const ringIndices = [0, 3, 7, 11]
const ringPksHex = kps.map((k) => k.pkHex)
const relayerFee = 4_000_000n
const notBeforeTopo = 10_650_800

const sig = signRing({
  contractHashHex: MIXER_V6_CONTRACT,
  denomIdx: 0,
  recipientAddress: RECIPIENT,
  ringIndices,
  ringPksHex,
  signerPos,
  sk: kps[signerPos].sk,
  relayerFee,
  notBeforeTopo,
})

// Verify in TS
assert(
  verifyRing({
    contractHashHex: MIXER_V6_CONTRACT,
    denomIdx: 0,
    recipientAddress: RECIPIENT,
    ringIndices,
    ringPksHex,
    sig,
    relayerFee,
    notBeforeTopo,
  }),
  'TS verifyRing failed on own signature',
)

// Tamper checks in TS
assert(
  !verifyRing({
    contractHashHex: MIXER_V6_CONTRACT,
    denomIdx: 0,
    recipientAddress: 'xel:6swtk2yq3kg0n4jumuckk35w50yx88dgfj5pmffvyay832r30pqqqyt4zuy',
    ringIndices,
    ringPksHex,
    sig,
    relayerFee,
    notBeforeTopo,
  }),
  'tampered recipient must fail',
)
assert(
  !verifyRing({
    contractHashHex: MIXER_V6_CONTRACT,
    denomIdx: 0,
    recipientAddress: RECIPIENT,
    ringIndices,
    ringPksHex,
    sig,
    relayerFee: relayerFee + 1n,
    notBeforeTopo,
  }),
  'tampered relayer_fee must fail',
)
assert(
  !verifyRing({
    contractHashHex: MIXER_V6_CONTRACT,
    denomIdx: 0,
    recipientAddress: RECIPIENT,
    ringIndices,
    ringPksHex,
    sig,
    relayerFee,
    notBeforeTopo: notBeforeTopo + 1,
  }),
  'tampered not_before_topo must fail',
)
console.log('✓ TS signRing / verifyRing & tamper checks passed')

// 3. Cross-verify TS signature in Python xvault.mixer_v6.verify_ring
const payload = JSON.stringify({
  contract: MIXER_V6_CONTRACT,
  denom_idx: 0,
  recipient: RECIPIENT,
  ring_indices: ringIndices,
  ring_pks: ringPksHex,
  key_image: sig.keyImageHex,
  c0: sig.c0Hex,
  responses: sig.responsesHex,
  relayer_fee: Number(relayerFee),
  not_before_topo: notBeforeTopo,
})
const pyVerifyOut = execFileSync(PY, [
  '-c',
  `
import json, sys
sys.path.insert(0, '/Users/adrien/.gemini/antigravity/scratch/xelis-vault/sdk/xvault')
from xvault.crypto import address_to_bytes
from xvault.mixer_v6 import RingSignature, verify_ring
p = json.loads(sys.argv[1])
sig = RingSignature(
    key_image=bytes.fromhex(p['key_image']),
    c0=bytes.fromhex(p['c0']),
    responses=[bytes.fromhex(r) for r in p['responses']],
)
ok = verify_ring(
    bytes.fromhex(p['contract']),
    p['denom_idx'],
    address_to_bytes(p['recipient']),
    p['ring_indices'],
    [bytes.fromhex(pk) for pk in p['ring_pks']],
    sig,
    relayer_fee=p['relayer_fee'],
    not_before_topo=p['not_before_topo'],
)
print('PY_VERIFY=' + str(ok))
`,
  payload,
]).toString().trim()
assert(pyVerifyOut === 'PY_VERIFY=True', `Python verify_ring failed on TS signature: ${pyVerifyOut}`)
console.log('✓ TS → Python verify_ring: True')

// 4. Cross-verify Python signature in TypeScript verifyRing
const pySigJson = execFileSync(PY, [
  '-c',
  `
import json, sys
sys.path.insert(0, '/Users/adrien/.gemini/antigravity/scratch/xelis-vault/sdk/xvault')
from xvault.crypto import address_to_bytes
from xvault.mixer_v6 import keygen, sign_ring, scalar_encode
kps = [keygen() for _ in range(4)]
ring_indices = [1, 4, 8, 12]
ring_pks = [pk for _, pk in kps]
sig = sign_ring(
    bytes.fromhex('${MIXER_V6_CONTRACT}'),
    0,
    address_to_bytes('${RECIPIENT}'),
    ring_indices,
    ring_pks,
    1,
    kps[1][0],
    relayer_fee=4000000,
    not_before_topo=10650900,
)
print(json.dumps({
    'sk_hex': scalar_encode(kps[1][0]).hex(),
    'pk_hex': kps[1][1].hex(),
    'ring_indices': ring_indices,
    'ring_pks': [pk.hex() for pk in ring_pks],
    'key_image': sig.key_image.hex(),
    'c0': sig.c0.hex(),
    'responses': [r.hex() for r in sig.responses],
}))
`,
]).toString().trim()

const pySig = JSON.parse(pySigJson) as {
  sk_hex: string
  pk_hex: string
  ring_indices: number[]
  ring_pks: string[]
  key_image: string
  c0: string
  responses: string[]
}
const derived = deriveFromSecretHex(pySig.sk_hex)
assert(derived.pkHex === pySig.pk_hex, 'deriveFromSecretHex pk mismatch')
assert(derived.kiHex === pySig.key_image, 'deriveFromSecretHex key_image mismatch')
assert(
  verifyRing({
    contractHashHex: MIXER_V6_CONTRACT,
    denomIdx: 0,
    recipientAddress: RECIPIENT,
    ringIndices: pySig.ring_indices,
    ringPksHex: pySig.ring_pks,
    sig: {
      keyImageHex: pySig.key_image,
      c0Hex: pySig.c0,
      responsesHex: pySig.responses,
    },
    relayerFee: 4_000_000n,
    notBeforeTopo: 10_650_900,
  }),
  'TS verifyRing failed on Python signature',
)
console.log('✓ Python → TS derive + verifyRing: true')

// 5. Note encode/decode + spentKey + decoy selector
const { note } = createNoteV6(0)
const token = encodeNoteToken(note)
const decoded = decodeNoteInput(token)
assert(decoded.note.sk_hex === note.sk_hex && decoded.kp.pkHex === note.pk_hex, 'note roundtrip ok')
assert(spentKeyOf(note.key_image_hex).startsWith('ki:') && spentKeyOf(note.key_image_hex).length === 67, 'spentKey format ok')
const decoys = selectDecoys(20, 5, 8)
assert(decoys.length === 8 && decoys.includes(5), 'decoys length & inclusion ok')
for (let i = 1; i < decoys.length; i++) assert(decoys[i] > decoys[i - 1], 'decoys strictly ascending')
console.log('✓ Note codec, spentKey, and gamma decoy selector passed')
console.log('ALL PRIVACYMIXER V6.1 TS ↔ PYTHON CROSS-CHECKS PASSED')
