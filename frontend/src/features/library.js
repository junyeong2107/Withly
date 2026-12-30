import { create } from 'zustand'
import { loadLibrary, writeLibrary } from './libraryApi'

export const useLibrary = create((set, get) => ({
  assets: [], environments: [], busy: true, error: '', ready: false,
  async refresh() {
    set({busy:true, error:''})
    try {
      const snapshot = await loadLibrary()
      set({...snapshot, ready:true})
    } catch {
      set({error:'목록을 불러오지 못했습니다.', ready:false})
    } finally {
      set({busy:false})
    }
  },
  async save(path, data, revision) {
    if (get().busy) return false
    set({busy:true, error:''})
    try {
      await writeLibrary(path, data, revision)
      await get().refresh()
      if (!get().ready) set({error:'저장은 완료됐습니다. 목록만 다시 조회하세요.'})
      return true
    } catch (error) {
      set({busy:false, error:error.status === 409 ? error.message+' 새로고침 후 다시 선택하세요.' : error.status === undefined ? '연결을 확인하고 같은 양식을 다시 제출하세요.' : error.message})
      return false
    }
  }
}))
