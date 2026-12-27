import test from 'node:test'
import assert from 'node:assert/strict'
import { endpoints, healthState, ready, submit, validProof } from '../src/lib/mixer/relay-pool.ts'

const hex = 'ab'.repeat(32)
const proof = {denom_idx:0,ring_indices:[1,2],responses:[hex,hex],key_image:hex,c0:hex,
  recipient:'xel:abc',relayer_fee:4000000,not_before_topo:1}
const urls = ['https://a.example','https://b.example']
test('operator list is bounded, deduplicated and HTTPS only outside loopback',()=>{
  assert.deepEqual(endpoints(urls.join(',')+',https://a.example/'),urls)
  assert.throws(()=>endpoints('http://a.example'))
  assert.throws(()=>endpoints('https://user:pass@a.example'))
  assert.equal(endpoints('https://a,https://b,https://c,https://d,https://e').length,4)
})
test('reject unrelated fields and malformed integers',()=>{
  assert.ok(validProof(proof))
  for (const patch of [{secret:'x'},{ring_indices:[1,1]},{relayer_fee:-1},{not_before_topo:1.5},
                        {ring_indices:[0,2**54]},{responses:[hex]}])
    assert.equal(validProof({...proof,...patch}),false)
})
test('one relay by default, explicit race tolerates a bad response',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    calls.push(url)
    assert.equal(opts.redirect,'error')
    assert.deepEqual(JSON.parse(opts.body),proof)
    return Response.json({status:'submitted',tx_hash:url.startsWith(urls[0])?'bad':hex})
  })
  await assert.rejects(submit(urls,proof,false))
  assert.equal(calls.length,1)
  assert.equal(await submit(urls,proof,true),hex)
  assert.equal(calls.length,3)
})
test('filter wrong network, contract and stale wallets',async t=>{
  const h={status:'ok',network:'mainnet',contract:hex,wallet_online:true,wallet_lag:2,emode:false,relayer_balance_atomic:40000000}
  t.mock.method(globalThis,'fetch',async()=>Response.json(h))
  assert.ok(await ready(urls[0],hex))
  assert.equal(await ready(urls[0],'different'),false)
  assert.equal(await healthState(urls[0],'different',hex),'retired-v61')
  h.emode=true
  assert.equal(await ready(urls[0],hex),false)
  h.emode=false
  h.relayer_balance_atomic=0
  assert.equal(await ready(urls[0],hex),false)
  h.relayer_balance_atomic=40000000
  h.wallet_lag=41
  assert.equal(await ready(urls[0],hex),false)
  h.wallet_lag=0
  h.network='testnet'
  assert.equal(await ready(urls[0],hex),false)
})
