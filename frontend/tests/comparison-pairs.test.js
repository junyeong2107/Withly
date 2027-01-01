import test from 'node:test'
import assert from 'node:assert/strict'
import {pairedTools,requirements} from '../src/features/comparisonPairs.js'

const tool=id=>({id,name:'같은 이름',role:'편집',model:'가상',version:'1'})
const [a,b,c,d]=['aaaaaa-1','bbbbbb-2','cccccc-3','draft-2'].map(tool)
const sample=()=>({
  snapshot:{input:{edges:[],tasks:[]},changes:[
    {kind:'remove',targetId:a.id},{kind:'add',existingId:c.id},{kind:'replace',targetId:b.id}]},
  baseline:{tools:[b,a]},proposed:{tools:[d,c]}
})

test('a removal and a separate acquisition with identical names are not a replacement',()=>{
  const pairs=pairedTools(sample())
  assert.deepEqual(pairs.map(p=>[p.before?.id,p.after?.id]),[
    [a.id,undefined],[undefined,c.id],[b.id,d.id]])
})

test('a new version stays on its own ID when both tool arrays are reordered',()=>{
  const data=sample()
  data.snapshot.changes=[{kind:'update',targetId:b.id}]
  data.proposed.tools=[a,{...b,version:'2'}]
  const [update,rest]=pairedTools(data)
  assert.equal(update.before.id,update.after.id)
  assert.equal(update.after.version,'2')
  assert.equal(rest.after.id,a.id)
})

test('reverse directed edges and shuffled rows match by original endpoints',()=>{
  const data=sample()
  data.snapshot.changes=[]
  data.snapshot.input.edges=[{from:a.id,to:b.id,kind:'uses'},{from:b.id,to:a.id,kind:'uses'}]
  data.proposed.tools=[a,b]
  const label=t=>'같은 이름 · 편집 ['+t.id.slice(0,6)+'] (가상 / 1)'
  const ab={target:label(a)+' → 사용함 → '+label(b)}
  const ba={target:label(b)+' → 사용함 → '+label(a)}
  data.baseline.compatibility=[ba,ab]
  data.proposed.compatibility=[ab,ba]
  const pairs=requirements(data,pairedTools(data),'compatibility')
  assert.deepEqual(pairs.map(x=>x.rows.map(r=>r.target)),[[ab.target,ab.target],[ba.target,ba.target]])
})

test('same task title needs proof of its original requirement and asset',()=>{
  const data=sample()
  data.snapshot.changes=[]
  data.proposed.tools=[b,a]
  data.snapshot.input.tasks=[a,b].map(t=>({name:'전송',assets:[t.id]}))
  const row=(asset,index)=>({target:'전송',evidence:[{target:'T:'+index+':0:'+asset.id,coverage:{[asset.id]:{}}}]})
  const first=row(a,0),second=row(b,1)
  data.baseline.tasks=[second,first]
  data.proposed.tasks=[{target:'전송'},row(b,1)]
  const groups=requirements(data,pairedTools(data),'tasks')
  assert.equal(groups[0].rows[0],first)
  assert.equal(groups[0].rows[1],null)
  assert.equal(groups[1].rows[0],second)
  assert.equal(groups[1].rows[1],data.proposed.tasks[1])
  assert.deepEqual(groups[2].rows,[null,data.proposed.tasks[0]])
})

test('a missing verdict and an unknown verdict stay distinct',()=>{
  const data=sample()
  data.snapshot.input.tasks=[{name:'제출',assets:[a.id]}]
  data.baseline.tasks=[{target:'제출',status:'미확인'}]
  data.proposed.tasks=[]
  const [pair]=requirements(data,pairedTools(data),'tasks')
  assert.equal(pair.rows[0].status,'미확인')
  assert.equal(pair.rows[1],null)
})
