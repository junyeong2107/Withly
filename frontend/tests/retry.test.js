import test from 'node:test'
import assert from 'node:assert/strict'
import {writeLibrary} from '../src/features/libraryApi.js'

test('uncertain results retain keys by action, body and revision until a definitive response', async t=>{
  const calls = []
  const statuses = [500, 201, 201, 201, 409, 201, 204]
  t.mock.method(globalThis,'fetch',async (url,{headers,method})=>{
    calls.push({url,headers,method})
    const status=statuses.shift()
    return new Response(status===204 ? null : '{}',{status})
  })
  const send = revision => writeLibrary('environments/example/assets',{assetId:'a',role:'독서'},revision)
  await assert.rejects(send(0),{status:500})
  await send(1)
  await send(0)
  await send(0)
  await assert.rejects(send(2),{status:409})
  await send(2)
  await writeLibrary('environments/example/assets/a',undefined,3)
  const keys=calls.map(item=>item.headers['Idempotency-Key'])
  assert.equal(keys[0],keys[2])
  assert.notEqual(keys[0],keys[1])
  assert.notEqual(keys[0],keys[3])
  assert.notEqual(keys[4],keys[5])
  assert.equal(keys[6],undefined)
  assert.equal(calls[6].method,'DELETE')
  assert.equal(calls[6].headers['If-Match'],'"3"')
})
