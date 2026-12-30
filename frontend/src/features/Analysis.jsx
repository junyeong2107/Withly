import React, {useEffect, useState} from 'react'
import {send} from '../shared/api'
import {Proofs,chargeLabels,sourceLabels,outcomes} from './AnalysisInputs'

const rowLabels={history:'시작 전',included:'산입',duplicate:'중복 제외',recovery:'예상 회수 · 별도',suspended:'통화 확인',unknown:'미확인',fixture:'가상 검수 제외',conflict:'입력 충돌'}

function Provenance({source}){
  return <p>{[sourceLabels[source.kind],source.checkedOn || '확인일 미입력',source.edition,source.region,source.rights,source.url]
    .filter(Boolean).join(' · ')}</p>
}

function Findings({title,rows}){
  return <section>
    <h3>{title} · {rows.length}</h3>
    {rows.map((row,i)=><div className="detail" key={i}>
      <strong>{row.status} · {row.target}</strong>
      <p>{row.reason}</p>
      {row.nextCheck && <p>추가 확인 · {row.nextCheck}</p>}
      {row.evidence?.length>0 && <details>
        <summary>입력 근거 · {row.evidence.length}</summary>
        {row.evidence.map((proof,j)=><div key={j}>
          <p>{proof.requirement} · {outcomes[proof.outcome]} · {proof.note} · 규칙 {proof.ruleVersion}</p>
          {Object.entries(proof.coverage || {}).map(([id,scope])=>
            <p key={id}>{id.slice(0,6)} · {scope.model || '모델 미확인'} · {scope.versions || '버전 범위 미확인'}</p>)}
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
    <h4>{cost.status==='complete'?'기간 비용':cost.status==='partial'?'확인 가능한 부분 합계':'통화 혼합 · 합계 보류'}</h4>
    <strong>{cost.status==='suspended'?'확인한 원화 항목 ':''}
      {BigInt(cost.roundedKRW).toLocaleString('ko-KR')}원</strong>
    {!!cost.missing.length && <ul>{cost.missing.map(item=><li key={item}>{item}</li>)}</ul>}
    <details><summary>결제 회차와 제외 내역 · {cost.rows.length}</summary>
      {cost.rows.map((row,i)=><div className="detail" key={i}>
        <strong>{row.paymentKey} · {rowLabels[row.category]}</strong>
        <p>{row.asset.split(' · ').slice(0,-1).join(' · ')} · {chargeLabels[row.kind]}</p>
        <p>{row.due || '결제일 미확인'} · {row.amount==null?'금액 미확인':row.amount+' '+row.currency}</p>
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
        <Findings title="관계별 호환성" rows={result.edges}/>
        <Findings title="필수 작업" rows={result.items.filter(item=>item.category==='task')}/>
        <Findings title="직접 영향 범위" rows={result.items.filter(item=>item.category==='impact')}/>
        {!editing && <Proofs data={data}/>}
        <PeriodCost path={path} base={base}/>
      </>}
    </>}
  </section>
}
