// Dedicated comparison QA. Writes only to a synthetic loopback API.
const assert=require('node:assert/strict')
const {example,post,change,charge,period,get}=require('./comparison.cjs')

module.exports=async function fixtures(){
  const v=await example('software')
  const same=v.original.name
  const other=await post('assets',{type:'software',name:same,model:'공유형',version:'1.0',
    charges:[charge('13000','공유 연간 계약','yearly')]})
  const share=await post('environments',{name:'가상 교정실 '+v.roomPath.slice(-4),purpose:'교정'})
  const link='environments/'+share.id
  await post(link+'/assets',{assetId:other.id,role:'교열'},0)
  await change(link,{name:share.name,purpose:share.purpose,tasks:[
    {name:'동시 검토',conditions:['필수 형식'],assetIds:[other.id]}],relations:[]},1)
  const before=await get(link)
  const draft={...v.draft,changes:[
    {kind:'add',role:'교열',existingId:other.id},
    {kind:'replace',targetId:v.original.id,role:'편집',candidate:{type:'software',name:same,
      model:'교체형',charges:[charge('1500','교체 시점')]}}]}
  const plan=await post(v.roomPath+'/plans',draft)
  const path='plans/'+plan.id
  const result=await post(path+'/analysis',period,0)
  assert.equal(result.proposed.tools.find(t=>t.role==='교열').id,other.id)
  assert.equal(result.proposed.tools.find(t=>t.role==='편집').id,'draft-1')
  assert.deepEqual(await get(link),before)
  assert((await get(path)).latestComparison.id===result.id)
  return '/environments/'+v.plan.environmentId+'/'+path
}
