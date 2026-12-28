import React from 'react'
import {Link} from 'react-router'
import {motion, useReducedMotion} from 'motion/react'
import {useLibrary} from '../features/library'
import {Entry, Room} from '../features/Forms'

export function Home(){
  return <main className="forest">
    <h1><span>책을</span><i aria-hidden="true"/><span>읽는 시간</span></h1>
    <section><p>보유한 도구와 구독을 어디서부터 살펴볼까요?</p>
      <div className="row justify-center mt-4">
        <Link to="/assets">보유 자산부터</Link><Link to="/environments">목적 정하기</Link>
        <button disabled>변경 검토 · 예정</button>
      </div>
    </section>
  </main>
}

function Collection({title,children}){
  const {busy,error,ready,refresh} = useLibrary()
  const reduce = useReducedMotion()
  return <motion.main initial={reduce ? false : {opacity:0}} animate={{opacity:1}} transition={{duration:0.26}}>
    <div className="row justify-between"><h1>{title}</h1><button disabled={busy} onClick={refresh}>새로고침</button></div>
    {busy && <p role="status">처리 중…</p>}
    {error && <p role="alert">{error} <button onClick={refresh}>다시 조회</button></p>}
    {ready && <fieldset disabled={busy}>{children}</fieldset>}
  </motion.main>
}

const types = {physical:'실물',software:'소프트웨어',service:'서비스',ai:'AI'}

export function Assets(){
  const {assets,environments} = useLibrary()
  return <Collection title="내 자산">
    <Entry path="assets" action="자산 등록">
      <label>자산 이름<input required name="name" maxLength={100}/></label>
      <label>유형<select name="type">{Object.entries(types).map(([value,text]) =>
        <option key={value} value={value}>{text}</option>)}</select></label>
    </Entry>
    {!assets.length && <p>등록한 자산이 없습니다.</p>}
    {assets.map(asset => <article key={asset.id}>
      <h2>{asset.name}</h2><p>{types[asset.type]} · 보유</p>
      {environments.map(room => {
        const link = room.assets.find(row => row.assetId === asset.id)
        return link && <p key={room.id}>{room.name} · {link.role}</p>
      })}
    </article>)}
    <Link className="underline" to="/environments">환경 만들기 →</Link>
  </Collection>
}

export function Environments(){
  const {environments,assets} = useLibrary()
  return <Collection title="내 환경">
    <Entry path="environments" action="환경 만들기">
      <label>목적<input name="purpose" required maxLength={120}/></label>
      <label>환경 이름<input name="name" required maxLength={100}/></label>
    </Entry>
    {!environments.length && <p>생성한 환경이 없습니다.</p>}
    {environments.map(room => <Room key={room.id} room={room} assets={assets}/>)}
    <Link className="underline" to="/assets">내 자산 보기 →</Link>
  </Collection>
}
