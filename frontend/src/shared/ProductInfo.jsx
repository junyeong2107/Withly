import React from 'react'

// These are labels and ordering for the existing asset and candidate DTOs.
export const fields={manufacturer:'제조사',model:'모델',version:'버전',edition:'에디션',planName:'요금제',possession:'보유 조건'}
const layout={
  physical:{name:'제품명',heading:'제품과 보유 정보',main:['manufacturer','model','possession'],labels:{model:'모델명',possession:'보유 조건'}},
  software:{name:'프로그램명',heading:'설치와 실행',main:['version','edition','possession'],labels:{possession:'사용권과 실행 조건'}},
  ai:{name:'도구명',heading:'모델과 사용 범위',main:['model','version','possession'],labels:{possession:'기능과 이용 조건'}},
  service:{name:'서비스명',heading:'서비스 이용',main:['planName','edition','possession'],labels:{edition:'판본',possession:'이용 조건'}}
}
export function productInfo(type){
  const definition=layout[type] || layout.physical
  return {...definition,labels:{...fields,...definition.labels}}
}
export function factsFor(item){
  const {main,labels}=productInfo(item.type)
  return [...main,...Object.keys(fields).filter(k=>!main.includes(k)&&item[k])].map(k=>[k,labels[k]])
}
export function ProductFields({value,change,lockVersion=false,actual=false}){
  const {main,labels,heading}=productInfo(value.type)
  const text=key=><label key={key}>{labels[key]}
    <input name={actual?key:undefined} maxLength={100} readOnly={key==='version' && lockVersion}
      value={value[key] ?? ''} onChange={e=>change(key,e.target.value)}/>
  </label>
  const subscription=<label>구독 여부<select name={actual?'subscription':undefined}
    value={String(value.subscription ?? '')} onChange={e=>change('subscription',e.target.value===''?undefined:e.target.value==='true')}>
    <option value="">미확인</option><option value="true">구독 중</option><option value="false">미구독</option>
  </select></label>
  const extra=Object.keys(fields).filter(k=>!main.includes(k))
  const optional=extra.some(k=>value[k]) || value.type==='physical' && value.subscription!=null
  return <>
    <fieldset className="product-info">
      <legend>{heading} · 선택</legend>
      {main.map(text)}
      {value.type!=='physical' && subscription}
    </fieldset>
    <details className="supplement">
      <summary>추가 정보{optional?' · 입력값 있음':' (선택)'}</summary>
      {extra.map(text)}
      {value.type==='physical' && subscription}
    </details>
  </>
}
