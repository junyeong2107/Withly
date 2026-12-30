import {titleOf,productTypes,human} from '../shared/ui'
import React, {useEffect, useState} from 'react'
import {send} from '../shared/api'
import {Analysis} from './Analysis'
import {kinds} from './Configuration'

function SavedState({data}){
  const {environment,references}=data
  const byId=new Map(references.map(row=>[row.asset.id,row]))
  function label(id){
    const ref=byId.get(id)
    return ref ? titleOf(ref.asset,references.map(r=>r.asset))+' · '+ref.role : '미확인'
  }
  return <>
    <h3>{titleOf(environment,[],'환경')}</h3>
    <p>목적 · {human(environment.purpose)}</p>
    <p className="help-line">다른 환경과 함께 쓰는 자산 {references.filter(r=>r.shared.length).length}개 · 보관 중 {references.filter(r=>r.asset.status==='archived').length}개</p>
    <h3>구성 자산 · {references.length}</h3>
    {!references.length && <p>연결된 자산이 없는 빈 환경입니다.</p>}
    {references.map(({asset,role,shared})=><section key={asset.id} className="inventory-line">
      <small>{productTypes[asset.type]}</small><strong>{titleOf(asset,references.map(r=>r.asset))}</strong>
      <p>이 환경의 역할 · {human(role)}</p>
      <dl className="evidence">
        {(asset.type==='physical'||asset.model) && <><dt>모델</dt><dd>{asset.model || '미입력'}</dd></>}
        {(asset.type!=='physical'||asset.version) && <><dt>버전</dt><dd>{asset.version || '미입력'}</dd></>}
        <dt>보유 상태</dt><dd>{asset.possession || '미입력'}</dd>
        <dt>보관 상태</dt><dd>{asset.status==='archived'?'보관됨':'보관 안 함'}</dd>
        {(asset.type!=='physical'||asset.subscription!=null) && <><dt>구독 여부</dt><dd>{asset.subscription==null?'미확인':asset.subscription?'구독 중':'구독 안 함'}</dd></>}
      </dl>
      <p>{shared.length?'함께 쓰는 환경 · '+shared.length:'이 환경에서만 사용'}</p>
      {shared.map(other=><p key={other.environmentId}>{titleOf(other,shared.map(a=>({...a,id:a.environmentId})),'환경')} · {human(other.role)}</p>)}
    </section>)}
    <h3>필수 작업</h3>
    {!environment.tasks.length && <p>등록된 필수 작업이 없습니다.</p>}
    {environment.tasks.map((task,i)=><div className="note-line" key={i}>
      <strong>{human(task.name)}</strong>
      <p>조건 · {task.conditions.join(' / ') || '미확인'}</p>
      <p>사용 자산 · {task.assetIds.map(label).join(', ') || '미연결'}</p>
    </div>)}
    <h3>자산 간 관계</h3>
    {!environment.relations.length && <p>설정한 관계가 없습니다.</p>}
    {environment.relations.map((r,i)=><p key={i}>
      출발 {label(r.fromAssetId)} · {kinds[r.kind]} · 대상 {label(r.toAssetId)}
    </p>)}
  </>
}

export function CurrentState({room,editing}){
  const [open,setOpen]=useState(false)
  const [attempt,setAttempt]=useState(0)
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if (!open) return
    const controller=new AbortController()
    const {signal}=controller
    send('environments/'+room.id+'?view=current',{signal,cache:'no-store'})
      .then(async response=>{
        const data=await response.json()
        if(!signal.aborted) setResult({room,attempt,data,base:response.headers.get('Analysis-Base')})
      })
      .catch(()=>{if(!signal.aborted) setResult({room,attempt,error:true})})
    return ()=>controller.abort()
  },[room,open,attempt])
  const latest=result?.room===room && result.attempt===attempt ? result : null
  return <>
    <button aria-expanded={open} onClick={()=>{setResult(null);setOpen(!open)}}>
      {open?'현재 상태 닫기':'현재 상태 보기'}
    </button>
    {open && <section aria-label="현재 저장 상태" className="snapshot">
      <p>저장된 구성 기준 · {editing?'편집 중인 값은 저장 후 반영됩니다.':'공유 자산의 최신 정보는 다시 조회하세요.'}</p>
      {!latest && <p role="status">현재 상태 조회 중…</p>}
      {latest?.error && <p role="alert">현재 상태를 확인하지 못했습니다.</p>}
      {latest?.data && <>
        <SavedState data={latest.data}/>
        <Analysis data={latest.data} base={latest.base} editing={editing}/>
      </>}
      {latest && <button onClick={()=>setAttempt(attempt+1)}>현재 상태 다시 조회</button>}
    </section>}
  </>
}
