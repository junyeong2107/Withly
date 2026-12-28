import {useEffect, useRef, useState} from 'react'
import {list, page, request} from '../shared/api.js'

export function useCatalog(itemId, search) {
  const key = JSON.stringify([itemId,search])
  const [result, setResult] = useState({})
  const [attempt, setAttempt] = useState(0)
  const cachedTypes = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const {signal} = controller
    async function load() {
      try {
        const [categories,data] = await Promise.all([
          cachedTypes.current ?? list('catalog/categories',{signal}),
          itemId
            ? request('catalog/items/' + encodeURIComponent(itemId), {signal})
            : page('catalog/items', search, {signal})
        ])
        if (signal.aborted) return
        cachedTypes.current = categories
        setResult({key,attempt,data})
      } catch (error) {
        if (!signal.aborted) setResult({key,attempt,error:error.message})
      }
    }
    load()
    return () => controller.abort()
  }, [key,attempt,search,itemId])

  const current = key===result.key && attempt===result.attempt ? result : {}
  return {...current, types:cachedTypes.current || [], retry:()=>setAttempt(n=>n+1)}
}
