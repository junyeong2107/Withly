function userMessage(error,status){
  if(error.code==='STALE_BASE') return '환경 정보가 변경되었습니다. 변경 내용을 확인해 주세요.'
  if(error.code==='READ_ONLY') return '읽기 전용 검수 화면입니다. 입력한 내용은 저장되지 않습니다.'
  if(status>=500) return '저장소에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.'
  if(status===404) return '항목을 찾을 수 없습니다. 목록을 새로고침해 주세요.'
  if(status===409) return '저장된 내용이나 상태가 바뀌었습니다. 최신 정보를 확인해 주세요.'
  return /[가-힣]/.test(error.message) && !/[A-Z_]{3,}|[a-f\d]{8}-/.test(error.message)
    ? error.message : '입력한 항목과 선택한 조건을 확인하세요.'
}
// Comparison failures can include a raw fetch exception or an untrusted proxy body.
export function comparisonMessage({status,code}){
  if(status===405 || code==='READ_ONLY')
    return '읽기 전용 검수 화면에서는 비교 결과를 저장할 수 없습니다. 기존 결과는 계속 확인할 수 있습니다.'
  if(status===400)
    return '비교 조건이 올바르지 않습니다. 시작일과 종료일, 기간 전에 종료한 결제 선택을 확인한 뒤 다시 비교하세요.'
  if(status===409){
    const reason=code==='STALE_BASE'?'비교 기준이 변경되었습니다.':
      code==='KEY_REUSED'?'다른 입력에 이미 사용한 요청입니다.':'계획의 저장 상태와 요청이 일치하지 않습니다.'
    return reason+' ‘다시 조회’를 눌러 최신 계획과 기준을 확인하세요.'
  }
  if(status>=500) return '서버 오류로 비교 결과를 확인하지 못했습니다. 잠시 후 다시 비교하세요.'
  if(!status) return '서버에 연결하지 못했습니다. 네트워크 연결을 확인한 뒤 다시 비교하세요.'
  return '비교 결과를 저장하지 못했습니다. 계획과 접근 권한을 확인하세요.'
}

export async function send(path, options = {}) {
  const response = await fetch('/api/v1/' + path, options)
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw Object.assign(new Error(userMessage(error ?? {},response.status)), {status:response.status,code:error?.code})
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
