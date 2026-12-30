function userMessage(error,status){
  if(error.code==='STALE_BASE') return '환경 정보가 변경되었습니다. 변경 내용을 확인해 주세요.'
  if(error.code==='READ_ONLY') return '읽기 전용 검수 화면입니다. 입력한 내용은 저장되지 않습니다.'
  if(status>=500) return '저장소에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.'
  if(status===404) return '항목을 찾을 수 없습니다. 목록을 새로고침해 주세요.'
  if(status===409) return '저장된 내용이나 상태가 바뀌었습니다. 최신 정보를 확인해 주세요.'
  return /[가-힣]/.test(error.message) && !/[A-Z_]{3,}|[a-f\d]{8}-/.test(error.message)
    ? error.message : '입력한 항목과 선택한 조건을 확인하세요.'
}
export async function send(path, options = {}) {
  const response = await fetch('/api/v1/' + path, options)
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw Object.assign(new Error(userMessage(error,response.status)), {status:response.status})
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
