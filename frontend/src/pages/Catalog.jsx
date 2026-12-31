import React, {useEffect, useRef} from 'react'
import {Link, useLocation, useParams, useSearchParams} from 'react-router'
import {useCatalog} from '../features/catalog'

import {itemQuery} from '../features/catalogQuery'
import {CatalogFilters} from '../features/CatalogFilters'
import {Results} from '../features/CatalogResults'
import {Details} from '../features/CatalogDetails'

export function Catalog(){
  const {itemId}=useParams()
  const {search,state}=useLocation()
  const [params,setParams]=useSearchParams()
  const query=itemQuery(params)
  const {options,data,error,retry,status}=useCatalog(itemId,query)
  const types=options?.types || []
  const title=useRef(null)
  const filters=useRef(null)
  const origin=useRef(null)
  const selected=state?.selected || (!itemId && origin.current?.search===search ? origin.current.id : null)
  useEffect(()=>{
    if(itemId || !selected) title.current?.focus()
  },[itemId,selected])
  return <main className="wrap panel catalog">
    {itemId && <Link className="catalog-link mb-4" to={'/catalog'+search}
      state={{selected:itemId,previous:state?.previous}}>목록으로</Link>}
    <h1 ref={title} tabIndex={-1}>{itemId && data ? data.name : '카탈로그'}</h1>
    <p className="my-3">가상 검수 표본입니다. 보유 자산과 환경에 저장되지 않습니다.</p>
    {!itemId && options && <CatalogFilters restore={filters} options={options} params={params} onChange={setParams}/>}
    {error && <p role="alert">{error} {status===400 || (status===404 && !itemId)
      ? <Link to="/catalog">조건을 지우고 처음부터</Link>
      : <button onClick={retry}>다시 조회</button>}</p>}
    {(!data || !options) && !error && <p role="status">불러오는 중…</p>}
    {data && options && (itemId ? <Details item={data} types={types}/> :
      <Results selected={selected} restore={origin} key={"results"+search} data={data} types={types} params={new URLSearchParams(query)} search={search}/>)}
  </main>
}
