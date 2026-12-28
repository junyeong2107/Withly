const $ = selector => document.querySelector(selector)
const options = [
  {name:'무료 편집기',monthly:0,fee:30000,task:'기존 문서의 서식 호환이 미확인입니다.',detail:'가상 후보의 형식 지원표에 버전이 빠졌습니다. 공유 문서 한 건을 열어 서식과 출력 결과를 확인하세요.'},
  {name:'기본 요금제',monthly:13000,fee:0,task:'공동 편집 기능이 빠집니다.',detail:'예시 약관에서 공동 편집을 제외했습니다. 팀 검토 작업이 필수이므로 이 안은 적용을 보류해야 합니다.'},
  {name:'연간 이용권',monthly:0,fee:0,annual:150000,task:'문서 편집 조건은 충족합니다. 실제 출력은 미확인입니다.',detail:'동일 도구의 결제 주기만 달라집니다. 예시 작업 조건은 유지되고 실제 출력은 사용 후 별도로 기록합니다.'}
]
let selected = options[0]
let includeFee = true
const decisions = []
const dialog = $('dialog')
const money = n=>n.toLocaleString('ko-KR')+'원'
function calculate() {
  const amount = selected.annual || selected.monthly*6 + (includeFee ? selected.fee : 0)
  const gap=120000-amount
  const percent=Math.round(Math.abs(gap)/1200)
  const meter=$('.meter div')
  if(!meter.children.length){
    for(let i=0;i<100;i++)meter.append(document.createElement('i'))
  }
  Array.from(meter.children).forEach((cell,i)=>{
    cell.classList.toggle('solid',i<percent)
  })
  $('.meter output').textContent='현재 대비 '+percent+'% '+(gap>=0?'절감':'증가')
  $('h2').innerHTML='<em>'+money(Math.abs(gap))+'</em> '+(gap>0?'절감':'추가 지출')
  $('#question').textContent=selected.task
  $('#legend').innerHTML=selected.name+'<strong>'+money(amount)+'</strong>'
  const base=Math.max(120000,amount)
  document.querySelectorAll('.bar').forEach((el,i)=>el.style.setProperty('--length',(i?amount:120000)/base*100+'%'))
  $('#fee').setAttribute('aria-checked',String(includeFee))
  $('#fee').disabled=!selected.fee
  $('#fee').title = selected.fee?'가상 전환 비용 3만 원의 포함 여부 변경':'이 대안은 별도 전환비가 없습니다.'
  $('#fee').lastChild.textContent = !selected.fee?'전환비 없음':includeFee?'전환비 포함':'전환비 제외'
  const charge = selected.annual?'1월 1일 연간 이용료 1회 전액': '월 '+money(selected.monthly)+' × 6회'+(selected.fee?' + 전환비 30,000원'+(includeFee?'':' 제외 가정'):'')
  $('#formula').textContent='1월 1일부터 7월 1일 전까지 매월 1일에 20,000원씩 6회 납부합니다. 대안은 '+charge+' 기준입니다. 현재 구독과 실제 지출 기록은 유지됩니다.'
  $('#impact').textContent=selected.detail
}
function openDialog(title,items) {
  $('#title').textContent=title
  $('#options').replaceChildren(...items)
  if (!dialog.open) dialog.showModal()
  $('.close').focus()
}
function choice(label,handler) {
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=handler
  return b
}
$('.close').onclick=()=>dialog.close()
$('#select').onclick=()=>openDialog('변경 대안',options.map(item=>choice((item===selected?'✓　':'')+item.name,()=>{
  selected=item
  includeFee=!!item.fee
  calculate()
  dialog.close()
})))
$('#fee').onclick=()=>{includeFee=!includeFee;calculate()}
function review(action) {
  const reason=document.createElement('p')
  reason.textContent=selected.name+' · '+selected.task+' '+$('#fee').innerText+' · '+$('h2').innerText
  openDialog(action+' 검토',[reason,choice(action+' 결정 남기기',()=>{
    decisions.push(reason.textContent+' · '+action)
    historySheet()
  }),choice('다시 비교',()=>dialog.close())])
}
function historySheet(){
  const lines=decisions.length?decisions:['기록이 없습니다. 비교 후 유지 또는 보류를 선택하세요.']
  openDialog('판단 기록',lines.map(line=>{
    const p=document.createElement('p')
    p.textContent=line
    return p
  }))
}
$('#history').onclick=historySheet
$('#hold').onclick=()=>review('보류')
$('#keep').onclick=()=>review('유지')
calculate()
