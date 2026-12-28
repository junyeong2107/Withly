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
      return true
    } catch (error) {
      set({busy:false, error:error.status === undefined ? '연결을 확인하고 같은 양식을 다시 제출하세요.' : error.message})
      return false
    }
  }
}))
