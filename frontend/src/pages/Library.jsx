import {titleOf,human} from '../shared/ui'
import React, {useState} from 'react'
import {motion, useReducedMotion} from 'motion/react'
import {Link, useSearchParams} from 'react-router'
import {useLibrary} from '../features/library'
import {AssetEditor, AssetDetail} from '../features/AssetEditor'
import {Entry, Room, types} from '../features/Forms'
import {Pixel} from '../shared/Pixel'

export function Home(){
  return <main className="forest">
    <section className="hero">
      <div className="wrap">
        <h1>흩어진 도구를 모아<br/><em>나만의 환경으로</em></h1>
        <p>기기와 소프트웨어, AI 도구와 디지털 서비스를<br/>내가 하려는 일에 맞춰 함께 구성해요.</p>
        <Link className="primary" to="/catalog"><Pixel name="catalog"/>카탈로그 둘러보기</Link>
      </div>
    </section>
    <section className="wrap paths" aria-label="시작 방법">
      <Link to="/assets"><Pixel name="assets"/><div><strong>보유 자산부터</strong><p>쓰고 있는 도구와 역할 보기</p></div></Link>
      <Link to="/environments?new=1"><Pixel name="leaf"/><div><strong>목적 정하기</strong><p>하고 싶은 일로 환경 만들기</p></div></Link>
      <Link to="/environments?review=1"><Pixel name="review"/><div><strong>변경 검토</strong><p>공유 관계를 보고 변경 계획 세우기</p></div></Link>
    </section>
  </main>
}

function Collection({title,children}){
  const {busy,error,ready,refresh} = useLibrary()
  return <main className="wrap panel">
    <div className="bar"><h1>{title}</h1><button disabled={busy} onClick={refresh}>새로고침</button></div>
    {busy && <p role="status">처리 중…</p>}
    {error && <p role="alert">{error} <button disabled={busy} onClick={refresh}>다시 조회</button></p>}
    {ready && children}
  </main>
}

export function Assets(){
  const {assets,environments} = useLibrary()
  const [filter,setFilter] = useState('')
  const [query,setQuery] = useState('')
  const rows=assets.filter(a=>(!filter || a.type===filter) && a.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <Collection title="내 자산">
    <div className="split">
      <section>
        <p className="help-line">이미 쓰는 제품과 서비스를 등록하세요. 여러 환경에서 같은 자산을 연결해 쓸 수 있습니다.</p>
        <AssetEditor onDone={()=>{setFilter('');setQuery('')}}/>
        <p><Link to="/catalog">카탈로그에서 찾아보기</Link></p>
      </section>
      <section>
        <div className="filters">
          <input type="search" aria-label="자산 검색" placeholder="자산 이름 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label="보유 유형" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="">전체 유형</option>
            {Object.entries(types).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select>
        </div>
        {!assets.length ? <p className="empty">등록한 자산이 없습니다.</p> : !rows.length && <p className="empty">일치하는 자산이 없습니다.</p>}
        <p className="help-line" role="status">조건에 맞는 자산 {rows.length}개</p>
        {rows.map(asset => {
          const links=environments.flatMap(room=>room.assets.filter(link=>link.assetId===asset.id).map(link=>({room,role:link.role})))
          return <article className="edge" key={asset.id} aria-label={titleOf(asset,assets)}>
            <Pixel name={asset.type}/>
            <div><small>{types[asset.type]} · {links.length>1?'공유 중 · ':''}환경 {links.length}개</small>
              <h2>{titleOf(asset,assets)}</h2>
              <AssetDetail asset={asset} links={links}/>
              {links.map(({room,role})=><Link key={room.id} to={'/environments?room='+room.id}>{titleOf(room,environments,'환경')} · {human(role)}</Link>)}
              {asset.status!=='archived' && !links.length && <Link to="/environments">연결할 환경 선택</Link>}
            </div>
          </article>
        })}
      </section>
    </div>
  </Collection>
}

export function Environments(){
  const {environments,assets} = useLibrary()
  const [params,setParams] = useSearchParams()
  const active=environments.find(room=>room.id===params.get('room')) || environments[0]
  const reduce=useReducedMotion()
  const review=params.has('review')
  function select(id){
    setParams(review ? {room:id,review:'1'} : {room:id})
  }
  return <Collection title="내 환경">
    <div className="split">
      <section>
        <p className="help-line">목적을 고른 뒤 필요한 자산을 연결하고 역할을 정하세요.</p>
        <Entry path="environments" action="환경 만들기" open={params.has('new')}
          onClose={()=>{if(params.has('new')) setParams({},{replace:true})}}>
          <label>목적<input name="purpose" placeholder="예) 집에서 영상 편집하기" required maxLength={120}/></label>
          <label>환경 이름<input name="name" required maxLength={100}/></label>
        </Entry>
        {active && <>
          <div className="rail">{environments.map(room=>
            <button key={room.id} aria-pressed={active.id===room.id} onClick={()=>select(room.id)}>
              {active.id===room.id && <motion.i layoutId={reduce ? undefined : 'room-marker'}
                transition={{duration:0.19,ease:'easeOut'}}/>}
              <Pixel name="leaf"/>{titleOf(room,environments,'환경')}<span>{room.assets.length}개</span>
            </button>)}</div>
          <label className="picker">환경 선택<select value={active.id} onChange={e=>select(e.target.value)}>
            {environments.map(room=><option key={room.id} value={room.id}>{titleOf(room,environments,'환경')} ({room.assets.length})</option>)}
          </select></label>
        </>}
      </section>
      {active ? <section className="workspace">
        <Link to={review?'?room='+active.id:'?room='+active.id+'&review=1'}>{review?'구성으로':'변경 전 연결 검토'}</Link>
        <Link className="primary" to={'/environments/'+active.id+'/plans'}>변경 계획</Link>
        <p className="help-line">{review?'여러 환경에서 함께 쓰는 자산과 역할을 살펴본 뒤 변경 계획을 만드세요.':'변경 계획에서 후보와 예상 비용을 검토할 수 있습니다. 실제 환경은 유지됩니다.'}</p>
        <Room key={active.id+':'+active.revision+':'+review} room={active} rooms={environments} assets={assets} review={review}/>
      </section> : <section className="scene"><h2>생성한 환경이 없습니다.</h2><p>환경 만들기에서 도구를 함께 쓸 목적을 적어 보세요.</p></section>}
    </div>
  </Collection>
}
