import {itemLabels,scopes} from '../shared/ui'
import React, {useEffect, useRef} from 'react'
import {Link, useLocation} from 'react-router'
import {Pixel} from '../shared/Pixel'

export function Results({data,types,params,search}){
  const {state}=useLocation()
  const history=state?.previous || []
  const selected=state?.selected
  const focus=useRef(null)
  useEffect(()=>{focus.current?.focus()},[selected])
  if(!data.rows.length) return <p role="status" className="empty">검색 결과가 없습니다. 다른 단어로 검색하거나 선택한 조건을 하나씩 해제해 보세요.</p>
  const next=new URLSearchParams(params)
  if(data.next) next.set('cursor',data.next)
  return <div className="results">
    <p className="count-note" role="status">이번 페이지 {data.rows.length}개{data.next ? " · 다음 페이지 있음" : ""}</p>
    {data.rows.map(row=><article key={row.id} className={'edge result-'+row.type}>
      <Pixel name={row.type}/><div><p>{types.find(t=>t.id===row.type)?.name}</p><h2>{row.name}</h2>
        <p>{row.version ? itemLabels[row.type]+' · '+row.version : '모델·버전 미확인'}</p>
        <p className="terms">{scopes[row.type]} · {row.conditions?.slice(0,2).join(' / ') || '미확인'}</p>
        {row.source?.kind==='fixture' && <small>가상 표본</small>}
      </div>
      <Link ref={selected===row.id ? focus : null} className="catalog-link"
        to={'/catalog/'+row.id+search} state={{previous:history}}
        aria-label={row.name+' '+(row.version || '')+' 상세 보기'}>상세 보기</Link>
    </article>)}
    <nav aria-label="목록 페이지">
      {history.length>0 && <Link className="catalog-link" to={'/catalog'+history.at(-1)}
        state={{previous:history.slice(0,-1)}}>← 이전</Link>}
      {data.next && <Link className="catalog-link" to={'/catalog?'+next} state={{previous:[...history,search]}}>다음 →</Link>}
      {!history.length && params.has('cursor') &&
        <Link className="catalog-link" to={'/catalog?'+searchWithoutCursor(params)}>첫 페이지</Link>}
    </nav>
  </div>
}

function searchWithoutCursor(params){
  const first=new URLSearchParams(params)
  first.delete('cursor')
  return first
}
