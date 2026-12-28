const roles = new Map()
const assets = [
  ['헤드폰',[0,1]],['카메라',[0]],['외장 SSD',[0,1]],['노트북',[1,2]],['스피커',[1]],
  ['클라우드 저장소',[0,2],10000],['AI 자막 도구',[1],8000],['전자책 이용권',[2],6500]
]
const purposes = ['사진 편집','영상 제작','디지털 독서']
const $ = selector=>document.querySelector(selector)
const bar = $('.categories')
const panel = $('aside')
const notice = $('output')
let filter = -1
let returnTo
function render() {
  const selected = assets.filter(([,uses])=>filter===-1||uses.includes(filter))
  $('#list').replaceChildren()
  for (const asset of selected) {
    const button = document.createElement('button')
    button.textContent = asset[0]+' ↗'
    button.setAttribute('aria-haspopup','dialog')
    button.onclick = ()=>showLink(assets.indexOf(asset))
    $('#list').append(button)
    if (filter >= 0) {
      const graphic=document.createElement('span')
      graphic.setAttribute('aria-hidden','true')
      graphic.className='sprite tool'+assets.indexOf(asset)
      const meta=document.createElement('small')
      meta.textContent=roles.get(asset[0]+'/'+filter) || (asset[2] ? '월 '+asset[2].toLocaleString('ko-KR')+'원' : asset[1].length+'개 환경')
      button.prepend(graphic)
      button.append(meta)
    }
  }
  if(!selected.length) $('#list').textContent='빈 환경입니다. 아래에서 보유품을 연결하세요.'
  $('#bench img').hidden = filter >= 0
  const total = selected.reduce((sum,item)=>sum+(item[2]||0),0)
  $('.totals').innerHTML = '<button id="connect">기존 자산 연결 ＋</button>'
  $('#connect').onclick = ()=>showLink(0)
  for (const [title,value] of [['보유품',selected.length+'개'],['공용 자산',selected.filter(item=>item[1].length>1).length+'개'],['월 구독료',total.toLocaleString('ko-KR')+'원']]) {
    const div = document.createElement('div')
    const number = document.createElement('strong')
    number.textContent = value
    div.append(title,number)
    $('.totals').append(div)
  }
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('#list').animate([{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:330,easing:'steps(6)'})
}
function moveLine() {
  const active = bar.querySelector('[aria-pressed="true"]')
  const line = bar.querySelector('span')
  line.style.width = active.offsetWidth+'px'
  line.style.transform = 'translateX('+active.offsetLeft+'px)'
}
function choose(id) {
  filter = id
  bar.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===id+1))
  moveLine()
  if(bar.scrollWidth>bar.clientWidth) bar.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
  notice.textContent=''
  render()
}
function addFilter(label,id) {
  const button = document.createElement('button')
  button.textContent=label
  button.onclick=()=>choose(id)
  bar.append(button)
}
function closePanel(){
  panel.hidden=true
  document.querySelectorAll("main > :not(aside),header").forEach(el=>el.inert=false)
  if(returnTo?.isConnected) returnTo.focus()
  else $('#connect').focus()
}
function show(title,content) {
  if(panel.hidden) returnTo=document.activeElement
  panel.hidden=false
  panel.setAttribute("aria-modal","true")
  document.querySelectorAll("main > :not(aside),header").forEach(el=>el.inert=true)
  $('aside h2').textContent=title
  $('aside div').innerHTML=content
  panel.querySelector('select,input').focus()
}
function showLink(id) {
  show('보유품 연결','<label>내 자산<select id="asset"></select></label><p id="used"></p><label>연결할 환경<select id="scope"></select></label><label>역할<input id="role" value="공용 도구" required></label><button id="save">연결하기</button>')
  assets.forEach(([name],i)=>$('#asset').add(new Option(name,i)))
  purposes.forEach((name,i)=>$('#scope').add(new Option(name,i)))
  $('#asset').value=id
  function refresh(){
    const [assetName,uses] = assets[$('#asset').value]
    $('#used').textContent='사용 중 · '+uses.map(i=>purposes[i]+(roles.has(assetName+'/'+i)?' ('+roles.get(assetName+'/'+i)+')':'')).join(', ')
    $('#scope').value=filter>=0&&!uses.includes(filter)?filter:Math.max(0,purposes.findIndex((_,i)=>!uses.includes(i)))
    $('#role').value='공용 도구'
    state()
  }
  function state(){
    const [,uses]=assets[$('#asset').value]
    const current=uses.includes(Number($('#scope').value))
    $('#save').disabled=current||!$('#role').value.trim()
    $('#save').textContent=current?'이미 연결됨':'연결하기'
  }
  $('#asset').onchange=refresh
  $('#scope').onchange=state
  $('#role').oninput=state
  refresh()
  $('#save').onclick=()=>{
    const [name,uses]=assets[$('#asset').value]
    const destination=Number($('#scope').value)
    if(uses.includes(destination)) return
    roles.set(name+'/' + destination,$('#role').value.trim())
    uses.push(destination)
    choose(destination)
    notice.textContent=name+' → '+purposes[destination]+' · '+$('#role').value.trim()+'로 연결했습니다. 전체 결제 건수는 그대로입니다.'
    closePanel()
  }
}
$('#new').onclick=()=>{
  show('환경 만들기','<form><label>활동 목적<input required maxlength="22" placeholder="예: 홈 레코딩"></label><button>만들기</button></form>')
  $('form').onsubmit=e=>{
    e.preventDefault()
    const value=$('input').value.trim()
    if(!value||purposes.includes(value)) {
      $('input').setCustomValidity('새 활동 이름을 입력하세요.')
      $('input').reportValidity()
      return
    }
    addFilter(value,purposes.length)
    purposes.push(value)
    choose(purposes.length-1)
    closePanel()
  }
  $('input').oninput=e=>e.target.setCustomValidity('')
}
$('.exit').onclick=closePanel
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)closePanel()})
$('#tools').onclick=()=>showLink(0)
$('#all').onclick=()=>choose(-1)
addFilter('전체',-1)
purposes.forEach(addFilter)
choose(-1)
window.addEventListener('resize',moveLine)
