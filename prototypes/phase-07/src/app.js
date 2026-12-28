let state=workspace()
let active
function show(name,message=''){
  active=state.spaces.find(s=>localSpace(s)&&s.id===state.current)
  const page=$('#page')
  if(name==='홈')page.innerHTML=home()
  else {
    const links=nav.map(n=>button(n)).join('')
    page.innerHTML='<nav aria-label="기능">'+links+'</nav><article><h1 tabindex="-1">'+name+'</h1><div role="status"></div>'+screens[name](state,active)+'</article>'
    $('nav button[data-do="'+name+'"]').setAttribute('aria-current','page')
    $('[role=status]').textContent=message
  }
  $('h1').tabIndex=-1
  $('h1').focus({preventScroll:true})
  window.scrollTo(0,0)
}

const dialog=$('dialog')
const now=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
const input=(title,key,value='',type='text',extra='')=>
  '<label>'+title+'<input name="'+key+'" value="'+escapeHTML(value)+'" type="'+type+'" '+extra+'></label>'
function select(title,key,choices){
  const options=choices.map(item=>{
    const [val,text]=Array.isArray(item)?item:[item,item]
    return '<option value="'+escapeHTML(val)+'">'+escapeHTML(text)+'</option>'
  })
  return '<label>'+title+'<select name="'+key+'">'+options.join('')+'</select></label>'
}
function required(value,field){
  if(!value?.trim())throw Error(field+'을 입력하세요.')
  return value.trim()
}
function form(title,fields,submit,callback){
  $('#copyNote')?.remove()
  $('#caption').textContent=title
  $('#fields').innerHTML=fields
  $('#submit').textContent=submit
  $('#error').textContent=''
  $('#editor').onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.target))
    try{
      const next=callback(data)
      dialog.close()
      if(typeof next==='function')next()
    }catch(err){
      $('#error').textContent=err.message
      $('#error').scrollIntoView({block:'nearest'})
    }
  }
  dialog.showModal()
  dialog.scrollTop=0
  const first=dialog.querySelector('input,select')||$('#submit')
  first.focus()
}
function createSpace(){
  form('활동 목적과 환경',input('목적','purpose')+input('환경 이름','name')+input('필수 작업','task')+
    input('예시 구성으로 시작 · 문서 앱과 노트북','seed','','checkbox'),'환경 만들기',d=>{
    const purpose=required(d.purpose,'목적')
    const name=required(d.name,'환경 이름')
    const task=d.task.trim()||purpose
    if(state.spaces.some(s=>localSpace(s)&&s.name===name))throw Error('같은 이름의 환경이 있습니다.')
    const space={owner:'local',id:++state.serial,purpose,name,task,links:[]}
    state.spaces.push(space)
    state.current=space.id
    if(d.seed!==undefined){
      for(const a of [sample[0],{...sample[0],kind:'제품',name:'노트북 A',fee:0,cycle:'일회',proof:'가상 보유 장비'}]){
        const row=own(state,{...a,date:'2027-01-01',task,origin:'가상 구성',checked:now()})
        attach(state,space,row.id,a.name)
      }
    }
    show('내 환경','환경을 만들었습니다.')
  })
}
function assetFields(a={}){
  const types=['제품','소프트웨어','디지털 서비스','AI']
  const cycles=['월','연','일회']
  const verdicts=['미확인','충족','조건부 호환','미충족']
  const ordered=(list,v)=>v?[v,...list.filter(x=>x!==v)]:list
  return input('이름','name',a.name)+select('유형','kind',ordered(types,a.kind))+
    input('환경에서의 역할','role',a.role||a.name||active?.task||'')+
    input('지원하는 필수 작업','task',a.task||active?.task||'')+
    input('모델 또는 이용권 판본 · 선택','edition',a.edition)+
    select('결제 주기','cycle',ordered(cycles,a.cycle))+
    input('금액(원) · 모르면 공란','fee',a.fee??'','number','min="0"')+
    input('다음 결제일 또는 일회 지출일','date',a.date??'2027-01-01','date')+
    input('이용 종료일 · 해당일 제외, 무기한은 공란','until',a.until||'','date')+
    select('필수 조건 판정','condition',ordered(verdicts,a.condition))+
    input('확인한 근거와 조건','proof',a.proof)+

    input('조건 확인일 · 선택','checked',a.checked||'','date','max="'+now()+'"')+
    input('자료 출처','origin',a.origin||'직접 입력 · 가상 자료')
}
function readAsset(d){
  const name=required(d.name,'자산 이름')
  const fee=d.fee===''?null:Number(d.fee)
  if(fee!==null&&(!Number.isSafeInteger(fee)||fee<0||fee>1000000000))throw Error('0~10억 원의 정수로 입력하세요.')
  if(d.condition!=='미확인'&&!d.proof.trim())throw Error('판정 근거를 입력하세요.')
  if(d.until&&d.date&&d.until<=d.date)throw Error('종료일은 시작일보다 늦어야 합니다.')
  return {name,fee,kind:d.kind,cycle:d.cycle,date:d.date,until:d.until,condition:d.condition,
    edition:d.edition.trim(),checked:d.checked,origin:d.origin.trim(),proof:d.proof.trim()||'출처 미확인',task:d.task.trim()||d.role.trim()}
}
function selectSpace(){
  return select('환경','space',state.spaces.filter(localSpace).map(s=>[s.id,s.name]))
}
function connect(id){
  if(!state.spaces.some(localSpace))return createSpace()
  if(!state.assets.some(a=>a.owner==='local'&&!a.archived))return register()
  const asset=id?member(state,id):null
  form('보유품 연결',(asset?'<p>'+escapeHTML(asset.name)+'</p>':select('자산','asset',state.assets.filter(a=>a.owner==='local'&&!a.archived).map(a=>[a.id,a.name+' #'+a.id])))+
    selectSpace()+input('이 환경에서의 역할','role'),'연결하기',d=>{
    const space=state.spaces.find(s=>localSpace(s)&&s.id===Number(d.space))
    attach(state,space,id||Number(d.asset),required(d.role,'역할'))
    state.current=space.id
    show('내 환경','기존 결제는 한 번만 계산합니다.')
  })
  if(active)$('[name=space]').value=active.id
}
function register(){
  form('자산 등록',assetFields()+(active?input('현재 환경에도 연결','link','','checkbox','checked'):''),'보유품 등록',d=>{
    const a=readAsset(d)
    const role=d.link!==undefined?required(d.role,'역할'):null
    if(state.assets.some(x=>x.owner==='local'&&x.name===a.name)&&d.duplicate===undefined){
      if(!$('[name=duplicate]'))$('#fields').insertAdjacentHTML('beforeend',input('같은 이름의 별도 실물 또는 별도 계약입니다','duplicate','','checkbox'))
      throw Error('이름이 같습니다. 기존 자산을 연결하거나 별도 보유 여부를 확인하세요.')
    }
    const row=own(state,a)
    if(role)attach(state,active,row.id,role)
    show(role?'내 환경':'내 자산',a.name+' 등록 완료')
  })
}
function planChange(initial,copy=false){
  if(!active)return createSpace()
  if(!active.links.length)throw Error('내 환경에서 기준 자산을 먼저 연결하세요.')
  const plan=latest(state)
  if(copy&&plan)throw Error('기존 계획을 유지하거나 취소한 다음 별도 계획을 만드세요.')
  if(plan?.changes.length&&plan.base!==state.revision)throw Error('기준이 바뀌었습니다. 변경 계획에서 재검증하세요.')
  const rows=configuration(state,active)
  const kinds=rows.length?['추가','제거','교체','업데이트']:['추가']
  const list=rows.map(r=>[r.id,r.name+' · '+r.role+' #'+r.id])
  const choices=[['','직접 입력'],...sample.map((a,i)=>[i,a.name])]
  form(copy?'공개 예시를 내 계획으로 복제':'변경안 작성',
    select('변경 유형','action',kinds)+'<div id="original">'+select('현재 대상','target',list)+'</div>'+
    '<div id="candidate">'+select('후보','pick',choices)+'<div id="values"></div></div>',
    '계획에 추가',d=>{
      // FormData omits disabled selectors in a public example.
      if(copy)d.action=action.value
      const target=d.action==='추가'?null:rows.find(a=>a.id===Number(d.target))
      if(copy&&!target)throw Error('내 환경에서 교체할 대상을 지정하세요.')
      const candidate=d.action==='제거'?null:readAsset(d)
      if(candidate)required(d.role,'역할')
      if(candidate&&target&&d.action==='업데이트'&&candidate.kind!==target.kind)throw Error('다른 종류의 후보는 교체로 검토하세요.')
      const change={kind:d.action,target:target?.id,targetName:target?.name,role:d.role?.trim()||target?.role||active.task,candidate}
      if(target&&plan?.changes.some(c=>c.target===target.id))throw Error('같은 대상의 변경이 충돌합니다. 기존 항목을 먼저 빼세요.')
      if(candidate)candidate.id=-(state.serial+1)
      const draft=plan||{owner:'local',source:copy?'공개 예시 · 활동비 절감':'내 변경안',id:++state.serial,space:active.id,base:state.revision,changes:[]}
      if(!plan)state.plans.push(draft)
      state.serial++
      draft.changes.push(change)
      draft.status='작성 중'
      draft.reason=''
      draft.report=null
      show('변경 계획','계획에만 반영했습니다. 보유 상태는 그대로입니다.')
    })
  const picker=$('[name=pick]')
  const action=$('[name=action]')
  const targetSelect=$('[name=target]')
  if(copy){
    $('#caption').insertAdjacentHTML('afterend','<p id="copyNote">전환 이유 · 활동비 절감. 내 대상과 필수 형식을 다시 검토하세요.</p>')
    action.value=rows.length?'교체':'추가'
    action.disabled=true
    picker.disabled=true
  }
  picker.value=initial??''
  picker.onchange=()=>{
    const original=action.value==='업데이트'?rows.find(r=>r.id===Number(targetSelect.value)):null
    const values=picker.value===''?original||{}:{...sample[picker.value],origin:'가상 표본 #'+picker.value+' · 검토용',checked:now()}
    $('#values').innerHTML=assetFields(values)
  }
  targetSelect.onchange=()=>{if(action.value==='업데이트')picker.onchange()}
  action.onchange=()=>{
    if(!$('#values').children.length||action.value==='업데이트')picker.onchange()
    $('#original').hidden=action.value==='추가'
    $('#candidate').hidden=action.value==='제거'
    $('#candidate').querySelectorAll('input,select').forEach(el=>el.disabled=$('#candidate').hidden)
  }
  action.onchange()
}
function compare(){
  const plan=latest(state)
  if(!plan?.changes.length)throw Error('변경할 항목을 먼저 추가하세요.')
  form('비교 기간',input('시작 월','start',plan.report?.start||'2027-01','month','required min="2000-01" max="2100-12"')+
    input('개월 수','months',plan.report?.months||6,'number','required min="1" max="120"')+
    '<p>결제 기준일에 발생한 회차만 합산합니다. 과거 지출은 제외합니다.</p>','두 안 비교',d=>{
    const before=configuration(state,active)
    if(plan.base!==state.revision)for(const change of plan.changes){
      const asset=before.find(a=>a.id===change.target)
      if(!asset&&change.target)throw Error('원래 자산이 연결 해제되었습니다. 변경 항목을 빼고 다시 선택하세요.')
      if(asset)change.targetName=asset.name
    }
    if(!before.length)throw Error('기준 환경에 보유품을 먼저 연결하세요.')
    const after=project(before,plan.changes)
    const months=Number(d.months)
    plan.report={start:d.start,months,task:active.task,before,after,kept:cost(before,d.start,months),proposed:cost(after,d.start,months)}
    plan.report.directTasks=plan.changes.filter(c=>c.target&&c.kind==='업데이트').flatMap(c=>
      uses(state,c.target).filter(s=>s!==active).map(s=>{
        const updated=project(configuration(state,s),[c])
        return {name:s.name,task:s.task,outcome:review(updated,s.task)}
      }))
    plan.report.source=plan.source
    plan.report.revision=state.revision
    plan.report.checked=now()
    plan.report.direct=plan.changes.flatMap(c=>c.target?uses(state,c.target).map(s=>({
      name:s.name,task:s.task,asset:c.targetName,role:s.links.find(l=>l.id===c.target).role,
      impact:s===active?'현재 비교 범위':c.kind==='업데이트'?'공유 업데이트 · 다른 작업 재확인':'공유 연결 유지'
    })):[])
    plan.base=state.revision
    plan.status='비교 가능'
    plan.reason=''
    show('변경 계획','현재 버전으로 다시 검토했습니다.')
  })
}
function decision(kind){
  const plan=latest(state)
  if(kind!=='취소'&&plan.base!==state.revision)throw Error('기준 버전 충돌 · 재검증하세요.')
  if(kind!=='취소'&&plan.status!=='비교 가능')throw Error('먼저 재검증하세요.')
  form(kind+' 확인',input('판단 이유','reason')+(kind==='보류'?input('다음 확인 항목','check'):''),'결정 남기기',d=>{
    const reason=required(d.reason,'이유')+(kind==='보류'?' · '+required(d.check,'확인 항목'):'')
    if(plan.status==='보류'&&kind!=='취소')throw Error('보류 상태는 재검증이 필요합니다.')
    plan.reason=reason
    plan.status=kind
    state.events.push({owner:'local',id:++state.serial,kind,reason,space:active.id,date:now(),comparison:structuredClone(plan.report)})
    show(kind==='보류'?'변경 계획':'이력',kind+' · 현재 구성은 그대로입니다.')
  })
}


function commitChange(){
  const plan=latest(state)
  if(plan.base!==state.revision)throw Error('기준 버전 충돌 · 재검증하세요.')
  if(plan.status!=='비교 가능')throw Error('재검증 후 진행하세요.')
  const blocked=plan.report.directTasks.find(t=>t.outcome!=='충족')
  if(blocked)throw Error('공용 환경 확인 필요 · '+blocked.name+' / '+blocked.task+' · '+blocked.outcome)
  if(review(plan.report.after,active.task)!=='충족')throw Error('필수 작업 미확인 또는 미충족 · 근거를 보강하거나 외부 변경 사건을 기록하세요.')
  form('실제 변경 확인','<p>외부에서 이미 수행한 변경만 기록합니다. 관련 환경의 버전이 바뀝니다.</p>'+
    input('적용일','date',now(),'date','required max="'+now()+'"')+input('적용 이유','reason')+
    input('실제 변경을 확인했습니다','confirmed','','checkbox','required')+
    input('시험용 처리 실패 재현','fail','','checkbox'),'변경 확정',d=>{
      applyPlan(state,plan,d.reason,d.fail!==undefined,d.date)
      show('이력','이전 상태와 실제 변경을 함께 기록했습니다.')
    })
}
function eventEntry(id){
  const asset=member(state,id)
  const affected=uses(state,id)
  const impact=affected.map(s=>s.name+' · '+s.task+' ('+s.links.find(l=>l.id===id).role+')').join(', ')
  form(asset.name+' 사건','<p>직접 연결 · '+escapeHTML(impact||'없음')+'</p>'+
    select('사건 종류','kind',['지원 종료','유지 관리','구매','갱신','외부 변경'])+
    input('사건일','date',now(),'date','required')+input('이유 또는 관측 내용','note')+
    input('외부 변경 시 실제 새 이름과 버전','actual'),'사건 남기기',d=>{
      const note=required(d.note,'관측 내용')
      const event={owner:'local',id:state.serial+1,kind:d.kind,date:d.date,reason:asset.name+' · '+note+' · '+impact}
      if(d.date>now())event.kind+=' 예정'
      if(d.kind==='지원 종료'&&d.date<=now()){
        asset.support='지원 종료 · '+d.date
        state.revision++
      }
      if(d.kind==='외부 변경'){
        if(d.date>now())throw Error('미래 변경을 현재에 반영할 수 없습니다.')
        const name=required(d.actual,'새 이름과 버전')
        const snapshots=()=>affected.map(s=>({name:s.name,rows:configuration(state,s)}))
        event.before=snapshots()
        asset.support='지원 상태 재확인 필요'
        asset.name=name
        asset.checked=d.date
        asset.origin='외부 변경 기록'
        asset.edition=''
        asset.condition='미확인'
        asset.proof='외부 관측 · 조건 재확인 필요'
        state.revision++
        event.after=snapshots()
        event.results=[]
      }
      state.serial++
      state.events.push(event)
      show('이력','사건을 기록했습니다.')
    })
}
function action(name,id){
  if(screens[name]||name==='홈')return show(name)
  switch(name){
    case '닫기':return dialog.close()
    case '환경 만들기':return createSpace()
    case '선택':
      if(!state.spaces.some(s=>s.id===id&&localSpace(s)))throw Error('접근할 수 없는 환경입니다.')
      state.current=id
      return show('내 환경')
    case '자산 등록':return register()
    case '연결':return connect(id)
    case '보유품 연결':return connect()
    case '초기화':show('탐색');$('#query').focus();return
    case '보관':case '복원':{
      const item=member(state,id)
      return form(item.name+' · '+name,'보관한 자산은 새 연결에서 제외됩니다. 사용 중인 환경과 과거 기록은 유지합니다.',name+' 확인',()=>{
        item.archived=name==='보관'
        state.revision++
        show('내 자산',name+' 완료')
      })
    }
    case '삭제':
      return form('자산 삭제 확인','이 환경을 포함해 연결 중인 자산은 삭제할 수 없습니다.','삭제 확인',()=>{
        member(state,id)
        if(uses(state,id).length)throw Error('자산이 사용 중입니다. 환경 연결부터 해제하세요.')
        state.assets=state.assets.filter(a=>a.id!==id)
        show('내 자산','자산을 삭제했습니다.')
      })
    case '해제':
      return form('연결 해제 확인','다른 환경의 연결과 보유 자산은 유지됩니다.','해제 확인',()=>{
        active.links=active.links.filter(l=>l.id!==id)
        state.revision++
        show('내 환경','선택한 연결만 해제했습니다.')
      })
    case '전체 환경 합계':{
      const all=state.spaces.filter(localSpace).flatMap(s=>configuration(state,s))
      return form('2027년 1월 · 전체 환경','<p>'+subtotal(cost(all,'2027-01',1))+'</p>환경 간 동일 자산의 같은 회차는 한 번 계산합니다.','닫기',()=>{})
    }
    case '상세':{
      const a=sample[id]
      return form(a.name,'<p>'+escapeHTML(a.kind+' · '+rate(a))+'</p><p>'+escapeHTML(a.proof)+'</p>가상 표본 · 보유 전 후보 · 2027년 1월 1일 예시 기준',active?'계획 후보로 추가':'환경 먼저 만들기',()=>{
        if(active&&latest(state)?.changes.length&&latest(state).base!==state.revision)throw Error('변경 계획에서 재검증하세요.')
        return ()=>active?planChange(id):createSpace()
      })
    }
    case '직접 입력':case '변경안 작성':return planChange()
    case '복제':
      if(!active?.links.length)throw Error('내 환경을 만들고 교체할 자산을 먼저 연결하세요.')
      return planChange(1,true)
    case '보강':{
      const plan=latest(state)
      const candidate=plan.changes[id].candidate
      return form('후보 근거 보강',assetFields(candidate),'후보 수정',data=>{
        const replacement=readAsset(data)
        plan.changes[id].role=required(data.role,'역할')
        Object.assign(candidate,replacement)
        plan.report=null
        plan.status='작성 중'
        show('변경 계획','후보만 수정했습니다. 다시 비교하세요.')
      })
    }
    case '빼기':{
      const p=latest(state)
      p.changes.splice(id,1)
      if(!p.changes.length)p.base=state.revision
      p.report=null
      p.status='작성 중'
      return show('변경 계획')
    }
    case '재검증':return compare()
    case '유지':case '보류':case '취소':return decision(name)
    case '적용':return commitChange()
    case '사건':return eventEntry(id)
    case '결과':return form('실제 결과',input('작업 결과','answer')+input('실제 비용(원)','amount','','number','min="0"'),'결과 기록',d=>{
      if(d.amount&&!Number.isSafeInteger(Number(d.amount)))throw Error('금액은 정수로 입력하세요.')
      const answer=required(d.answer,'결과')
      state.events.find(e=>e.id===id&&e.owner==='local').results.push(now()+' · '+answer+(d.amount?' · '+won(Number(d.amount)):''))
      show('이력','당시 예상과 실제 관측을 구분했습니다.')
    })
  }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-do]')
  if(!button)return
  try{action(button.dataset.do,Number(button.dataset.id))}
  catch(error){
    const status=$('[role=status]')
    if(status){
      status.textContent=error.message
      status.tabIndex=-1
      status.focus()
    }
    else throw error
  }
})
document.addEventListener('input',e=>{
  if(e.target.id!=='query')return
  const term=e.target.value.trim().toLowerCase()
  const results=$('#results')
  results.innerHTML=listing()
  for(const item of [...results.children]){
    if(!item.textContent.toLowerCase().includes(term))item.remove()
  }
  if(!results.children.length)results.innerHTML='<p>검색 결과가 없습니다.</p>'+button('후보 직접 입력','직접 입력')+button('보유 자산 등록','자산 등록')
})
show('홈')
