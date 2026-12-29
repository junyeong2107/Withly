import React, {useEffect, useRef} from 'react'
import {Link, useLocation, useParams, useSearchParams} from 'react-router'
import {motion, useReducedMotion} from 'motion/react'
import {Pixel} from '../shared/Pixel'
import {useCatalog} from '../features/catalog'

function Search({params,types,onSearch}){
  function submit(event){
    event.preventDefault()
    const next = new URLSearchParams()
    for (const [key,value] of new FormData(event.currentTarget)) {
      if (value.trim()) next.set(key,value.trim())
    }
    onSearch(next)
  }
  return <form className="filters" role="search" onSubmit={submit}>
    <label>제품명 또는 모델·버전
      <input type="search" name="q" maxLength={100} defaultValue={params.get('q') || ''}/>
    </label>
    <label>유형
      <select aria-label="유형" key={types.length} name="type" defaultValue={params.get('type') || ''} onChange={e=>e.target.form.requestSubmit()}>
        <option value="">전체 유형</option>
        {types.map(type=><option key={type.id} value={type.id}>{type.name}</option>)}
      </select>
    </label>
    <label>정렬
      <select aria-label="정렬" name="sort" defaultValue={params.get('sort') || 'name'} onChange={e=>e.target.form.requestSubmit()}>
        <option value="name">이름순</option><option value="id">ID순</option>
      </select>
    </label>
    <button className="primary"><Pixel name="catalog"/>검색</button>
    <Link className="underline p-3" to="/catalog" onClick={event=>event.currentTarget.closest('form').reset()}>초기화</Link>
  </form>
}

function Details({item,types}){
  const {source,conditions}=item
  const cutoff = new Date()
  cutoff.setUTCFullYear(cutoff.getUTCFullYear()-1)
  const old = source.checkedOn && source.checkedOn < cutoff.toISOString().slice(0,10)
  return <article className="detail">
    <section><Pixel name={item.type}/><p>{types.find(t=>t.id===item.type)?.name} · {item.version || '모델·버전 미확인'}</p>
    <h2 className="mt-5">확인된 조건</h2>
    {conditions.length ? <ul className="list-disc pl-5">
      {conditions.map(condition=><li key={condition}>{condition}</li>)}
    </ul> : <p>조건 미확인</p>}
    </section><section><h2>정보 출처</h2>
    <dl className="evidence">
      <dt>근거</dt><dd>{source.kind==='fixture' ? 'Withly 가상 검수 자료' : '미확인'}</dd>
      <dt>확인 날짜</dt><dd>{source.checkedOn || '미확인'}</dd>
      <dt>자료 판본</dt><dd>{source.edition || '미확인'}</dd>
      <dt>적용 지역</dt><dd>{source.region || '미확인'}</dd>
      <dt>이용 범위</dt><dd>{source.rights}</dd>
    </dl>
    {old && <p className="mt-3 font-bold">확인 후 1년이 지난 자료입니다. 현재 조건은 다시 확인하세요.</p>}
  </section></article>
}

function Results({data,types,params,search}){
  const {state}=useLocation()
  const history=state?.previous || []
  const selected=state?.selected
  const focus=useRef(null)
  useEffect(()=>{focus.current?.focus()},[selected])
  if(!data.rows.length) return <p role="status">검색 결과가 없습니다. 다른 이름이나 모델을 입력하세요.</p>
  const next=new URLSearchParams(params)
  if(data.next) next.set('cursor',data.next)
  return <>
    {data.rows.map(row=><article key={row.id} className="edge">
      <Pixel name={row.type}/><div><p>{types.find(t=>t.id===row.type)?.name}</p><h2>{row.name}</h2>
        <p>{row.version || '모델·버전 미확인'}</p>
      </div>
      <Link ref={selected===row.id ? focus : null} className="catalog-link"
        to={'/catalog/'+row.id+search} state={{previous:history}}
        aria-label={row.name+' '+(row.version || '')+' 상세 보기'}>상세 보기 →</Link>
    </article>)}
    <nav aria-label="목록 페이지">
      {history.length>0 && <Link className="catalog-link" to={'/catalog'+history.at(-1)}
        state={{previous:history.slice(0,-1)}}>← 이전</Link>}
      {data.next && <Link className="catalog-link" to={'/catalog?'+next} state={{previous:[...history,search]}}>다음 →</Link>}
      {!history.length && params.has('cursor') &&
        <Link className="catalog-link" to={'/catalog?'+searchWithoutCursor(params)}>첫 페이지</Link>}
    </nav>
  </>
}

function searchWithoutCursor(params){
  const first=new URLSearchParams(params)
  first.delete('cursor')
  return first
}

export function Catalog(){
  const {itemId}=useParams()
  const {search,state}=useLocation()
  const [params,setParams]=useSearchParams()
  const query=new URLSearchParams(params)
  if(!query.has('limit')) query.set('limit','3')
  if(!query.has('sort')) query.set('sort','name')
  const {types,data,error,retry}=useCatalog(itemId,query.toString())
  const reduce=useReducedMotion()
  const title=useRef(null)
  useEffect(()=>{title.current?.focus()},[itemId,search])
  return <motion.main className="wrap panel catalog" initial={reduce ? false : {opacity:0}} animate={{opacity:1}} transition={{duration:0.26}}>
    {itemId && <Link className="catalog-link mb-4" to={'/catalog'+search}
      state={{selected:itemId,previous:state?.previous}}>← 목록으로</Link>}
    <h1 ref={title} tabIndex={-1}>{itemId && data ? data.name : '카탈로그'}</h1>
    <p className="my-3">가상 검수 표본입니다. 보유 자산과 환경에 저장되지 않습니다.</p>
    {!itemId && <Search key={search} types={types} params={params} onSearch={setParams}/>}
    {error && <p role="alert">{error} <button onClick={retry}>다시 조회</button></p>}
    {!data && !error && <p role="status">불러오는 중…</p>}
    {data && (itemId ? <Details item={data} types={types}/> :
      <Results key={"results"+search} data={data} types={types} params={query} search={search}/>)}
  </motion.main>
}
