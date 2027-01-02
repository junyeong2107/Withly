// Dedicated synthetic loopback database. No calls to the public review instance.
const {randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
const {period,post,change,get,charge,call}=require('./comparison.cjs')
const token=()=>randomUUID()
const suffix=()=>token().slice(0,7)
const proofSource={kind:'user',rights:'가상 검수 전용',checkedOn:'2026-12-01',edition:'판본 1',region:'KR'}
const item=(name,charges)=>({name,type:'software',model:'기준',version:'1.0',charges})
const zero=()=>charge('0','무료 '+suffix())
function proof(target,ids,outcome,requirement){
  return {target,outcome,requirement,note:'가상 적용 근거',source:proofSource,ruleVersion:'1',
    coverage:Object.fromEntries(ids.map(id=>[id,{model:'기준',versions:'[1,2)'}])),
    ...(outcome==='conditional'?{nextCheck:'출력 설정 확인'}:{})}
}
async function fixture(relation='pass',task='pass',shared=false){
  const tag=suffix()
  const charges=shared?[charge('20000','공유 계약','monthly','2027-01-31')]:[zero()]
  const first=await post('assets',item('편집기 '+tag,charges))
  const second=await post('assets',item('내보내기 '+tag,shared?[...charges,charge('20000','별도 계약','monthly','2027-01-31')]:[zero()]))
  const ids=[first.id,second.id]
  const room=await post('environments',{name:'납품 '+tag,purpose:'검증'})
  const env='environments/'+room.id
  await post(env+'/assets',{assetId:first.id,role:'편집'},0)
  await post(env+'/assets',{assetId:second.id,role:'출력'},1)
  const assigned={name:room.name,purpose:room.purpose,
    tasks:[{name:'원고 제출',conditions:['파일 형식'],assetIds:ids}],
    relations:[{kind:'uses',fromAssetId:first.id,toAssetId:second.id}]}
  await change(env,assigned,2)
  const proofs=ids.map((id,i)=>proof('T:0:0:'+id,[id],i?'pass':task,'파일 형식'))
  if(relation){
    const rule=proof('R:0',ids,relation,'출력 규격')
    if(relation==='outside'){
      rule.outcome='pass'
      rule.coverage[first.id].versions='[2,3)'
    }
    if(relation==='conflict'){
      rule.outcome='pass'
      proofs.push({...rule,outcome:'fail',note:'가상 요구 충돌'})
    }
    if(relation==='sample'){
      rule.outcome='pass'
      rule.source={...rule.source,kind:'fixture'}
    }
    proofs.push(rule)
  }
  await change(env,{name:room.name,purpose:room.purpose,evidence:{
    environmentRevision:3,assetRevisions:Object.fromEntries(ids.map(id=>[id,0])),proofs}},3)
  async function create(row){
    const plan=await post(env+'/plans',{name:'검토 '+suffix(),baseRevision:4,changes:[row]})
    const path='plans/'+plan.id
    const analyze=(inputs=period,revision=0,expected=201,key=token())=>call('POST',path+'/analysis',inputs,revision,expected,key)
    const decide=(action,revision,fields={},expected=200,key=token())=>call('POST',path+'/decisions',{action,...fields},revision,expected,key)
    return {path,plan,analyze,decide}
  }
  return {env,assigned,first,second,create,ids}
}
function verdict(row){
  assert.equal(row.proposed.compatibility.length,1)
  assert.equal(row.proposed.tasks.length,1)
  return [row.proposed.compatibility[0].status,row.proposed.tasks[0].status,row.canApply]
}
const add=charges=>({kind:'add',role:'전달',candidate:item('전달기 '+suffix(),charges)})
const routes={}
const display=(key,r,plan)=>{
  routes[key]='/environments/'+plan.environmentId+'/plans/'+plan.id
  console.log(key,r.id,r.planRevision,...verdict(r),r.proposed.cost.status,r.proposed.cost.roundedKRW)
}
async function gate(){
  const confirmed=await fixture()
  for(const [id,charges,status] of [
    ['A01',[zero()],'complete'],
    ['A06a',[charge(null,'미정','usage')],'partial'],
    ['A06b',[{...charge('1','달러'),currency:'USD'}],'suspended'],
    ['C02',[charge('100','같은 청구'),charge('101','같은 청구')],'partial']
  ]){
    const v=await confirmed.create(add(charges))
    const r=await v.analyze()
    assert.deepEqual(verdict(r),['호환','충족',true])
    assert.equal(r.proposed.cost.status,status)
    assert.equal(r.proposed.compatibility[0].evidence[0].source.edition,'판본 1')
    assert.equal(r.proposed.tasks[0].evidence.filter(p=>p.target.startsWith('T:')).length,2)
    if(status!=='complete')assert.equal(r.deltaKRW,null)
    if(id==='C02')assert.equal(r.proposed.cost.rows.filter(x=>x.category==='conflict').length,2)
    display(id,r,v.plan)
  }
  for(const kind of ['replace','update']){
    const v=await confirmed.create({kind,targetId:confirmed.first.id,role:'편집',candidate:{
      name:kind==='update'?confirmed.first.name:'새 원고 '+suffix(),type:'software',model:'기준',version:'1.1'}})
    const r=await v.analyze()
    assert.deepEqual(verdict(r),['미확인','미확인',false])
    assert.equal(r.baseline.compatibility[0].status,'호환')
    assert.equal(r.proposed.compatibility[0].evidence.length,0)
    assert.equal(r.proposed.tasks[0].evidence.length,1)
    assert.deepEqual(Object.keys(r.proposed.tasks[0].evidence[0].coverage),[confirmed.second.id])
    display('A05-'+kind,r,v.plan)
  }
  for(const [id,edge,task,status,required] of [
    ['A02','fail','pass','비호환','미충족'],
    ['A03a','conditional','pass','조건부 호환','미확인'],
    ['A03b',null,'pass','미확인','미확인'],
    ['A04','pass','fail','호환','미충족'],
    ['A08','outside','pass','미확인','미확인']
  ]){
    const setup=await fixture(edge,task)
    const v=await setup.create(add([zero()]))
    const r=await v.analyze()
    assert.deepEqual(verdict(r),[status,required,false])
    if(id==='A08')assert.equal(r.snapshot.input.proofs.find(p=>p.target==='R:0').source.region,'KR')
    display(id,r,v.plan)
    if(id==='A02'){
      const kept=await v.decide('keep',1,{comparisonId:r.id,reason:'제출 기준 유지'})
      assert.equal(kept.state,'kept')
      assert.equal(kept.decisions.at(-1).comparisonId,r.id)
      console.log('A07',kept.state,kept.revision,kept.validity)
    }
  }
}
async function shared(){
  const f=await fixture('pass','pass',true)
  const withOther=await post('environments',{name:'교정 환경 '+suffix(),purpose:'맞춤법'})
  const outside='environments/'+withOther.id
  await post(outside+'/assets',{assetId:f.first.id,role:'공유 편집'},0)
  const neighbor=await post('assets',item('직접 도구 '+suffix(),[zero()]))
  await post(outside+'/assets',{assetId:neighbor.id,role:'검토'},1)
  const config={name:withOther.name,purpose:withOther.purpose,
    tasks:[{name:'원고 교정',conditions:['필수 형식'],assetIds:[f.first.id]},
      {name:'외부 전송',conditions:['제출 확인'],assetIds:[neighbor.id]}],
    relations:[{kind:'uses',fromAssetId:f.first.id,toAssetId:neighbor.id}]}
  await change(outside,config,2)
  const originals=async()=>Promise.all([f.env,outside,...[...f.ids,neighbor.id].map(id=>'assets/'+id)].map(get))
  const before=await originals()
  for(const kind of ['update','replace','remove']){
    const input={kind,targetId:f.first.id}
    if(kind!=='remove')Object.assign(input,{role:'편집',candidate:item(kind==='update'?f.first.name:'신규 편집 '+suffix(),[zero()])})
    if(kind==='update')input.candidate.version='1.1'
    const v=await f.create(input)
    const r=await v.analyze()
    const after=await get(v.path)
    assert.deepEqual(after.latestComparison,r)
    const text=r.proposed.directImpacts.join(' / ')
    assert(text.includes(withOther.name) && text.includes('원고 교정') && text.includes('공유 편집'))
    assert(text.includes('원고 제출') && text.includes('관계 1개'))
    assert(!text.includes('외부 전송') && text.includes(neighbor.name) && text.includes("→ 사용함 →"))
    assert(text.includes('간접 영향은 평가하지 않았습니다.'))
    assert(text.includes(kind==='update'?'자산 자체 변경 검토':'여기서만 연결 변경'))
    if(kind!=='update')assert(text.includes('기존 계약 유지'))
    for(const side of [r.baseline,r.proposed]){
      const total=side.cost
      assert.equal(total.roundedKRW,'240000')
      for(const due of ['2027-01-31','2027-02-28','2027-03-31','2027-04-30','2027-05-31','2027-06-30']){
        const rows=total.rows.filter(x=>x.due===due)
        assert.deepEqual(rows.filter(x=>x.paymentKey==='공유 계약').map(x=>x.category).sort(),['duplicate','included'])
        assert.deepEqual(rows.filter(x=>x.paymentKey==='별도 계약').map(x=>x.category),['included'])
      }
    }
    assert.deepEqual(await originals(),before)
    assert.deepEqual(after.decisions,[])
    assert.equal(after.validity,'valid')
    if(kind==='remove')assert.deepEqual(verdict(r),['비호환','미충족',false])
    if(kind==='replace')await v.analyze({...period,endedPayments:['공유 계약']},1,400)
    assert.deepEqual(await get(v.path),after)
    assert.deepEqual(await originals(),before)
    routes['I01-I05-'+kind]='/environments/'+v.plan.environmentId+'/'+v.path
    console.log('I01-I05',kind,r.id,r.baseline.cost.roundedKRW,r.proposed.cost.roundedKRW,
      r.proposed.directImpacts.filter(l=>l.includes(withOther.name)))
  }
}

async function inspect(path,row,rev,validity){
  const plan=await get(path)
  assert.equal(plan.revision,rev)
  assert.equal(plan.validity,validity)
  assert.deepEqual(plan.latestComparison,row)
  assert.equal(row.ruleVersion,'P05-P08/09.7.7')
  assert(Number.isFinite(Date.parse(row.analyzedAt)))
  assert.equal(row.snapshot.base.revision,plan.baseRevision)
  return plan
}
async function snapshots(){
  const f=await fixture()
  const draft=add([charge('123','이전')])
  const v=await f.create(draft)
  const k=token()
  const first=await v.analyze(period,0,201,k)
  const one=await inspect(v.path,first,1,'valid')
  const second=await v.analyze({...period,endExclusive:'2027-08-01'},1)
  assert.notEqual(second.id,first.id)
  assert.equal(second.planRevision,2)
  assert.deepEqual(second.snapshot,first.snapshot)
  const two=await inspect(v.path,second,2,'valid')
  assert.deepEqual(await v.analyze(period,0,201,k),first)
  await v.decide('keep',2,{comparisonId:first.id},409)
  assert.deepEqual(await get(v.path),two)
  const postponed=await v.decide('defer',2,{reason:'조건 확인',nextCheck:'판본 2'})
  assert.equal(postponed.validity,'valid')
  assert.equal(postponed.state,'deferred')
  assert.equal(postponed.decisions[0].revision,3)
  assert.equal(postponed.decisions[0].reason,'조건 확인')
  assert.equal(postponed.decisions[0].nextCheck,'판본 2')
  const revised=await change(v.path,{name:'판본 검토',baseRevision:4,changes:[draft]},3)
  assert.equal(revised.validity,'expired')
  assert.deepEqual(revised.decisions,postponed.decisions)
  const active=await v.decide('resume',4)
  assert.equal(active.validity,'expired')
  assert.deepEqual(active.latestComparison,second)
  await v.decide('keep',5,{comparisonId:second.id},409)
  const renewed=await v.analyze(period,5)
  const fresh=await inspect(v.path,renewed,6,'valid')
  assert.deepEqual(fresh.decisions,active.decisions)
  assert.deepEqual(renewed.snapshot,first.snapshot)
  assert.equal(new Set([first.id,second.id,renewed.id]).size,3)
  const saved=await get(f.env)
  const fields={comparisonId:renewed.id,reason:'유지 결정 시험'}
  const decisionKey=token()
  const closed=await v.decide('keep',6,fields,200,decisionKey)
  assert.equal(closed.validity,'historical')
  assert.equal(closed.decisions.at(-1).comparisonId,renewed.id)
  assert.equal(closed.decisions.at(-1).reason,fields.reason)
  assert(closed.decisions.every(row=>Number.isFinite(Date.parse(row.recordedAt))))
  assert.deepEqual(closed.decisions.map(e=>[e.action,e.revision]),[['defer',3],['resume',5],['keep',7]])
  assert.deepEqual(await v.decide('keep',6,fields,200,decisionKey),closed)
  assert.deepEqual(await get(f.env),saved)
  await change('assets/'+f.first.id,{version:'1.6'},0)
  assert.deepEqual(await inspect(v.path,renewed,7,'historical'),closed)
  assert.deepEqual(await v.analyze(period,0,201,k),first)
  assert.deepEqual(first,one.latestComparison)
  assert.deepEqual(await get(v.path),closed)
  console.log('S01-S02',v.path,[first.id,second.id,renewed.id],closed.decisions.map(e=>e.revision),closed.revision,closed.validity)
}
async function extra(){
  const f=await fixture()
  const blocker=await f.create({...add([zero()]),conditions:['출력 형식 확인']})
  const result=await blocker.analyze()
  assert.deepEqual(verdict(result),['호환','충족',false])
  assert(result.checks.some(l=>l.includes('출력 형식 확인')))
  console.log('A09',result.id,'candidate requirement',result.canApply)
  const cond=await fixture('pass','conditional')
  const x=await cond.create(add([zero()]))
  const other=await x.analyze()
  assert.deepEqual(verdict(other),['호환','미확인',false])
  console.log('A10',other.id,verdict(other))
  const outside=await post('environments',{name:'외부 초안 '+suffix(),purpose:'가상 검토'})
  await post('environments/'+outside.id+'/assets',{assetId:f.second.id,role:'기존'},0)
  const candidate=await post('assets',item('대체 도구 '+suffix(),[zero()]))
  const owned=await f.create({kind:'replace',targetId:f.first.id,existingId:candidate.id,role:'편집'})
  const next=await owned.analyze()
  assert.equal(next.proposed.compatibility[0].status,'미확인')
  assert.equal(next.canApply,false)
  assert.equal(next.snapshot.candidates[0].id,candidate.id)
  console.log('A11',next.id,'owned candidate, no inheritance')
}

async function edges(){
  for(const mode of ['conflict','sample']){
    const f=await fixture(mode)
    const v=await f.create(add([zero()]))
    const r=await v.analyze()
    assert.deepEqual(verdict(r),['미확인','미확인',false])
    const link=r.proposed.compatibility[0]
    if(mode==='conflict'){
      assert.match(link.nextCheck,/충돌/)
      assert.deepEqual(link.evidence.map(p=>p.outcome).sort(),['fail','pass'])
    }else assert.equal(link.evidence[0].source.kind,'fixture')
    console.log('A12',mode,r.id,verdict(r))
  }
  const f=await fixture()
  const v=await f.create(add([
    charge('100','확인'),charge('0','무료'),
    charge('25','수량 누락','usage'),
    {...charge('7','가상 가격'),source:{...proofSource,kind:'fixture'}},
    charge('50','동일 계약','once','2027-01-15'),charge('50','동일 계약','once','2027-02-15')
  ]))
  const r=await v.analyze()
  assert.equal(r.canApply,true)
  const c=r.proposed.cost
  assert.equal(c.status,'partial')
  assert.equal(c.roundedKRW,'200')
  assert.equal(r.deltaKRW,null)
  assert.equal(r.partialDeltaKRW,'-200')
  assert.equal(c.rows.find(x=>x.paymentKey==='수량 누락').category,'unknown')
  assert.equal(c.rows.find(x=>x.paymentKey==='가상 가격').category,'fixture')
  assert.equal(c.rows.filter(x=>x.paymentKey==='동일 계약' && x.category==='included').length,2)
  console.log('C03',r.id,c.status,c.roundedKRW,r.deltaKRW,r.partialDeltaKRW)
  const before=await get(v.path)
  const updated=await change('assets/'+f.first.id,{version:'1.3'},0)
  const outdated=await get(v.path)
  assert.equal(outdated.state,'stale')
  assert.equal(outdated.validity,'expired')
  assert.deepEqual(outdated.latestComparison,r)
  assert.equal(outdated.revision,before.revision)
  const failed=await v.analyze(period,1,409)
  assert.equal(failed.code,'STALE_BASE')
  assert.deepEqual(await get(v.path),outdated)
  await v.decide('keep',1,{comparisonId:r.id},409)
  assert.equal((await get('assets/'+f.first.id)).revision,updated.revision)
  const cancelled=await v.decide('cancel',1,{reason:'기준 검토 종료'})
  assert.equal(cancelled.validity,'historical')
  assert.equal(cancelled.latestComparison.id,r.id)
  assert.equal(cancelled.decisions.length,1)
  assert.equal(cancelled.decisions[0].action,'cancel')
  assert.equal(cancelled.decisions[0].revision,2)
  await v.analyze(period,2,409)
  assert.deepEqual(await get(v.path),cancelled)
  console.log('S07',v.path,failed.code,outdated.validity,cancelled.state,cancelled.revision)
}

;(async()=>{
  const selection=process.argv[3]||'all'
  const output=process.argv[4]
  if(output){
    assert(['all','shared'].includes(selection))
    assert(/^\.tmp\/[a-zA-Z0-9_-]+\.json$/.test(output))
    assert(!require('node:fs').existsSync(output),'choose a new synthetic manifest')
  }
  assert(['all','edges','snapshots','extra','gate','shared'].includes(selection))
  if(selection==='edges'||selection==='all')await edges()
  if(selection==='snapshots'||selection==='all')await snapshots()
  if(selection==='extra'||selection==='all')await extra()
  if(selection==='gate'||selection==='all')await gate()
  if(selection==='shared'||selection==='all')await shared()
  if(output)require('node:fs').writeFileSync(output,JSON.stringify(routes,null,2),{flag:'wx'})
})().catch(e=>{console.error(e);process.exitCode=1})
