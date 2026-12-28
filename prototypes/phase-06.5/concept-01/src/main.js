const scenes = [
  {art:2,name:['책을','읽는 시간'],place:'독서 의자',question:'전자책 이용권을 바꿔도 메모가 남을까요?',target:'전자책 이용권',task:'독서 메모 내보내기',monthly:7500,alternative:4500},
  {art:0,name:['음악이','있는 집'], place:'거실', question:'음악 구독 갱신까지 3일, 지금 바꿔도 될까요?', target:'음악 구독', task:'저장한 곡의 오프라인 재생', monthly:9900, alternative:5900},
  {art:1,name:['사진을','고르는 밤'],place:'작업대',question:'사진 보관함을 옮기면 원본을 내려받을 수 있을까요?',target:'사진 보관함',task:'원본 파일 일괄 내보내기',monthly:11000,alternative:8000},
]
const $ = selector => document.querySelector(selector)
let index = 0
const dialog = $('dialog')
const menu = $('.scenes')
const decisions = new Map()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function toggleMenu(open) {
  menu.hidden = !open
  if(open) menu.querySelector('button').focus()
  $('#spaces').setAttribute('aria-expanded',String(open))
}
function display(i) {
  index = (i+scenes.length)%scenes.length
  const scene = scenes[index]
  $('h1').hidden = !scene.name.length
  $('h1').replaceChildren(...scene.name.map(label=>{
    const span = document.createElement('span')
    span.textContent = label
    return span
  }))
  $('#place').textContent = scene.place
  $('output').textContent = '0'+(index+1)+' / 03'
  $('section p').textContent = scene.question
  if(decisions.has(scene.target)) $('section p').textContent=decisions.get(scene.target)+' · 현재 구성은 그대로입니다.'
  $('#inspect').textContent = scene.target+' 비교하기　↗'
  $('#inspect').setAttribute('aria-label',scene.target+' 비교하기')
  $('main').style.setProperty('--image','url(scene'+scene.art+'.webp)')
  $('.symbol').dataset.number=scene.art
  if (!reduced.matches) $('.title').animate([{opacity:0,transform:'translateY(18px)'},{}],{duration:410,easing:'steps(6)'})
  toggleMenu(false)
}
function openSheet(title,content,actions) {
  $('#heading').textContent = title
  $('#body').innerHTML = content
  $('#actions').replaceChildren()
  for (const [label,action] of actions) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = action
    $('#actions').append(button)
  }
  toggleMenu(false)
  dialog.showModal()
  dialog.querySelector('form button').focus()
}
function closeSheet() {
  if(reduced.matches) return dialog.close()
  if (dialog.getAnimations().some(a=>a.id==='close')) return
  dialog.animate([{clipPath:'inset(0)'},{clipPath:'inset(89% 34% 0 round 2px)',opacity:0}],{duration:290,id:'close',easing:'steps(6)'}).finished.then(()=>dialog.close())
}
function inspect() {
  const {target,task,monthly,alternative} = scenes[index]
  const price = value => (value*6).toLocaleString('ko-KR')+'원'
  function decide(choice) {
    decisions.set(target,choice)
    closeSheet()
    $('section p').textContent = choice+' · 현재 구성은 그대로입니다.'
  }
  openSheet(target+' 변경 검토','<p>예시 결제일은 매월 1일입니다. 2027년 1월부터 6월까지 총 6회로 계산했습니다.</p><dl><dt>현재 요금 유지</dt><dd>'+price(monthly)+'</dd><dt>대체 이용권</dt><dd>'+price(alternative)+'</dd><dt>예상 절감액</dt><dd>'+price(monthly-alternative)+'</dd></dl><p><b>'+task+' · 미확인</b><br>대체 이용권의 지원 조건이 빠져 있습니다. 전환 전에 해당 기능을 확인하세요.</p>',[['확인할 때까지 보류',()=>decide('보류')],['현재 유지',()=>decide('유지')]])
}
scenes.forEach(({place},i)=>{
  const button = document.createElement('button')
  button.textContent = place
  button.onclick = ()=>{display(i);$('#spaces').focus()}
  menu.append(button)
})
$('#spaces').onclick = ()=>toggleMenu(menu.hidden)
$('#next').onclick = ()=>display(index+1)
$('#prev').onclick = ()=>display(index-1)
$('#inspect').onclick = inspect
$('#saved').onclick = ()=>openSheet('내 결정',Array.from(decisions,([tool,choice])=>'<p>'+tool+' · '+choice+'</p>').join('') || '<p>아직 남긴 결정이 없습니다. 공간을 골라 구독을 비교해 보세요.</p>',[['돌아가기',closeSheet]])
dialog.querySelector('form').onsubmit = e=>{e.preventDefault();closeSheet()}
dialog.oncancel = e=>{e.preventDefault();closeSheet()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleMenu(false);$('#spaces').focus()}})
display(0)
