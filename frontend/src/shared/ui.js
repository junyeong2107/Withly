const idName=/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}/i
export const productTypes={physical:'물리적 제품',software:'일반 소프트웨어',ai:'AI 도구',service:'디지털 서비스'}
export function titleOf(item,group=[],fallback='자산'){
  if(!item) return '조회 필요'
  const generic=idName.test(item.name)
  const title=generic ? (productTypes[item.type] || fallback)+' · 이름 확인 필요' : item.name
  const peers=group.filter(a=>generic?idName.test(a.name)&&a.type===item.type:a.name===item.name)
  if(!generic && peers.length<2) return title
  const qualifier=a=>[a.manufacturer,a.model,a.version,a.role,a.purpose,a.edition,a.planName].map(human).filter(Boolean).join(' · ')
  const same=peers.filter(a=>qualifier(a)===qualifier(item))
  const position=same.findIndex(a=>a.id===item.id)
  return [title,qualifier(item),same.length>1 && position>=0 && '목록 순서 '+(position+1)].filter(Boolean).join(' · ')
}
export function dateLabel(value){
  return value?.replace(/^(\d{4})-0?(\d+)-0?(\d+)(?:T.*)?$/,'$1년 $2월 $3일')
}
export function money(value,currency){
  if(value==null) return '금액 미확인'
  const [whole,part]=String(value).split('.')
  const amount=whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(part?'.'+part:'')
  return amount+(currency==='KRW'?'원':' '+currency)
}
export function human(text){
  return text?.replace(/\s*\[[a-f0-9]{6}\]/gi,'').replace(/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/gi,'이름 확인 필요')
}
export const itemLabels={physical:'모델',software:'버전',ai:'모델·버전',service:'서비스 판본'}
export const scopes={physical:'설치와 사용 조건',software:'실행과 지원 조건',ai:'기능과 이용 범위',service:'이용 방식과 제약'}
export const guide={
  physical:'직접 설치하거나 손에 들고 쓰는 물건',
  software:'기기에 설치해 작업하는 프로그램',
  ai:'생성·분석을 돕는 인공지능 도구',
  service:'온라인 계정으로 이용하는 서비스'
}
