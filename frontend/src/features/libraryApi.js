import { list, request } from '../shared/api.js'

export async function loadLibrary() {
  const [assets, environments] = await Promise.all([list('assets'), list('environments')])
  return {assets, environments}
}

// Keep unresolved POSTs across forms for the lifetime of this page.
const pending = new Map()

export async function writeLibrary(path, data, revision) {
  const headers = {}
  if (revision !== undefined) headers['If-Match'] = '"' + revision + '"'
  if (data === undefined) return request(path, {method:'DELETE', headers})

  const body = JSON.stringify(data)
  if (revision !== undefined && /^(assets|environments|plans)\/[^/]+$/.test(path)) {
    headers['Content-Type'] = 'application/json'
    return request(path, {method:'PATCH', headers, body})
  }
  const signature = JSON.stringify([path, body, revision])
  const key = pending.get(signature) ?? crypto.randomUUID()
  headers['Content-Type'] = 'application/json'
  headers['Idempotency-Key'] = key
  pending.set(signature, key)
  try {
    const result=await request(path, {method:'POST', headers, body})
    pending.delete(signature)
    return result
  } catch (error) {
    if (error.status >= 400 && error.status < 500) pending.delete(signature)
    throw error
  }
}
