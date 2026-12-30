export const axes=['type','kind','purpose']

export function itemQuery(params) {
  const query=new URLSearchParams(params)
  if(!query.has('limit')) query.set('limit','3')
  if(!query.has('sort')) query.set('sort','name')
  return query.toString()
}

export function selections(params,options) {
  const choices={type:options.types,kind:options.kinds,purpose:options.purposes}
  const selected=[]
  if(params.has('q')) selected.push({key:'q',id:params.get('q'),name:'검색어 “'+params.get('q')+'”'})
  for(const key of axes) {
    for(const id of new Set(params.getAll(key))){
      const entry=choices[key].find(row=>row.id===id)
      selected.push({key,id,name:entry?.name || '알 수 없는 조건 ('+id+')'})
    }
  }
  return selected
}

// A page boundary belongs to exactly one set of filters and one sort order.
export function changeQuery(current,key,value,kinds){
  const next=new URLSearchParams(current)
  next.delete('cursor')
  if(axes.includes(key)){
    if(next.getAll(key).includes(value)) next.delete(key,value)
    else next.append(key,value)
    if(key==='type' && next.has('type')){
      const allowed=next.getAll('type')
      for(const id of next.getAll('kind')){
        if(!kinds.some(k=>k.id===id && allowed.includes(k.parent))) next.delete('kind',id)
      }
    }
  }else if(value.trim()){
    next.set(key,value.trim())
  }else next.delete(key)
  return next
}
