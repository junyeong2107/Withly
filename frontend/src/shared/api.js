export async function request(path, options = {}) {
  const response = await fetch('/api/v1/' + path, options)
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw Object.assign(new Error(error.message || '요청을 처리할 수 없습니다.'), {status:response.status})
  }
  return response.status === 204 ? null : response.json()
}

export async function list(path) {
  const rows = []
  let cursor = ''
  do {
    const result = await fetch('/api/v1/' + path + '?limit=100' + (cursor ? '&cursor=' + cursor : ''))
    if (!result.ok) throw new Error('목록을 불러오지 못했습니다.')
    rows.push(...await result.json())
    cursor = result.headers.get('Next-Cursor')
  } while (cursor)
  return rows
}
