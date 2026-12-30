import React, {useEffect, useState} from 'react'
import {send} from '../shared/api'
import {Analysis} from './Analysis'
import {kinds} from './Configuration'

function SavedState({data}){
  const {environment,references}=data
  const byId=new Map(references.map(row=>[row.asset.id,row]))
  function label(id){
    const ref=byId.get(id)
    return ref ? ref.asset.name+' · '+ref.role+' · '+id.slice(0,6) : '미확인'
  }
  return <>
    <h3>{environment.name} · 환경 revision {environment.revision}</h3>
    <p>목적 · {environment.purpose}</p>
    <h3>구성 자산 · {references.length}</h3>
    {!references.length && <p>연결된 자산이 없는 빈 환경입니다.</p>}
    {references.map(({asset,role,shared})=><section key={asset.id} className="detail">
      <strong>{asset.name} · {asset.id.slice(0,6)}</strong>
      <p>자산 revision {asset.revision}</p>
      <p>이 환경의 역할 · {role}</p>
      <dl className="evidence">
        <dt>모델</dt><dd>{asset.model || '미입력'}</dd>
        <dt>버전</dt><dd>{asset.version || '미입력'}</dd>
        <dt>보유 상태</dt><dd>{asset.possession || '미입력'}</dd>
        <dt>보관 상태</dt><dd>{asset.status==='archived'?'보관됨':'보관 안 함'}</dd>
        <dt>구독 여부</dt><dd>{asset.subscription==null?'미확인':asset.subscription?'구독 중':'구독 안 함'}</dd>
      </dl>
      <p>함께 쓰는 환경 · {shared.length}</p>
      {shared.map(other=><p key={other.environmentId}>{other.name} · {other.role}</p>)}
    </section>)}
    <h3>필수 작업 · {environment.tasks.length}</h3>
    {environment.tasks.map((task,i)=><div className="detail" key={i}>
      <strong>{task.name}</strong>
      <p>조건 · {task.conditions.join(' / ') || '미확인'}</p>
      <p>사용 자산 · {task.assetIds.map(label).join(', ') || '미연결'}</p>
    </div>)}
    <h3>방향 관계 · {environment.relations.length}</h3>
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
    {open && <section aria-label="현재 저장 상태" className="detail">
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
