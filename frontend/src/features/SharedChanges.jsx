import React from 'react'
import {kinds} from './Configuration'

const fields={
  sharing:'공유 기준',environment:'공유 환경',role:'공유 역할',neighborRole:'연결 자산 역할',
  name:'자산 이름',model:'모델',version:'버전',status:'보관 상태',
  relation:'직접 관계',task:'직접 작업',conditions:'작업 조건',participants:'참여 자산',taskOrder:'작업 순서'
}
const actions={changed:'변경',added:'추가',removed:'제거',unrecorded:'이전 미기록'}
const statuses={owned:'보유',archived:'보관'}

function Value({entry,side,names}){
  const value=entry[side]
  if(!value)return side==='before' && entry.action==='unrecorded'?'미기록':'해당 없음'
  function asset(id){
    return <span data-asset={id} title={id}>{names.get(id) || '참여 자산'} · {id.slice(0,8)}</span>
  }
  if(value.task){
    const task=value.task
    return <>
      {entry.field==='taskOrder' && value.text+'번째 · '}{task.name}
      <br/>조건 · {task.conditions.length?task.conditions.map((item,i)=><span key={i}>{i>0?' / ':''}{item}</span>):'미입력'}
      <br/>참여 · {task.assetIds.map((id,i)=><React.Fragment key={id}>{i>0?', ':''}{asset(id)}</React.Fragment>)}
    </>
  }
  if(value.relation){
    const edge=value.relation
    return <>{asset(edge.fromAssetId)} → {kinds[edge.kind]} → {asset(edge.toAssetId)}</>
  }
  if(entry.field==='status')return statuses[value.text] || '미입력'
  return value.text ?? '미입력'
}

export function SharedChanges({plan}){
  const changes=plan.sharedChanges
  if(!changes?.length)return null
  const names=new Map()
  const groups=new Map()
  for(const row of changes){
    const t=row.target
    if(t.assetId)names.set(t.assetId,t.assetName)
    if(t.neighborId)names.set(t.neighborId,t.neighborName)
    const key=[t.environmentId,t.assetId,t.neighborId].join(':')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(row)
  }
  return <section className="entry" aria-label="공유 기준 변경 내역" style={{overflowWrap:'anywhere'}}>
    <h3>공유 기준 변경 내역</h3>
    <p>저장한 비교와 현재 공유 환경을 대조했습니다.</p>
    {changes.some(x=>x.action==='unrecorded') && <p>미기록은 당시 정보가 없어 변경 여부를 판단할 수 없다는 뜻입니다.</p>}
    {[...groups].map(([key,group])=>{
      const t=group[0].target
      return <section key={key} data-environment={t.environmentId} data-anchor={t.assetId} data-peer={t.neighborId}>
        {t.environmentId && <>
          <h4 title={t.environmentId}>{t.environmentName} · {t.environmentId.slice(0,8)}</h4>
          <p title={t.assetId}>공유 자산 · {t.assetName} · {t.assetId.slice(0,8)}
            {t.neighborId && <><br/><span title={t.neighborId}>직접 연결 · {t.neighborName} · {t.neighborId.slice(0,8)}</span></>}</p>
        </>}
        {group.map((row,i)=><div key={i} className="note-line" data-field={row.field}>
          <strong>{fields[row.field]} · {actions[row.action]}</strong>
          {row.field==='sharing'?<p>미기록 · 당시 공유 작업과 관계의 상세 정보가 없습니다.</p>:
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 16rem),1fr))',gap:'0.5rem'}}>
            {['before','after'].map(side=><div key={side} data-side={side}>
              <span className="help-line">{side==='before'?'저장 당시':'현재'}</span>
              <div><Value entry={row} side={side} names={names}/></div>
            </div>)}
          </div>}
        </div>)}
      </section>
    })}
  </section>
}
