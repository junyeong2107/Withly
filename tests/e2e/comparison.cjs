// Synthetic, write-enabled, isolated loopback QA database only.
const assert=require('node:assert/strict')
const {randomUUID:key}=require('node:crypto')
const port=Number(process.argv[2])
assert(process.env.WITHLY_SYNTHETIC==='yes' && Number.isInteger(port) && port>=1024 && port<=65535)
const api='http://127.0.0.1:'+port+'/api/v1/'
const period={start:'2027-01-01',endExclusive:'2027-07-01'}
const source={kind:'user',rights:'가상 시험 전용',checkedOn:'2026-12-01'}
const charge=(amount,paymentKey,kind='once',due='2027-01-01')=>({amount,paymentKey,kind,due,source,currency:'KRW'})
const tool=(name,type,charges)=>({name,type,charges,model:'기준',version:'1.0'})
async function call(method,route,input,revision,expected,token=key()){
  const headers={'content-type':'application/json'}
  if(revision!=null)headers['if-match']='"'+revision+'"'
  if(method==='POST')headers['idempotency-key']=token
  const res=await fetch(api+route,{method,headers,body:input?JSON.stringify(input):undefined})
  const raw=await res.text()
  const body=raw?JSON.parse(raw):null
  assert.equal(res.status,expected,method+' '+route+' '+body?.code)
  if(expected===204){
    assert.equal(body,null)
    assert.equal(res.headers.get('etag'),null)
  }else if(method==='GET' && (route.startsWith('catalog/items?') || route.endsWith('/plans'))) {
    assert(Array.isArray(body))
  }else if(res.ok)assert.equal(res.headers.get('etag'),'"'+(body.planRevision??body.revision)+'"')
  return body
}
const get=route=>call('GET',route,null,null,200)
const post=(route,data,match)=>call('POST',route,data,match,201)
const change=(route,data,match)=>call('PATCH',route,data,match,200)

async function example(type,mode='replace',candidateCost=[charge('30000','이전비')],extraPayments=[]){
  const tag=key().slice(0,5)
  const original=await post('assets',tool('문서 작업 · '+tag,type,[charge('20000','작업용 월 계약','monthly'),...extraPayments]))
  const room=await post('environments',{name:'원고 마감 · '+tag,purpose:'편집과 제출'})
  const roomPath='environments/'+room.id
  await post(roomPath+'/assets',{assetId:original.id,role:'편집'},0)
  const assigned={name:room.name,purpose:room.purpose,tasks:[{name:'원고 전달',conditions:['필수 파일 형식'],assetIds:[original.id]}],relations:[]}
  await change(roomPath,assigned,1)
  const input={kind:mode,role:'편집',candidate:tool('후보 '+tag,type,candidateCost),source}
  if(mode!=='add') input.targetId=original.id
  if(mode==='remove')return create({kind:mode,targetId:original.id})
  if(mode==='update')input.candidate.name=original.name
  return create(input)
  async function create(row){
    const draft={name:'편집 도구 검토 · '+tag,baseRevision:2,changes:[row]}
    const plan=await post(roomPath+'/plans',draft)
    const path='plans/'+plan.id
    const analyze=(value=period,revision=0,status=201,token)=>call('POST',path+'/analysis',value,revision,status,token)
    const decide=(action,revision,fields={},status=200,token)=>call('POST',path+'/decisions',{action,...fields},revision,status,token)
    return {plan,original,roomPath,assigned,draft,path,analyze,decide}
  }
}

async function lifecycle(){
  const {plan,original,roomPath,assigned,draft,path,analyze,decide}=await example('software')
  const basis=await get(roomPath), asset=await get('assets/'+original.id)
  await decide('keep',0,{},409)
  for(const invalid of [{...period,start:period.endExclusive},{...period,canApply:true},{...period,id:key()},
    {...period,baseline:{}},{...period,endedPayments:['없는 계약']}]) await analyze(invalid,0,400)
  const firstKey=key()
  const first=await analyze(period,0,201,firstKey)
  assert.equal(first.baseline.cost.roundedKRW,'120000')
  assert.equal(first.proposed.cost.roundedKRW,'150000')
  assert.equal(first.proposed.tasks[0].status,'미확인')
  assert.equal(first.canApply,false)
  assert.equal((await get(path)).validity,'valid')
  const newPeriod={...period,endedPayments:['작업용 월 계약']}
  await analyze(newPeriod,0,409,firstKey)
  const result=await analyze(newPeriod,1)
  assert.equal(result.deltaKRW,'90000')
  assert.equal(result.proposed.cost.roundedKRW,'30000')
  assert.equal(result.canApply,false)
  await decide('keep',2,{comparisonId:first.id},409)
  await decide('keep',1,{comparisonId:result.id},409)
  const token=key(),decision={comparisonId:result.id,reason:'형식 검증 대기'}
  const kept=await decide('keep',2,decision,200,token)
  assert.equal(kept.state,'kept')
  assert.equal(kept.validity,'historical')
  assert.equal(kept.decisions[0].comparisonId,result.id)
  assert.deepEqual(await decide('keep',2,decision,200,token),kept)
  assert.deepEqual(await analyze(period,0,201,firstKey),first)
  await decide('cancel',3,{},409)
  await analyze(period,3,409)
  await call('PATCH',path,draft,3,409)
  assert.deepEqual(await get(roomPath),basis)
  assert.deepEqual(await get('assets/'+original.id),asset)
  const another=await post(roomPath+'/plans',draft)
  assert.equal(another.validity,'none')
  assert.deepEqual(await get(path),kept)
  console.log('PASS T05 and kept',path)
}
async function states(){
  const {analyze,decide,path,roomPath,draft,original}=await example('ai')
  const first=await analyze()
  await decide('defer',1,{},400)
  const waiting=await decide('defer',1,{reason:'근거 없음',nextCheck:'다시 확인'})
  assert.equal(waiting.validity,'valid')
  await analyze(period,2,409)
  await decide('keep',2,{comparisonId:first.id},409)
  const edit=await change(path,{...draft,name:'후보 보완'},2)
  assert.equal(edit.state,'deferred')
  assert.equal(edit.validity,'expired')
  const opened=await decide('resume',3)
  assert.equal(opened.state,'comparable')
  assert.equal(opened.validity,'expired')
  await decide('keep',4,{comparisonId:first.id},409)
  const second=await analyze(period,4)
  assert.equal(second.deltaKRW,'-30000')
  const different=await post('environments',{name:'다른 구성 '+key(),purpose:'공유 검증'})
  await post('environments/'+different.id+'/assets',{assetId:original.id,role:'공유'},0)
  assert.equal((await get(path)).validity,'expired')
  await decide('keep',5,{comparisonId:second.id},409)
  const revised=await change('assets/'+original.id,{version:'2'},0)
  const stale=await get(path)
  assert.equal(stale.state,'stale')
  assert.deepEqual(stale.latestComparison,second)
  await analyze(period,5,409)
  const refreshed=await change(path,{...draft,refreshBase:true,assetRevisions:{[original.id]:revised.revision}},5)
  assert.equal(refreshed.validity,'expired')
  const renewed=await analyze(period,6)
  assert(renewed.proposed.directImpacts.some(line=>line.includes(different.name)))
  await analyze({...period,endedPayments:['작업용 월 계약']},7,400)
  const edited=await change(path,{...draft,name:'조건 다시 검토'},7)
  assert.equal(edited.state,'draft')
  assert.equal(edited.validity,'expired')
  await call('DELETE',path,null,8,409)
  await analyze(period,8)
  const closed=await decide('cancel',9)
  assert.equal(closed.validity,'historical')
  await decide('resume',10,{},409)
  assert.equal((await get(roomPath)).revision,2)
  console.log('PASS T04 T08 T09',path)
}

async function boundaries(){
  let r=await example('physical','update',[charge('100','설치')])
  const next=await r.analyze()
  assert.equal(next.proposed.cost.roundedKRW,'120100')
  assert.equal(next.proposed.tasks[0].status,'미확인')
  r=await example('physical','remove')
  const removed=await r.analyze()
  assert.equal(removed.proposed.tasks[0].status,'미충족')
  assert.equal(removed.canApply,false)
  const charges=[
    charge('1','이력','once','2026-12-31'),charge('2','경계','once','2027-07-01'),
    charge('3','연간','yearly','2024-02-29'),charge('2','매월','monthly','2027-01-31'),
    {...charge('0.125','연산','usage'),quantity:'4',unit:'시간'},charge('10','회수','recovery'),
    charge('2','매월','monthly','2027-01-31'),charge('2','다른 계약','monthly','2027-01-31')]
  r=await example('service','add',charges)
  const paid=await r.analyze()
  assert.equal(paid.proposed.cost.exactKRW,'120027.500')
  assert.equal(paid.proposed.cost.roundedKRW,'120028')
  assert.equal(paid.proposed.cost.rows.filter(row=>row.category==='duplicate').length,6)
  const recovered=await r.analyze({...period,deductRecovery:true},1)
  assert.equal(recovered.proposed.cost.roundedKRW,'120018')
  assert.equal(recovered.deltaKRW,'-18')
  const partial=await example('ai','replace',[charge(null,'단가','usage')])
  const gap=await partial.analyze()
  assert.equal(gap.proposed.cost.status,'partial')
  assert.equal(gap.deltaKRW,null)
  const mixed=await example('service','replace',[{...charge('1','해외'),currency:'USD'}])
  const held=await mixed.analyze()
  assert.equal(held.proposed.cost.status,'suspended')
  assert.equal(held.partialDeltaKRW,null)
  console.log('PASS role, payment boundaries, usage, recovery, missing and currency')
}
async function driver(){
  const os=await post('assets',tool('가상 운영체제 '+key(),'software',[charge('0','기본')]))
  const printer=await post('assets',tool('가상 프린터 '+key(),'physical',[charge('0','연결')]))
  const room=await post('environments',{purpose:'인쇄와 내보내기',name:key()})
  const env='environments/'+room.id
  await post(env+'/assets',{assetId:os.id,role:'운영체제'},0)
  await post(env+'/assets',{assetId:printer.id,role:'인쇄'},1)
  const setup={name:room.name,purpose:room.purpose,
    tasks:[{name:'인쇄 작업',conditions:['드라이버'],assetIds:[os.id,printer.id]}],
    relations:[{kind:'uses',fromAssetId:os.id,toAssetId:printer.id}]}
  await change(env,setup,2)
  const proof=(target,ids,outcome,requirement)=>({target,outcome,requirement,note:'적용 범위 확인',
      source:{...source,edition:'판본 1',region:'KR'},ruleVersion:'1',
      coverage:Object.fromEntries(ids.map(id=>[id,{model:'기준',versions:'[1,2)'}]))})
  const revisions={[os.id]:0,[printer.id]:0}
  const proofs=[proof('R:0',[os.id,printer.id],'pass','공식 호환'),
    proof('R:0',[os.id,printer.id],'ended','공식 호환'),proof('R:0',[os.id,printer.id],'success','공식 호환'),
    ...Object.keys(revisions).map(id=>proof('T:0:0:'+id,[id],'pass','드라이버'))]
  await change(env,{name:room.name,purpose:room.purpose,evidence:{environmentRevision:3,assetRevisions:revisions,proofs}},3)
  const item=await post(env+'/plans',{name:'운영체제 시험 '+key(),baseRevision:4,changes:[
    {kind:'update',targetId:os.id,candidate:{name:os.name,type:os.type,version:'1.2'}}]})
  const path='plans/'+item.id
  const result=await post(path+'/analysis',period,0)
  assert.equal(result.baseline.compatibility[0].status,'호환')
  assert.equal(result.baseline.tasks[0].status,'충족')
  assert.match(result.baseline.compatibility[0].reason,/지원 종료/)
  assert.match(result.baseline.compatibility[0].reason,/실행 관찰/)
  assert.equal(result.proposed.compatibility[0].status,'미확인')
  assert.equal(result.proposed.tasks[0].status,'미확인')
  assert.equal(result.proposed.compatibility[0].evidence.length,0)
  assert.equal(result.baseline.compatibility[0].evidence.length,3)
  assert.equal((await get(path)).validity,'valid')
  assert.equal(result.canApply,false)
  console.log('PASS T01',path)
}
async function origins(){
  const tag=key().slice(0,6)
  const device=await post('assets',tool('철자 검사 '+tag,'software',[charge('0','구입 완료')]))
  const owned=await post('assets',tool('보유 편집기 '+tag,'software',[charge('10000','공통 요금')]))
  const room=await post('environments',{name:'내보내기 '+tag,purpose:'형식 확인'})
  const env='environments/'+room.id
  await post(env+'/assets',{assetId:device.id,role:'작성'},0)
  const items=await get('catalog/items?limit=1')
  const item=items[0]
  const list=env+'/plans'
  const draft={baseRevision:1,changes:[
    {kind:'add',role:'읽기',candidate:{itemId:item.id,type:item.type,name:item.name}},
    {kind:'add',role:'교정',existingId:owned.id,proposedCharges:[charge('10000','공통 요금'),charge('5','분리된 계약')]}]}
  const created=await post(list,draft)
  const path='plans/'+created.id
  const comparison=await post(path+'/analysis',period,0)
  assert.equal(comparison.snapshot.lines[0].catalog.kind,'fixture')
  assert.equal(comparison.snapshot.candidates[0].id,owned.id)
  assert.equal(comparison.proposed.cost.roundedKRW,'10005')
  assert.equal(comparison.proposed.cost.status,'partial')
  assert.equal(comparison.proposed.cost.rows.filter(r=>r.category==='duplicate').length,1)
  assert.equal(comparison.deltaKRW,null)
  assert.equal((await get(path)).validity,'valid')
  await change('assets/'+owned.id,{version:'2.0'},0)
  assert.equal((await get(path)).validity,'expired')
  await call('POST',path+'/decisions',{action:'keep',comparisonId:comparison.id},1,409)
  const clean=await post(list,{baseRevision:1,changes:[]})
  const empty='plans/'+clean.id
  await call('POST',empty+'/analysis',period,0,409)
  assert.equal((await get(empty)).revision,0)
  await call('DELETE',empty,null,0,204)
  const direct=await post(list,{...draft,changes:[{kind:'add',candidate:tool('추가 도구 '+tag,'ai',[charge('0','무료 계정')]),role:'지원'}]})
  const detail='plans/'+direct.id
  const free=await post(detail+'/analysis',period,0)
  assert.equal(free.baseline.cost.roundedKRW,'0')
  assert.equal(free.proposed.cost.roundedKRW,'0')
  assert.equal(free.deltaKRW,'0')
  const edited=await change(detail,{...draft,changes:direct.changes},1)
  assert.equal(edited.state,'draft')
  await call('DELETE',detail,null,2,409)
  assert.equal((await get(env)).assets.length,1)
  assert.equal((await get('assets/'+device.id)).revision,0)
  console.log('PASS retained vs additional charges, catalog, candidate expiry and referenced draft')
}

async function equalRules(){
  for(const type of ['software','ai']){
    const fixture=await example(type)
    const result=await fixture.analyze({...period,endedPayments:['작업용 월 계약']})
    assert.equal(result.deltaKRW,'90000')
    assert.equal(result.proposed.tasks[0].status,'미확인')
    assert.equal(result.canApply,false)
    const changed=await change(fixture.roomPath,{...fixture.assigned,purpose:'다른 검수 목적'},2)
    const stale=await get(fixture.path)
    assert.equal(stale.state,'stale')
    assert.equal(stale.validity,'expired')
    await fixture.decide('keep',1,{comparisonId:result.id},409)
    assert.equal((await get(fixture.path)).revision,1)
    await fixture.decide('cancel',1)
    assert.deepEqual(await get(fixture.roomPath),changed)
  }
  console.log('PASS software and AI parity and environment drift')
}

async function separateOutcomes(){
  const os=await post('assets',tool('다중 조건 운영체제 '+key(),'software',[charge('0','기본')]))
  const printer=await post('assets',tool('다중 조건 프린터 '+key(),'physical',[charge('0','연결')]))
  const room=await post('environments',{purpose:'인쇄와 내보내기',name:key()})
  const env='environments/'+room.id
  await post(env+'/assets',{assetId:os.id,role:'운영체제'},0)
  await post(env+'/assets',{assetId:printer.id,role:'인쇄'},1)
  const setup={name:room.name,purpose:room.purpose,
    tasks:[{name:'인쇄 작업',conditions:['드라이버'],assetIds:[os.id,printer.id]}],
    relations:[{kind:'uses',fromAssetId:os.id,toAssetId:printer.id}]}
  setup.relations.push({kind:'connected',fromAssetId:printer.id,toAssetId:os.id})
  await change(env,setup,2)
  const proof=(target,ids,outcome,requirement)=>({target,outcome,requirement,note:'적용 범위 확인',
      source:{...source,edition:'판본 1',region:'KR'},ruleVersion:'1',
      coverage:Object.fromEntries(ids.map(id=>[id,{model:'기준',versions:'[1,2)'}]))})
  const revisions={[os.id]:0,[printer.id]:0}
  const proofs=[proof('R:0',[os.id,printer.id],'fail','드라이버 요구사항'),
    proof('R:0',[os.id,printer.id],'unknown','인터페이스 정보'),
    {...proof('R:1',[printer.id,os.id],'conditional','어댑터 연결'),nextCheck:'포트 규격 확인'},
    proof('T:0:0:'+os.id,[os.id],'fail','드라이버')]
  await change(env,{name:room.name,purpose:room.purpose,evidence:{environmentRevision:3,assetRevisions:revisions,proofs}},3)
  const connect=await post(env+'/plans',{name:'프린터 연결 검토 '+key(),baseRevision:4,changes:[
    {kind:'add',role:'내보내기',candidate:tool('추가 도구 '+key(),'service',[charge('0','기본 계약')])}]})
  const result=await post('plans/'+connect.id+'/analysis',period,0)
  for(const side of [result.baseline,result.proposed]){
    assert.equal(side.compatibility[0].status,'비호환')
    assert.match(side.compatibility[0].nextCheck,/인터페이스 정보/)
    assert.equal(side.compatibility[1].status,'조건부 호환')
    assert.equal(side.tasks[0].status,'미충족')
    assert.match(side.tasks[0].nextCheck,/드라이버/)
  }
  assert.equal(result.canApply,false)
  console.log('PASS confirmed failure with other unknowns and conditional support',connect.id)
}

async function run(){
  await separateOutcomes()
  await origins()
  await equalRules()
  await driver()
  await lifecycle()
  await states()
  await boundaries()
}
if(require.main===module) run().catch(e=>{console.error(e);process.exitCode=1})
module.exports={example,period,get,charge,change,post,call}
