// Only data frozen at analysis time is relevant, including candidate identities.
// ComparisonEngine.project uses the target for updates and the change slot for drafts.
export function pairedTools(result){
  const left=new Map(result.baseline.tools.map(t=>[t.id,t]))
  const right=new Map(result.proposed.tools.map(t=>[t.id,t]))
  const pairs=result.snapshot.changes.map((change,index)=>{
    const before=left.get(change.targetId)
    const id=change.kind==='update'?change.targetId:change.existingId ?? 'draft-'+index
    const after=change.kind==='remove'?undefined:right.get(id)
    left.delete(change.targetId)
    right.delete(id)
    return {kind:change.kind,before,after}
  })
  for(const [id,before] of left){
    pairs.push({kind:'same',before,after:right.get(id)})
    right.delete(id)
  }
  for(const after of right.values()) pairs.push({kind:'unmatched',after})
  return pairs
}

// Assessment evaluates each saved requirement once, with the original R:i/T:i
// proof slots. Verify both endpoints and direction, or the saved task target,
// before presenting the two verdicts as answers to the same requirement.
const kinds={installed:'설치됨',connected:'연결됨',depends:'의존함',uses:'사용함'}
function scope(t){
  return t.name+' · '+t.role+' ['+t.id.slice(0,6)+'] ('+(t.model??'모델 미입력')+' / '+(t.version??'버전 미입력')+')'
}
export function requirements(result,pairs,field){
  const relation=field==='compatibility'
  const input=result.snapshot.input
  const sources=relation?input.edges:input.tasks
  const tools=new Map(pairs.filter(x=>x.before).map(x=>[x.before.id,x]))
  function endpoint(id,changed){
    const pair=tools.get(id)
    if(!pair) return null
    if(!changed) return pair.before
    if(pair.kind==='remove') return {...pair.before,name:pair.before.name+' (제거)',model:null,version:null}
    return pair.after
  }
  const taskNames=new Set()
  const repeated=new Set()
  for(const task of input.tasks){
    if(taskNames.has(task.name))repeated.add(task.name)
    taskNames.add(task.name)
  }
  const sides=[result.baseline,result.proposed].map((report,side)=>{
    const rows=report[field]
    if(!relation) return sources.map((task,slot)=>{
      // Duplicate titles require a proof bound to this saved task and asset.
      const matches=rows.filter(row=>row.target===task.name && (!repeated.has(task.name) ||
        row.evidence?.some(proof=>proof.target?.startsWith('T:'+slot+':') &&
          task.assets.some(id=>proof.coverage?.[endpoint(id,side)?.id]))))
      return matches.length===1?matches[0]:null
    })
    // A relation is directed. Its rendered name alone is not an identifier.
    const byTarget=new Map()
    for(const row of rows) byTarget.set(row.target,byTarget.has(row.target)?null:row)
    return sources.map(edge=>{
      const a=endpoint(edge.from,side),b=endpoint(edge.to,side)
      if(!a || !b || !kinds[edge.kind]) return null
      return byTarget.get(scope(a)+' → '+kinds[edge.kind]+' → '+scope(b))
    })
  })
  const used=[new Set(),new Set()]
  const groups=sources.map((source,i)=>{
    const ids=relation?[source.from,source.to]:source.assets
    const rows=sides.map((list,side)=>{
      const row=list[i]
      if(!row || used[side].has(row) || !ids.every(id=>endpoint(id,side))) return null
      used[side].add(row)
      return row
    })
    return {source,rows}
  })
  for(const [side,report] of [result.baseline,result.proposed].entries()){
    for(const row of report[field]){
      if(!used[side].has(row)) groups.push({rows:side?[null,row]:[row,null]})
    }
  }
  return groups
}
