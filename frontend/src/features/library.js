import { create } from 'zustand'
import { list, request } from '../shared/api'

export const useLibrary = create((set, get) => ({
  assets: [], environments: [], busy: true, error: '', ready: false,
  async refresh() {
    set({busy:true, error:''})
    try {
      const [assets, environments] = await Promise.all([list('assets'), list('environments')])
      set({assets, environments, ready:true})
    } catch {
      set({error:'목록을 불러오지 못했습니다.', ready:false})
    } finally {
      set({busy:false})
    }
  },
  async save(path, data, revision) {
    if (get().busy) return false
    const body = JSON.stringify(data)
    const signature = JSON.stringify([path, body, revision])
    const key = get().pending?.signature === signature ? get().pending.key : crypto.randomUUID()
    const headers = {}
    if (data) {
      headers['Content-Type'] = 'application/json'
      headers['Idempotency-Key'] = key
    }
    if (revision !== undefined) headers['If-Match'] = '"' + revision + '"'
    set({busy:true, error:'', pending:{key, signature}})
    try {
      await request(path, {method:data ? 'POST' : 'DELETE', headers, body})
      set({pending:null})
      await get().refresh()
      return true
    } catch (error) {
      set({busy:false, error:error instanceof TypeError ? '연결을 확인하고 같은 양식을 다시 제출하세요.' : error.message})
      return false
    }
  }
}))
