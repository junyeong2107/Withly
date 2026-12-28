// 예시 작업 공간의 현재 상태와 계획의 변경분을 분리한다.
const sample = [
  {name:'문서 앱',kind:'소프트웨어',fee:20000,cycle:'월',condition:'충족',proof:'예시 지원표 v1 · 문서 편집 및 출력'},
  {name:'무료 편집기',kind:'소프트웨어',fee:30000,cycle:'일회',condition:'미확인',proof:'예시 전환비 3만원 · 필수 파일 형식 누락'},
  {name:'OS v2',kind:'소프트웨어',fee:0,cycle:'일회',condition:'미확인',proof:'예시 요구표 v2 · 프린터 드라이버 버전 누락'},
  {name:'사진 보관함',kind:'디지털 서비스',fee:10000,cycle:'월',condition:'충족',proof:'예시 지원표 v2 · 원본 보관'},
  {name:'휴대용 프린터',kind:'제품',fee:75000,cycle:'일회',condition:'조건부 호환',proof:'예시 지원표 v2 · 드라이버 설치 필요'},
  {name:'AI 자막 도구',kind:'AI',fee:null,cycle:'월',condition:'미확인',proof:'예시 요금제 · 단가와 자막 형식 미확인'}
]
function workspace(){
  return {assets:[],spaces:[],plans:[],events:[],current:null,serial:0,revision:0}
}
function localSpace(s){return s.owner==='local'}
const uses=(state,id)=>state.spaces.filter(localSpace).filter(s=>s.links.some(l=>l.id===id))
const latest=state=>state.plans.find(p=>p.owner==='local'&&p.space===state.current&&['작성 중','비교 가능','보류'].includes(p.status))

function member(state,id){
  const row=state.assets.find(a=>a.id===id && a.owner==='local')
  if(!row)throw Error('접근할 수 없는 자산입니다.')
  return row
}
function attach(state,space,id,role){
  if(member(state,id).archived)throw Error('보관 해제 후 연결하세요.')
  if(space.owner!=='local'||!state.spaces.includes(space)||space.links.some(link=>link.id===id))throw Error('이미 연결했거나 접근할 수 없는 환경입니다.')
  space.links.push({id,role})
  state.revision++
}
function own(state,asset){
  if(asset.owner && asset.owner!=='local')throw Error('다른 소유자의 자산입니다.')
  const row={...asset,owner:'local',id:++state.serial}
  state.assets.push(row)
  return row
}
function configuration(state,space){
  if(space.owner!=='local'||!state.spaces.includes(space))throw Error('접근할 수 없는 환경입니다.')
  return space.links.map(link=>({...member(state,link.id),role:link.role}))
}
function project(base,changes){
  let result=structuredClone(base)
  for(const change of changes){
    const original=result.find(a=>a.id===change.target)
    if(change.kind!=='추가'&&!original)throw Error('대상이 변경되었습니다. 계획을 다시 작성하세요.')
    if(change.kind==='제거')result=result.filter(a=>a!==original)
    else {
      const candidate={...change.candidate,role:change.role}
      if(change.kind==='업데이트') {
        if(candidate.kind!==original.kind)throw Error('자산 유형을 바꿀 때는 교체를 선택하세요.')
        candidate.id=original.id
        candidate.support='새 버전 지원 기간 확인 필요'
      }
      if(original)result[result.indexOf(original)]=candidate
      else result.push(candidate)
    }
  }
  return result
}
function billingDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('결제일을 확인하세요.')
  const date=new Date(value+'T00:00:00Z')
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error('결제일을 확인하세요.')
  return date
}
function cost(rows,start,months){
  if(!/^(20\d\d|2100)-(0[1-9]|1[012])$/.test(start))throw Error('기간을 확인하세요.')
  const [year,month]=start.split('-').map(Number)
  if(!Number.isInteger(months)||months<1||months>120)throw Error('기간을 확인하세요.')
  const end=Date.UTC(year,month-1+months,1)
  const missing=[],seen=new Set(),charges=[]
  let amount=0
  for(const asset of rows){
    if(seen.has(asset.id))continue
    seen.add(asset.id)
    if(!asset.date){
      missing.push(asset.name)
      continue
    }
    const first=billingDate(asset.date)
    const until=asset.until?billingDate(asset.until).getTime():end
    if(until<=first.getTime()&&asset.until)throw Error('종료일을 확인하세요.')
    const y=first.getUTCFullYear(),m=first.getUTCMonth()+1,d=first.getUTCDate()
    const step={'월':1,'연':12,'일회':0}[asset.cycle]
    if(!Number.isInteger(step))throw Error('결제 주기를 확인하세요.')
    for(let delta=0; ;delta+=step){
      const last=new Date(Date.UTC(y,m+delta,0)).getUTCDate()
      const due=Date.UTC(y,m+delta-1,Math.min(d,last))
      if(due>=end || due>=until)break
      if(asset.fee==null && due>=Date.UTC(year,month-1,1)){missing.push(asset.name);break}
      if(due>=Date.UTC(year,month-1,1)){
        amount+=asset.fee
        charges.push({id:asset.id,name:asset.name,date:new Date(due).toISOString().slice(0,10),amount:asset.fee})
      }
      if(!step)break
    }
  }
  return {amount,missing,charges}
}
function review(rows,task){
  const missing=rows.filter(a=>a.condition!=='충족')
  if(!rows.length||rows.some(a=>a.condition==='미충족'))return '미충족'
  if(!rows.some(a=>a.task===task))return '미충족'
  if(missing.some(a=>a.condition==='미확인'))return '미확인'
  if(missing.length)return '조건부 호환'
  return '충족'
}
function applyPlan(state,plan,reason,fail,date){
  const saved=state.plans.find(p=>p.id===plan.id&&p.owner==='local')
  if(saved?.status==='적용'){
    const event=state.events.find(e=>e.owner==='local'&&e.planId===saved.id)
    if(event?.reason===reason&&event.date===date)return
    throw Error('기존 적용과 다른 요청입니다.')
  }
  if(!saved||saved!==plan)throw Error('다른 작업 공간의 계획입니다.')
  if(plan.base!==state.revision||plan.status!=='비교 가능')throw Error('기준 버전 충돌 · 재검증하세요.')
  const space=state.spaces.find(s=>localSpace(s)&&s.id===plan.space)
  const next=project(configuration(state,space),plan.changes)
  if(next.some(a=>a.id<0&&!a.name.trim()))throw Error('후보 이름을 확인하세요.')
  if(!reason.trim()||review(next,space.task)!=='충족')throw Error('필수 작업과 적용 이유를 확인하세요.')
  const copy=structuredClone(state)
  const touched=plan.changes.filter(c=>c.kind==='업데이트').map(c=>c.target)
  const affected=copy.spaces.filter(localSpace).filter(s=>s.id===space.id||s.links.some(l=>touched.includes(l.id)))
  const before=affected.map(s=>({name:s.name,rows:configuration(copy,s)}))
  const updated=copy.spaces.find(s=>s.id===space.id)
  updated.links=next.map(a=>{
    if(touched.includes(a.id)){
      const original=member(copy,a.id)
      const {role,...fields}=a
      Object.assign(original,fields,{owner:'local',support:'새 버전 지원 기간 확인 필요'})
    }
    const id=a.id<0?own(copy,a).id:a.id
    return {id,role:a.role}
  })
  for(const linked of affected){
    if(review(configuration(copy,linked),linked.task)!=='충족'){
      throw Error('공유 변경의 필수 작업을 재확인하세요: '+linked.name)
    }
  }
  copy.revision++
  copy.plans.find(p=>p.id===plan.id).status='적용'
  copy.events.push({owner:'local',id:++copy.serial,kind:'실제 변경',planId:plan.id,space:space.id,date,reason,before,
    after:affected.map(s=>({name:s.name,rows:configuration(copy,s)})),comparison:structuredClone(plan.report),revision:copy.revision,results:[]})
  if(fail)throw Error('예시 처리 실패 · 원래 상태를 유지했습니다. 다시 시도하세요.')
  Object.assign(state,copy)
}

if(typeof module!=='undefined') module.exports={workspace,member,own,attach,cost,applyPlan,review}
