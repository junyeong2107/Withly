export async function send(path, options = {}) {
  const response = await fetch('/api/v1/' + path, options)
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw Object.assign(new Error(error.message || '요청을 처리할 수 없습니다.'), {status:response.status})
  }
  return response
}

export async function request(path, options = {}) {
  const response = await send(path, options)
  return response.status === 204 ? null : response.json()
}

export async function page(path, params, options = {}) {
  const response = await send(path + '?' + params, options)
  return {rows:await response.json(), next:response.headers.get('Next-Cursor')}
}

export async function list(path, options = {}) {
  const rows = []
  let cursor = ''
  do {
    const query = new URLSearchParams({limit:'100'})
    if (cursor) query.set('cursor',cursor)
    const result = await page(path,query,options)
    rows.push(...result.rows)
    cursor = result.next
  } while (cursor)
  return rows
}
