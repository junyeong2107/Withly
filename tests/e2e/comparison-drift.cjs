// Synthetic loopback API backed by isolated MySQL. Run 'before' against the baseline.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {get,change,call,post}=require('./comparison.cjs')
const {linked,known,submit,keep,pathOf}=require('./comparison-integrity.cjs')
const mode=process.argv[3],file=process.argv[4]
assert(/^\.tmp\/[a-z0-9_-]+\.json$/i.test(file))
const plan=path=>'plans/'+path.split('/').at(-1)
async function example(){
  const {v,b}=await linked()
  const path=pathOf(v)
  const record=await submit(path,0)
  await change('assets/'+b.id,{model:'교정 2',version:'3.0'},0)
  const view=await get(v.path)
  assert.equal(view.validity,'expired')
  assert.deepEqual(view.latestComparison,record)
  assert.deepEqual(view.differences,[])
  return {path,assetId:b.id,comparisonId:record.id}
}
async function before(){
  assert(!fs.existsSync(file))
  const item=await example()
  const view=await get(plan(item.path))
  assert.equal(view.sharedChanges,undefined)
  console.log('before',item,view.state,view.validity,view.differences,view.expiryReasons)
  fs.writeFileSync(file,JSON.stringify(item),{flag:'wx'})
}
if(mode==='before')before().catch(err=>{console.error(err);process.exitCode=1})

async function wide(){
  const {a,b,c,other,v,setup}=await linked()
  const path=pathOf(v)
  const env=other.path
  const tool=async()=>post('assets',{name:b.name,type:b.type,model:'기준',version:'1.0',charges:[]})
  const twin=await tool(),extra=await tool()
  for(const [i,x] of [twin,extra].entries())await post(env+'/assets',{assetId:x.id,role:'교정'},4+i)
  const task=(name,conditions,assetIds)=>({name,conditions,assetIds})
  const edge=(x,y,kind='uses')=>({kind,fromAssetId:x.id,toAssetId:y.id})
  const old={...setup,tasks:[
    task('출고',[ 'PDF','서명' ],[a.id]),
    task('출고',['교정본'],[a.id,b.id]),
    task('유지 작업',['인쇄 준비'],[a.id]),
    task('빠진 작업',['제출'],[a.id]),
    task('전용 작업',['간접'],[b.id])
  ],relations:[edge(a,b),edge(a,twin),edge(b,c)]}
  await change(env,old,6)
  const room=await get(env)
  const second=await post('environments',{name:'부 편집 '+a.id.slice(0,7),purpose:'가상 검토'})
  const secondPath='environments/'+second.id
  await post(secondPath+'/assets',{assetId:a.id,role:'보조'},0)
  const first=await submit(path,0)
  await change('assets/'+c.id,{model:'범위 밖'},0)
  await change('assets/'+b.id,{charges:[known()]},0)
  const clean=await get(v.path)
  assert.equal(clean.validity,'valid')
  assert.deepEqual(clean.sharedChanges,[])
  const current={...old,name:other.name+' 변경',roles:[{assetId:a.id,role:'검토 책임'},{assetId:b.id,role:'검토 보조'}],
    tasks:[old.tasks[1],{...old.tasks[0],conditions:['PDF','승인','교정 완료']},old.tasks[2],
      task('신규 작업',['원본 확인'],[a.id]),{...old.tasks[4],conditions:['간접 변경']}]}
  // A second edit changes participants without conflating the other task of the same name.
  current.tasks[0]={...old.tasks[1],assetIds:[a.id,twin.id]}
  current.relations=[edge(b,a,'depends'),edge(a,extra,'installed'),edge(c,b)]
  await change(env,current,room.revision)
  await change('assets/'+b.id,{model:'교정판 2',version:'3.7'},1)
  await call('DELETE','assets/'+b.id,null,2,204)
  await change(secondPath,{name:second.name,purpose:second.purpose,roles:[{assetId:a.id,role:'대조'}]},1)
  const view=await get(v.path)
  const rows=view.sharedChanges
  assert.deepEqual(view.latestComparison,first)
  const subset=(field,peer=null)=>rows.filter(r=>r.field===field&&r.target.environmentId===other.id&&r.target.neighborId===peer)
  function text(field,from,to,id=null){
    const xs=subset(field,id)
    assert.equal(xs.length,1,field)
    assert.deepEqual([xs[0].before.text,xs[0].after.text],[from,to])
  }
  text('environment',old.name,current.name)
  text('role','공유 작성','검토 책임')
  text('neighborRole','교정','검토 보조',b.id)
  text('model',b.model,'교정판 2',b.id)
  text('version',b.version,'3.7',b.id)
  text('status',b.status,'archived',b.id)
  const roles=rows.filter(x=>x.target.environmentId===second.id)
  assert.equal(roles.length,1)
  assert.deepEqual([roles[0].field,roles[0].before.text,roles[0].after.text],['role','보조','대조'])
  for(const [field,i,j] of [['conditions',0,1],['participants',1,0]]){
    const edits=subset(field)
    assert.equal(edits.length,1)
    assert.deepEqual(edits[0].before.task,old.tasks[i])
    assert.deepEqual(edits[0].after.task,current.tasks[j])
  }
  const tasks=subset('task')
  assert.deepEqual(tasks.find(x=>x.action==='added').after.task,current.tasks[3])
  assert.deepEqual(tasks.find(x=>x.action==='removed').before.task,old.tasks[3])
  for(const [peer,prev,next] of [[b,old.relations[0],current.relations[0]],[twin,old.relations[1],null],[extra,null,current.relations[1]]]){
    const entries=subset('relation',peer.id)
    assert.equal(entries.length,1)
    assert.equal(entries[0].target.neighborName,b.name)
    assert.deepEqual(entries[0].before?.relation??null,prev)
    assert.deepEqual(entries[0].after?.relation??null,next)
  }
  assert.equal(rows.length,14)
  assert(!JSON.stringify(rows).includes(c.id))
  assert(!JSON.stringify(rows).includes('전용 작업'))
  assert(rows.every(x=>x.target.assetId===a.id))
  assert.equal((await keep(path,1,first,409)).code,'INVALID_STATE')
  console.log('simultaneous',first.id,rows.length,'primary',a.id,'peer',b.id,'same',twin.id,extra.id)
  return {path,anchor:a.id,peer:b.id,other:other.id,comparisonId:first.id,input:v.input}
}
async function compareEdges(){
  const {a,b,other,v,setup}=await linked()
  const url=pathOf(v)
  const prev=await submit(url,0)
  let revision=4
  const old=setup.relations[0]
  const flip={...old,fromAssetId:b.id,toAssetId:a.id}
  for(const next of [{...old,kind:'depends'},flip,null,old]){
    await change(other.path,{...setup,relations:next?[next]:[]},revision++)
    const plan=await get(v.path)
    if(next===old){
      assert.equal(plan.validity,'valid')
      assert.deepEqual(plan.sharedChanges,[])
    }else{
      assert.equal(plan.sharedChanges.length,1)
      const row=plan.sharedChanges[0]
      assert.deepEqual(row.before.relation,old)
      assert.deepEqual(row.after?.relation??null,next)
    }
    assert.deepEqual(plan.latestComparison,prev)
  }
  await change(other.path,{...setup,tasks:[{...setup.tasks[0],conditions:['SVG']},setup.tasks[1]]},revision++)
  await change('assets/'+a.id,{version:'원본 변경'},0)
  const both=await get(v.path)
  assert(both.differences.length>0)
  assert.equal(both.sharedChanges[0].after.task.conditions[0],'SVG')
  console.log('relation kind, reverse, detach, restored, local+shared',prev.id)
  return {path:url}
}
async function cases(){
  assert(!fs.existsSync(file))
  const saved=mode==='review'?await example():JSON.parse(fs.readFileSync(process.argv[5]))
  const observed=await get(plan(saved.path))
  assert.equal(observed.latestComparison.id,saved.comparisonId)
  assert.deepEqual(observed.sharedChanges.map(x=>[x.field,x.before.text,x.after.text]),
    [['model','기준','교정 2'],['version','1.0','3.0']])
  assert(observed.sharedChanges.every(x=>x.target.neighborId===saved.assetId))
  console.log('same baseline',saved.comparisonId)
  const entries={saved}
  entries.multiple=await wide()
  fs.writeFileSync(file,JSON.stringify(entries),{flag:'wx'})
  entries.local=await compareEdges()
  fs.writeFileSync(file,JSON.stringify(entries))
}
if(mode==='after'||mode==='review')cases().catch(e=>{console.error(e);process.exitCode=1})

async function profiles(){
  const collection=JSON.parse(fs.readFileSync(file))
  const saved=collection.saved
  const actual=await get(plan(saved.path))
  assert.equal(actual.latestComparison.id,saved.comparisonId)
  const rich=await get(plan(collection.multiple.path))
  assert.equal(rich.sharedChanges.length,14)
  const oldRoom=rich.latestComparison.snapshot.directSharing[collection.multiple.anchor].find(entry=>entry.usage.environmentId===collection.multiple.other)
  const others=await get('environments/'+collection.multiple.other)
  assert.deepEqual(oldRoom.tasks.find(t=>t.name==='출고'&&t.assetIds.length===1).conditions,['PDF','서명'])
  assert.deepEqual(others.tasks[1].conditions,['PDF','승인','교정 완료'])
  assert.equal((await get('assets/'+collection.multiple.peer)).status,'archived')
  console.log('same saved ID',actual.latestComparison.id,'room',others.id)
  if(process.argv[5]){
    const legacy=await get(plan(process.argv[5]))
    assert.deepEqual(legacy.sharedChanges.map(x=>x.field),['model','version','status'])
    assert(legacy.sharedChanges.every(x=>x.action==='unrecorded' && !x.before))
    assert.equal(legacy.latestComparison.ruleVersion,'P05-P08/09.7.7')
    collection.legacy={path:process.argv[5]}
    if(process.argv[6]){
      const old=await get(plan(process.argv[6]))
      assert.equal(old.latestComparison.snapshot.directSharing,null)
      assert.equal(old.sharedChanges[0].action,'unrecorded')
      assert.equal(old.sharedChanges[0].field,'sharing')
      collection.absent={path:process.argv[6]}
    }
  }
  const {v,a,b,c,other,setup,direct}=await linked()
  const path=pathOf(v)
  const first=await submit(path,0)
  await change('assets/'+c.id,{version:'범위 밖 인쇄'},0)
  await change('assets/'+b.id,{charges:[known()]},0)
  const clean=await get(v.path)
  assert.equal(clean.validity,'valid')
  assert.deepEqual(clean.sharedChanges,[])
  collection.control={path}
  const {v:v2,a:anchor,b:peer}=await linked()
  const fail=await submit(pathOf(v2),0)
  await change('assets/'+peer.id,{version:'2.9'},0)
  collection.fail={path:pathOf(v2),comparisonId:fail.id,anchor:anchor.id}
  const {v:w,other:env2,a:share,b:peer2}=await linked()
  const start=await submit(pathOf(w),0)
  const room=await get(env2.path)
  await change(env2.path,{name:room.name,purpose:room.purpose,tasks:[],relations:[]},room.revision)
  await call('DELETE',env2.path+'/assets/'+share.id,null,room.revision+1,204)
  const deleted=await get(w.path)
  assert.equal(deleted.sharedChanges.find(x=>x.field==='environment').action,'removed')
  await post(env2.path+'/assets',{assetId:share.id,role:'공유 작성'},room.revision+2)
  const added=await post('environments',{name:'별도 연습 '+share.id.slice(0,5),purpose:'가상 편집'})
  await post('environments/'+added.id+'/assets',{assetId:share.id,role:'보조'},0)
  const withAdded=await get(w.path)
  const link=withAdded.sharedChanges.find(x=>x.field==='environment'&&x.target.environmentId===added.id)
  assert.equal(link.action,'added')
  assert.equal(link.after.text,added.name)
  assert.deepEqual(start,withAdded.latestComparison)
  console.log('room addition/removal and controls',start.id)
  fs.writeFileSync(file,JSON.stringify(collection))
}
if(mode==='profiles')profiles().catch(e=>{console.error(e);process.exitCode=1})

async function pending(){
  assert(!fs.existsSync(file))
  const multiple=await wide()
  const saved=await example()
  fs.writeFileSync(file,JSON.stringify({saved,multiple}),{flag:'wx'})
}
if(mode==='pending')pending().catch(e=>{console.error(e);process.exitCode=1})
