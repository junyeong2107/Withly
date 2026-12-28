const $ = selector=>document.querySelector(selector)
const escapeHTML = value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const won=value=>value.toLocaleString('ko-KR')+'원'
function button(label,action=label,id='',primary=false,pressed){
  const selection=pressed===undefined?'':' aria-pressed="'+pressed+'"'
  return '<button'+selection+' data-do="'+action+'" data-id="'+id+'" class="'+(primary?'primary':'')+'">'+escapeHTML(label)+'</button>'
}
function line(title,detail,actions=''){
  return '<div class="line"><div class="row"><strong>'+escapeHTML(title)+'</strong>'+actions+'</div><small>'+escapeHTML(detail)+'</small></div>'
}
const nav=['내 환경','내 자산','탐색','변경 계획','이력','공유 예시']
function home(){
  return '<div class="forest"><div class="title"><h1><span>책을</span><i aria-hidden="true"></i><span>읽는 시간</span></h1></div>'+
  '<section><p>보유한 도구와 구독을 어디서부터 살펴볼까요?</p><div class="row">'+
  button('보유 자산부터','내 자산')+button('목적 정하기','환경 만들기')+button('변경 검토','변경 계획','',true)+
  '</div></section></div>'
}
function rate(a){
  return (a.fee==null?'비용 미확인':a.cycle+' '+won(a.fee))+' · '+a.condition
}
function listing(){
  return sample.map((a,i)=>line(a.name,a.kind+' · '+rate(a)+' · 가상 표본 #'+i,button('상세 보기','상세',i))).join('')
}
function candidates(){
  return '<div class="row">'+button('검색 초기화','초기화')+button('직접 입력')+'</div><label>이름 또는 유형 검색<input id="query" type="search" placeholder="제품, 소프트웨어, AI, 디지털 서비스"></label><div id="results">'+listing()+'</div>'
}
function inventoryActions(a){
  if(a.archived)return button('보관 해제','복원',a.id)
  return button('환경 연결','연결',a.id)+button('사건 기록','사건',a.id)+button('보관','보관',a.id)+button('삭제','삭제',a.id)
}
function inventory(){
  return '<div class="row">'+button('자산 등록','자산 등록','',true)+button('예시 살펴보기','탐색')+'</div>'+
    (state.assets.filter(a=>a.owner==='local').map(a=>line(a.name+' #'+a.id+(a.archived?' · 보관 중':''),a.kind+' · '+(a.support||'지원 별도 확인')+' · '+rate(a)+' · '+uses(a.id).map(s=>s.name).join(', '),
      inventoryActions(a))).join('')||'<p>등록한 자산이 없습니다. 제품이나 이용 중인 서비스 이름으로 시작하세요.</p>')
}
function switchSpace(){
  return '<div class="row">'+state.spaces.filter(localSpace).map(s=>button(s.name,'선택',s.id,false,s.id===state.current)).join('')+button('환경 만들기')+'</div>'
}
function environment(){
  if(!active)return switchSpace()+'<p>목적을 정해 첫 환경을 만들어 보세요.</p>'
  const rows=configuration(state,active)
  const costNow=cost(rows,'2027-01',6)
  return switchSpace()+'<h2>'+escapeHTML(active.name)+'</h2><p>'+escapeHTML(active.purpose+' · 필수 작업 '+active.task)+' · 기준 v'+state.revision+'</p>'+
    '<div class="row">'+button('보유품 연결','보유품 연결','',true)+button('자산 등록')+button('변경 계획')+button('이력')+'</div>'+
    (rows.map(a=>line(a.name+' #'+a.id,a.role+' · '+rate(a)+' · '+(a.support||'지원 상태 별도 확인')+' · '+a.proof,button('사건 기록','사건',a.id)+button('연결 해제','해제',a.id))).join('')||'<p>연결된 자산이 없습니다. 내 자산에서 등록한 도구를 연결하세요.</p>')+
    '<p>2027년 상반기 · '+subtotal(costNow)+'</p>'+button('전체 환경 합계')
}
function subtotal(data){
  return won(data.amount)+(data.missing.length?' 부분 합계 · 미확인 '+escapeHTML(data.missing.join(', ')):'')
}
function reviewBlock(rows){
  return rows.map(a=>line(a.name,a.role+' · '+rate(a)+' · '+a.proof+' · '+(a.edition||'버전 미확인')+' · '+(a.origin||'표본')+' · '+(a.checked||'확인일 누락')+' · '+(a.support||'지원 별도 확인')+' · '+(a.date||'결제일 미확인')+(a.until?' ~ '+a.until+' 전':''))).join('')||'구성 없음'
}
function schedule(title,total){
  return '<details><summary>'+title+' 결제 회차 · '+total.charges.length+'건</summary>'+
    total.charges.map(row=>line(row.date+' · '+row.name,won(row.amount))).join('')+
    (total.missing.length?'<p>미확인 · '+escapeHTML(total.missing.join(', '))+'</p>':'')+'</details>'
}
function comparison(plan){
  const report=plan.report
  if(!report)return '<p>변경할 항목을 추가한 뒤 재검증에서 기간을 정하세요. 실제 구성은 유지됩니다.</p>'
  const {before,after,kept,proposed}=report
  const difference=kept.amount-proposed.amount
  const result=kept.missing.length||proposed.missing.length?'누락 비용 확인 필요':difference===0?'비용 차이 없음':won(Math.abs(difference))+(difference>0?' 절감':' 추가 지출')
  const unknown=after.filter(a=>a.condition!=='충족').map(a=>line('다음 확인 · '+a.name,'버전과 필수 작업 근거 확인 · '+a.proof)).join('')
  const max=Math.max(1,kept.amount,proposed.amount)
  const check=review(after,report.task)
  const emphasis=check==='충족'?'비교 근거를 확인한 뒤 실제 변경을 기록할 수 있습니다.':
    '비용과 작업 가능성은 별개입니다. 근거를 보강하거나 판단을 보류하세요.'
  const length=total=>kept.missing.length||proposed.missing.length?'0%':(total.amount/max*100)+'%'
  return '<p>'+escapeHTML(report.source||'내 변경안')+' · v'+report.revision+' · '+report.checked+' 검토</p><h2>'+result+'</h2><p>'+report.start+'부터 '+report.months+'개월 · 원화 · 첫날 포함, 종료 월 첫날 제외</p>'+
    '<dl><div><dt>현재 유지</dt><dd style="--length:'+length(kept)+'">'+subtotal(kept)+'</dd></div><div><dt>변경 예상</dt><dd style="--length:'+length(proposed)+'">'+subtotal(proposed)+'</dd></div></dl>'+
    schedule('유지',kept)+schedule('변경',proposed)+
    '<h3>필수 작업 · '+escapeHTML(report.task)+' · '+review(before,report.task)+' → '+review(after,report.task)+'</h3>'+
    '<p>'+emphasis+'</p>'+
    (after.some(a=>a.kind==='AI')?'<p>AI 도구의 지원 조건을 검토했습니다. 실행 성능과 품질은 미측정입니다.</p>':'')+
    unknown+(report.direct||[]).map(d=>line(d.name+' · '+d.asset,d.role+' · '+d.task+' · '+d.impact)).join('')+
    (report.directTasks||[]).map(r=>line('공유 환경 · '+r.name,r.task+' · '+r.outcome)).join('')+
    '<p>직접 연결만 검토합니다. 다단계 영향은 미평가입니다. 지원 종료만으로 실행 실패를 판단하지 않습니다.</p>'+
    '<details><summary>현재 구성과 근거</summary>'+reviewBlock(before)+'</details><h3>변경 후 예상</h3>'+reviewBlock(after)
}
function planning(){
  if(!active)return '<p>어떤 목적으로 무엇을 바꾸시나요? 기존 환경을 만들고 변경할 도구를 연결하세요.</p>'+switchSpace()+button('내 자산')
  const entry='<div class="row">'+button('변경안 작성','변경안 작성','',true)+button('후보 탐색','탐색')+button('직접 입력','직접 입력')+'</div>'
  const scope='<p>대상 환경 · '+escapeHTML(active.name)+' · 필수 작업 '+escapeHTML(active.task)+'</p>'
  const plan=latest()
  if(!active.links.length&&!plan)return '<p>변경 전 구성을 먼저 채우세요.</p>'+button('보유품 연결')+button('자산 등록')
  if(!plan)return scope+entry+'<p>현재 '+escapeHTML(active.name)+' 환경에 변경안이 없습니다.</p>'
  const stale=plan.base!==state.revision
  return '<h2>'+escapeHTML(active.name)+' · '+escapeHTML(plan.source)+' · '+plan.status+' · v'+plan.base+'</h2>'+
    (stale?'<p role="alert">계획 충돌 · 기준 환경이나 자산이 바뀌었습니다. 재검증하세요.</p>':'')+
    plan.changes.map((c,i)=>line(c.kind,(c.targetName||'새 항목')+(c.candidate?' → '+c.candidate.name:''),(c.candidate?button('근거 보강','보강',i):'')+button('항목 빼기','빼기',i))).join('')+
    (!plan.changes.length?'<p>변경 항목이 비었습니다. 후보를 추가하거나 계획을 취소하세요.</p>':'')+
    entry+(plan.reason?'<p>최근 판단 · '+escapeHTML(plan.reason)+'</p>':'')+(stale?'<h3>만료된 비교 · 적용 불가</h3>':'')+comparison(plan)+'<div class="row">'+button('재검증','재검증','',true)+button('유지')+button('보류')+button('취소')+'</div>'+
    (plan.report&&!stale?button('실제 변경 기록','적용','',true):'')
}
function historyView(){
  return state.events.filter(e=>e.owner==='local').slice().reverse().map(e=>{
    const changes=e.before?'<details><summary>이전 환경과 변경 후 구성</summary>'+[e.before,e.after].map((list,i)=>'<h3>'+(i?'변경 후':'변경 전')+'</h3>'+list.map(s=>'<b>'+escapeHTML(s.name)+'</b>'+reviewBlock(s.rows)).join('')).join('')+'</details>':''
    const report=e.comparison?'<details><summary>당시 비교</summary>'+comparison({report:e.comparison})+'</details>':''
    return '<small>'+escapeHTML(state.spaces.find(s=>localSpace(s)&&s.id===e.space)?.name||'자산 사건')+'</small>'+line(e.kind+(e.revision?' · v'+e.revision:''),(e.reason||'')+(e.date?' · '+e.date:''),e.results?button('결과 추가','결과',e.id):'')+changes+report+
      (e.results?e.results.map(r=>'<p>'+escapeHTML(r)+'</p>').join('')||'<p>결과 확인 대기</p>':'')
  }).join('')||'<p>기록이 없습니다. 지원 종료나 수리 등 자산의 사건을 남길 수 있습니다.</p>'
}
function sharing(){
  return '<h2>도서 모임의 문서 편집</h2><p>공개용 가상 사례 · 아래 항목만 전달됩니다. 결제 내역과 개인 식별 정보는 제외됩니다.</p>'+
  line('무료 편집기','활동비를 줄이기 위한 전환안입니다. 기존 문서 형식은 확인이 필요합니다.',button('별도 계획으로 복제','복제'))
}
const screens={'내 환경':environment,'내 자산':inventory,'탐색':candidates,'변경 계획':planning,'이력':historyView,'공유 예시':sharing}
function show(name,message=''){
  screenName=name
  active=state.spaces.find(s=>localSpace(s)&&s.id===state.current)
  const page=$('#page')
  if(name==='홈')page.innerHTML=home()
  else {
    const links=nav.map(n=>button(n)).join('')
    page.innerHTML='<nav aria-label="기능">'+links+'</nav><article><h1 tabindex="-1">'+name+'</h1><div role="status"></div>'+screens[name]()+'</article>'
    $('nav button[data-do="'+name+'"]').setAttribute('aria-current','page')
    $('[role=status]').textContent=message
  }
  $('h1').tabIndex=-1
  $('h1').focus({preventScroll:true})
  window.scrollTo(0,0)
}
