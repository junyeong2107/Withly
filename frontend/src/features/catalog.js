import {useEffect,useState} from 'react'
import {page,request} from '../shared/api.js'

export function useCatalog(itemId, search) {
  const [options,setOptions]=useState(null)
  const [menuError,setMenuError]=useState('')
  const [result,setResult]=useState({})
  const [attempt,setAttempt]=useState(0)
  const key=itemId ? 'item/'+itemId : 'list/'+search

  useEffect(()=>{
    if(options) return
    const controller=new AbortController()
    request('catalog/categories?view=explore',{signal:controller.signal})
      .then(value=>{if(!controller.signal.aborted) setOptions(value)})
      .catch(e=>{if(!controller.signal.aborted) setMenuError(e.message)})
    return ()=>controller.abort()
  },[options,attempt])

  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    const load=itemId
      ? request('catalog/items/'+encodeURIComponent(itemId),{signal})
      : page('catalog/items',search,{signal})
    load.then(data=>{
      if(!signal.aborted) setResult({key,attempt,data})
    }).catch(error=>{
      if(!signal.aborted) setResult({key,attempt,error:error.message,status:error.status})
    })
    return ()=>controller.abort()
  },[key,itemId,attempt,search])

  const active=result.key===key && result.attempt===attempt ? result : {}
  function retry(){
    setMenuError('')
    setAttempt(n=>n+1)
  }
  return {options,...active,error:menuError || active.error,retry}
}
