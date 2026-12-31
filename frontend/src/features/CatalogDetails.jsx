import {dateLabel,itemLabels,scopes} from '../shared/ui'
import {Link} from 'react-router'
import React from 'react'
import {Pixel} from '../shared/Pixel'

export function Details({item,types}){
  const {source,conditions}=item
  const cutoff = new Date()
  cutoff.setUTCFullYear(cutoff.getUTCFullYear()-1)
  const old = source.checkedOn && source.checkedOn < cutoff.toISOString().slice(0,10)
  return <article className="catalog-facts">
    <section><Pixel name={item.type}/><p>{types.find(t=>t.id===item.type)?.name} · {item.version ? itemLabels[item.type]+' · '+item.version : itemLabels[item.type]+' 미확인'}</p>
    <h2 className="mt-5">{scopes[item.type]}</h2>
    {conditions.length ? <ul className="list-disc pl-5">
      {conditions.map(condition=><li key={condition}>{condition}</li>)}
    </ul> : <p>조건 미확인</p>}
    <Link to="/assets" state={{candidate:{itemId:item.id,name:item.name,type:item.type,version:item.version}}}>내 자산 등록 정보 확인</Link>
    </section><section><h2>정보 출처</h2>
    <p>검수 표본은 연습용입니다. 표시된 이용 허락 범위를 넘어 공유하지 마세요.</p>
    <dl className="evidence">
      <dt>출처</dt><dd>{source.kind==='fixture' ? '위들리 가상 검수 자료' : '미확인'}</dd>
      <dt>확인 날짜</dt><dd>{dateLabel(source.checkedOn) || '미확인'}</dd>
      <dt>자료 판본</dt><dd>{source.edition || '미확인'}</dd>
      <dt>적용 지역</dt><dd>{source.region || '미확인'}</dd>
      <dt>이용 범위</dt><dd>{source.rights || '허용 범위 미확인'}</dd>
    </dl>
    {old && <p className="mt-3 font-bold">확인 후 1년이 지난 자료입니다. 현재 조건은 다시 확인하세요.</p>}
  </section></article>
}
