import { isValidXelisAddress, selectDecoys, signRing, verifyRing } from './crypto'
import type { Note } from './backup'
import { DENOMS, MAX_RING_SIZE, MIN_RING_SIZE, STALE_POOL_ESCAPE_TOPOS, minRelayerFeeForRing } from './protocol'
import { fetchMixerStats, fetchPoolNotes, checkKeyImageSpent } from './reader'
import { validProof } from './relay-pool'
import type { RelayPayload } from './tx'

async function poolData(pool: number) {
  const stats = await fetchMixerStats(true)
  if (!stats.solvencyOk) throw Error('Reserve shortfall. Keep your note. Withdrawals are blocked.')
  const count = stats.poolCounts[pool]
  const notes = await fetchPoolNotes(pool,count)
  const extra = count < MIN_RING_SIZE ? STALE_POOL_ESCAPE_TOPOS : 0
  const eligible = notes.map(n => stats.emode || stats.topoheight >= n.unlockTopo + extra)
  return {stats, notes, eligible, extra}
}

export async function plan(note: Note) {
  const {stats,notes,eligible,extra} = await poolData(note.pool)
  const own = notes.findIndex(n => n.pkHex === note.key.pkHex)
  if (own < 0) throw Error('No matching deposit yet. Check the original transaction before retrying.')
  if (await checkKeyImageSpent(note.key.kiHex)) throw Error('This note has already been spent.')
  const size = Math.min(MAX_RING_SIZE, eligible.filter(Boolean).length)
  const remaining = Math.max(0, notes[own].unlockTopo + extra - stats.topoheight)
  const reason = !eligible[own] ? 'Locked for up to ' + remaining.toLocaleString('en-US') + ' more topoheights at the current pool size.'
    : size < MIN_RING_SIZE && !stats.emode && notes.length >= MIN_RING_SIZE ? 'Waiting for four eligible notes.' : ''
  return {stats,notes,eligible,own,size,reason}
}

export async function buildProof(note: Note, recipient: string, fee: number, size: number, reviewedEmergency: boolean) {
  if (!isValidXelisAddress(recipient) || recipient !== recipient.toLowerCase()) throw Error('Enter a valid lowercase mainnet address.')
  const {stats, notes, eligible, own, size: available, reason} = await plan(note)
  if (reason) throw Error(reason)
  // Additional eligible deposits must not change the ring or fee the user approved.
  if (stats.emode !== reviewedEmergency || (stats.emode && fee))
    throw Error('Withdrawal mode changed. Refresh eligibility and review the payout.')
  if (!Number.isInteger(size) || size < 1 || size > available ||
      (size < MIN_RING_SIZE && !stats.emode && notes.length >= MIN_RING_SIZE))
    throw Error('The selected ring is no longer available. Refresh eligibility and review the payout.')
  if (fee !== 0 && fee !== Number(minRelayerFeeForRing(size)))
    throw Error('Relay reward mismatch. Review the payout.')
  const ringIndices = selectDecoys(notes.length, own, size, eligible)
  const input = {denomIdx:note.pool,recipientAddress:recipient,ringIndices,
    ringPksHex:ringIndices.map(i=>notes[i].pkHex), relayerFee:BigInt(fee),notBeforeTopo:0}
  const sig = signRing({...input, signerPos:ringIndices.indexOf(own), sk:note.key.sk})
  if (!verifyRing({...input,sig})) throw Error('Local proof verification failed.')
  return {denom_idx:note.pool, ring_indices:ringIndices, recipient, relayer_fee:fee, not_before_topo:0,
    key_image:sig.keyImageHex,c0:sig.c0Hex,responses:sig.responsesHex} satisfies RelayPayload
}

export async function verifySubmission(p: RelayPayload) {
  if (!validProof(p) || !isValidXelisAddress(p.recipient) ||
      BigInt(p.relayer_fee)<minRelayerFeeForRing(p.ring_indices.length) ||
      BigInt(p.relayer_fee)>DENOMS[p.denom_idx].atomic/4n) throw Error('Invalid relay proof or reward.')
  const {stats, notes, eligible} = await poolData(p.denom_idx)
  if (stats.emode || p.not_before_topo > stats.topoheight ||
      (p.ring_indices.length < MIN_RING_SIZE && notes.length >= MIN_RING_SIZE) ||
      p.ring_indices.some(i=>!eligible[i])) throw Error('Relay disabled or ring not eligible.')
  if (await checkKeyImageSpent(p.key_image)) throw Error('Already spent. Do not submit.')
  if (!verifyRing({denomIdx:p.denom_idx,recipientAddress:p.recipient,ringIndices:p.ring_indices,
    ringPksHex:p.ring_indices.map(i=>notes[i].pkHex), relayerFee:BigInt(p.relayer_fee),
    notBeforeTopo:p.not_before_topo, sig:{keyImageHex:p.key_image,c0Hex:p.c0,responsesHex:p.responses}}))
    throw Error('Invalid proof for this recipient, fee or deployment.')
}
