import {titleOf,dateLabel,money,human} from '../shared/ui'
import React, {useEffect, useState} from 'react'
import {send} from '../shared/api'
import {Proofs,chargeLabels,sourceLabels,outcomes} from './AnalysisInputs'

const rowLabels={history:'시작 전',included:'산입',duplicate:'중복 제외',recovery:'예상 회수 · 별도',suspended:'통화 확인',unknown:'미확인',fixture:'가상 검수 제외',conflict:'입력 충돌'}

function Provenance({source}){
  return <p>{[sourceLabels[source.kind],dateLabel(source.checkedOn) || '확인일 미입력',source.edition,source.region,source.rights,source.url]
    .filter(Boolean).join(' · ')}</p>
}

function Findings({title,rows,assets}){
  return <section>
    <h3>{title}</h3>
    {!rows.length && <p>분석할 항목이 없습니다.</p>}
    {rows.map((row,i)=><div className="note-line" key={i}>
      <strong><span className="verdict">{human(row.status)}</span>  {human(row.target)}</strong>
      <p>{human(row.reason) || '판정 사유 미확인'}</p>
      {row.nextCheck && <p>추가 확인 · {human(row.nextCheck)}</p>}
      {row.evidence?.length>0 && <details>
        <summary>입력 근거 · {row.evidence.length}</summary>
        {row.evidence.map((proof,j)=><div key={j}>
          <p>{human(proof.requirement)} · {outcomes[proof.outcome]} · {proof.note}</p>
          {Object.entries(proof.coverage || {}).map(([id,scope])=>
            <p key={id}>{titleOf(assets.find(a=>a.id===id),assets)} · {scope.model || '모델 미확인'} · {scope.versions || '버전 범위 미확인'}</p>)}
          <Provenance source={proof.source}/>
        </div>)}
      </details>}
    </div>)}
  </section>
}

async function fetchResult(path,base,signal){
  const response=await send(path,{signal,cache:'no-store'})
  if(!base || response.headers.get('Analysis-Base')!==base) throw new Error('changed')
  return response
}

async function findings(path,base,signal){
  const result=[]
  let cursor=''
  do {
    const params=new URLSearchParams({limit:'100'})
    if(cursor) params.set('cursor',cursor)
    const response=await fetchResult(path+'?'+params,base,signal)
    result.push(...await response.json())
    cursor=response.headers.get('Next-Cursor')
  } while(cursor)
  return result
}

function CostRows({cost}){
  return <>
    {cost.status==='partial' && <p className="help-line">미확인 결제가 있어 전체 비용을 확정할 수 없습니다. 아래 합계에는 확인된 금액만 들어갑니다.</p>}
    <h4>{cost.status==='complete'?'기간 비용':cost.status==='partial'?'확인 가능한 부분 합계':'통화 혼합 · 합계 보류'}</h4>
    <strong>{cost.status==='suspended'?'확인한 원화 항목 ':''}
      {BigInt(cost.roundedKRW).toLocaleString('ko-KR')}원</strong>
    {!!cost.missing.length && <ul>{cost.missing.map(item=><li key={item}>{human(item)}</li>)}</ul>}
    <details><summary>결제 회차와 제외 내역 · {cost.rows.length}</summary>
      {!cost.rows.length && <p>조회 기간에 해당하는 결제 내역이 없습니다.</p>}
      {cost.rows.map((row,i)=><div className="note-line" key={i}>
        <strong>{human(row.paymentKey)} · {rowLabels[row.category] || '확인 필요'}</strong>
        <p>{human(row.asset.split(' · ').slice(0,-1).join(' · '))} · {chargeLabels[row.kind]}</p>
        <p>{dateLabel(row.due) || '결제일 미확인'} · {money(row.amount,row.currency)}</p>
        <Provenance source={row.source}/>
      </div>)}
    </details>
  </>
}

function PeriodCost({path,base}){
  const [range,setRange]=useState('')
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if(!range) return
    const controller=new AbortController()
    const {signal}=controller
    fetchResult(path+'/costs?'+range,base,signal).then(r=>r.json())
      .then(data=>{if(!signal.aborted) setResult({data})})
      .catch(e=>{if(!signal.aborted) setResult({error:e.message==='changed'?'구성이 바뀌었습니다. 현재 상태를 다시 조회하세요.':'비용 조회 실패 · 날짜를 확인하세요.'})})
    return ()=>controller.abort()
  },[path,range,base])
  function submit(event){
    event.preventDefault()
    const params=new URLSearchParams(new FormData(event.currentTarget))
    if(params.get('start')>=params.get('endExclusive')){
      setResult({error:'종료일은 시작일 뒤로 선택하세요.'})
      return
    }
    setResult(null)
    setRange(new URLSearchParams(params))
  }
  return <>
    <h3>기간 비용 · 원화</h3>
    <p>저장한 결제 정보와 확인된 예정일을 기준으로 조회합니다. 후보 비용은 포함되지 않습니다.</p>
    <p>내 자산의 상세에서 비용을 저장하세요. 입력한 회수액과 이전 지출은 별도로 표시됩니다.</p>
    <form className="entry analysis" onSubmit={submit} onChange={()=>{setRange('');setResult(null)}}>
      <fieldset>
        <label>시작일 포함<input type="date" name="start" required/></label>
        <label>종료일 제외<input type="date" name="endExclusive" required/></label>
        <button className="primary">기간 비용 조회</button>
      </fieldset>
    </form>
    {range && !result && <p role="status">비용 확인 중…</p>}
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.data && <CostRows cost={result.data}/>}
  </>
}

export function Analysis({data,base,editing}){
  const [open,setOpen]=useState(false)
  const [result,setResult]=useState(null)
  const path='environments/'+data.environment.id
  useEffect(()=>{
    if(!open) return
    const controller=new AbortController()
    const {signal}=controller
    Promise.all(['compatibility','fulfillment'].map(name=>findings(path+'/'+name,base,signal)))
      .then(([edges,items])=>{if(!signal.aborted) setResult({edges,items})})
      .catch(e=>{if(!signal.aborted) setResult({error:e.message==='changed'?'저장 기준 변경 · 현재 상태를 다시 조회하세요.':'분석에 실패했습니다. 현재 상태를 다시 조회하세요.'})})
    return ()=>controller.abort()
  },[open,base,path])
  return <section className="analysis" aria-label="현재 환경 분석">
    <button aria-expanded={open} onClick={()=>{setResult(null);setOpen(!open)}}>
      {open?'분석 닫기':'현재 환경 분석'}
    </button>
    {open && <>
      <p>저장된 자산과 연결만 반영합니다. 지원 범위와 실제 실행 기록은 따로 확인하세요.</p>
      {!result && <p role="status">근거를 확인하는 중…</p>}
      {result?.error && <p role="alert">{result.error}</p>}
      {result?.items && <>
        <p className="help-line">공식 자료는 지원 범위를 알려 줍니다. 실제 실행이나 성능은 사용 기록을 함께 확인하세요.</p>
        <Findings assets={data.references.map(r=>r.asset)} title="관계별 호환성" rows={result.edges}/>
        <Findings assets={data.references.map(r=>r.asset)} title="필수 작업" rows={result.items.filter(item=>item.category==='task')}/>
        <Findings assets={data.references.map(r=>r.asset)} title="직접 영향 범위" rows={result.items.filter(item=>item.category==='impact')}/>
        <PeriodCost path={path} base={base}/>
        {!editing && <Proofs data={data}/>}
      </>}
    </>}
  </section>
}
