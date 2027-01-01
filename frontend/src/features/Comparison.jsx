import React,{useState} from 'react'
import {dateLabel,human,titleOf} from '../shared/ui'
import {Findings,CostRows} from './Analysis'
import {analysisLabels} from './analysisLabels'
import './comparison.css'

const validity={valid:'현재 기준과 일치',expired:'만료 · 다시 비교 필요',historical:'종료 당시 기록'}
const money=value=>BigInt(value).toLocaleString('ko-KR')+'원'

function compositionLabels(tools){
  const unique=new Map(tools.map(asset=>[asset.id+' · '+asset.role,asset]))
  return analysisLabels([...unique.values()].map(asset=>({asset,role:asset.role})))
}

function Side({title,report,period,baseline}){
  // Removed assets are still endpoints of their previous requirements.
  // Keep the original billing identity for disconnected contracts. Only
  // use the removal marker for findings, never as part of a payment key.
  const retained=baseline.filter(t=>!report.tools.some(a=>a.id===t.id))
  const removed=retained.map(t=>({...t,name:t.name+' (제거)'}))
  const labels=compositionLabels([...report.tools,...removed])
  const costLabels=compositionLabels([...report.tools,...retained])
  return <section className="comparison-side">
    <h3>{title}</h3>
    <CostRows cost={report.cost} labels={costLabels} net={period.deductRecovery}/>
    <details open>
      <summary>구성과 역할 · {report.tools.length}개</summary>
      {!report.tools.length && <p>남은 연결이 없습니다.</p>}
      {report.tools.map(t=><div className="note-line" key={t.id}>
        <strong>{titleOf(t,report.tools)} · {human(t.role)}</strong>
        {!!t.shared.length && <p>함께 쓰는 환경 · {t.shared.length}곳</p>}
        <p>{t.model || '모델 미입력'} · {t.version || '버전 미입력'}</p>
        {!t.charges.length && <p>확인한 비용 없음 · 무료 여부를 확인하세요.</p>}
        {t.charges.map((c,i)=><p key={i}>
          {human(c.paymentKey)} · {c.source.rights} · {dateLabel(c.source.checkedOn) || '확인일 미입력'}
          {c.kind==='usage' && ' · '+(c.quantity || '사용량 미확인')+' '+(c.unit || '단위 미확인')}
        </p>)}
      </div>)}
    </details>
    <Findings title="관계별 호환성" rows={report.compatibility} assets={report.tools} finding={labels.finding}/>
    <Findings title="필수 작업" rows={report.tasks} assets={report.tools} finding={labels.finding}/>
    <details><summary>직접 영향</summary>
      {report.directImpacts.map((v,i)=><p key={i}>{labels.finding(v)}</p>)}
    </details>
  </section>
}

function CostDifference({result}){
  const delta=result.deltaKRW
  const hasAmount=side=>side.cost.rows.some(r=>r.category==='included' ||
    (result.period.deductRecovery && r.category==='recovery'))
  if(delta==null) return <p role="status">전체 비용은 아직 비교할 수 없습니다. {
    result.partialDeltaKRW!=null && hasAmount(result.baseline) && hasAmount(result.proposed)
      ? '확인한 부분의 차이(유지안 − 변경안) · '+money(result.partialDeltaKRW)+'입니다. 누락된 비용에 따라 달라집니다.'
      : '확인된 금액과 합산을 보류한 항목을 각각 확인하세요.'}</p>
  const amount=BigInt(delta)
  return <p className="comparison-total">{amount===0n?'두 안의 기간 비용이 같습니다.':
    '변경안이 '+money(amount<0n?-amount:amount)+(amount<0n?' 더 듭니다.':' 덜 듭니다.')}</p>
}

export function Comparison({plan,live,path,busy,execute,onKeep,needsReview}){
  const result=plan.latestComparison
  const period=result?.period
  const [input,setInput]=useState(()=>({
    start:period?.start || '',
    endExclusive:period?.endExclusive || '',
    deductRecovery:period?.deductRecovery ?? false,
    endedPayments:period?.endedPayments ?? []
  }))
  const [pending,setPending]=useState(false)
  const [error,setError]=useState('')
  const allowed=['comparable','draft'].includes(plan.state)&&plan.changes.length>0&&plan.base.assets.length>0
  const savedPayments=new Set(period?.endedPayments)
  const selectedPayments=new Set(input.endedPayments)
  const changed=!!result && (!period || input.start!==period.start ||
    input.endExclusive!==period.endExclusive || input.deductRecovery!==(period.deductRecovery ?? false) ||
    savedPayments.size!==selectedPayments.size || [...selectedPayments].some(key=>!savedPayments.has(key)))
  const eligible=!!result?.id && plan.state==='comparable' && plan.validity==='valid' &&
    !needsReview && !changed && !pending && !busy

  function updateInput({target}){
    const {name,value,checked}=target
    if(name==='endedPayments'){
      const payments=new Set(input.endedPayments)
      if(checked) payments.add(value)
      else payments.delete(value)
      setInput({...input,endedPayments:[...payments]})
    }else{
      setInput({...input,[name]:name==='deductRecovery'?checked:value})
    }
  }
  const charges=plan.changes.flatMap(c=>{
    if(!['remove','replace'].includes(c.kind)) return []
    const tool=plan.base.assets.find(a=>a.id===c.targetId)
    const linked=live.references.find(ref=>ref.asset.id===c.targetId)
    const saved=linked?{shared:linked.shared,charges:linked.asset.charges||[]}:null
    return saved && !saved.shared.length?saved.charges.filter(r=>['monthly','yearly'].includes(r.kind))
      .map(row=>({name:tool.name,key:row.paymentKey} ) ):[]
  })
  function compare(event){
    event.preventDefault()
    const {start,endExclusive}=input
    if(!start||!endExclusive||start>=endExclusive){
      setError('종료일을 시작일 이후로 선택하세요.')
      return
    }
    setError('')
    setPending(true)
    execute(path+'/analysis',input,plan.revision).finally(()=>setPending(false))
  }
  const inputs=result?.snapshot.input.tools || []
  const proposed=result?.proposed.tools || []
  const labels=compositionLabels([...inputs,...proposed])
  const proposedLabels=compositionLabels([...proposed,...inputs
    .filter(t=>!proposed.some(a=>a.id===t.id))
    .map(t=>({...t,name:t.name+' (제거)'}))])
  const pendingAmounts=plan.changes.some(c=>c.candidate?.charges?.length || c.proposedCharges?.length)
  return <section className="comparison" aria-label="유지안과 변경안 비교">
    <h3>같은 기간으로 비교</h3>
    {allowed && <form className="entry" onSubmit={compare}>
      <fieldset disabled={busy}>
        <legend>비교할 기간 · 두 날짜 필수</legend>
        <div className="comparison-period">
          <label>시작일 포함<input name="start" type="date" required value={input.start} onChange={updateInput}/></label>
          <label>종료일 제외<input name="endExclusive" type="date" required value={input.endExclusive} onChange={updateInput}/></label>
        </div>
        <p>새 대상의 결제일은 예정 비용에서 지정하세요. 연결을 끊어도 기존 구독은 계속 계산합니다.</p>
        <p>결제 예정일로 계산합니다. 사용량은 두 안에 저장된 과금 수량을 쓰며 적용일이나 자동 해지를 가정하지 않습니다.</p>
        <label className="assumption"><input type="checkbox" name="deductRecovery" checked={input.deductRecovery} onChange={updateInput}/>예상 회수액을 두 안의 순비용에서 차감</label>
        {!!charges.length && <fieldset><legend>기간 시작 전에 종료가 확인된 결제만 선택</legend>
          {charges.map(({name,key},i)=><label key={i} className="assumption"><input type="checkbox" name="endedPayments"
            value={key} checked={selectedPayments.has(key)} onChange={updateInput}/>{human(name)} · {human(key)}</label>)}
        </fieldset>}
        <button className="primary">{result?'다시 비교하기':'비교 결과 저장'}</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {pending && <p role="status">같은 기준에서 두 안을 계산하고 있습니다.</p>}
      {changed && result && <p role="status">저장한 조건과 입력이 다릅니다. 다시 비교하기 전에는 아래 결과로 유지할 수 없습니다.</p>}
    </form>}
    {!result?<p>저장된 비교가 없습니다. 기준 자산과 변경 항목이 모두 있어야 비교할 수 있습니다.</p>:<>
      <h3>{needsReview?'최신 기준 재확인 필요 · 다시 조회하세요.':validity[plan.validity]}{plan.state==='deferred'?' · 결정 보류 중':''}</h3>
      {plan.expiryReasons.map(item=><p key={item} role="status">{item}</p>)}
      <p>{dateLabel(period.start)}부터 {dateLabel(period.endExclusive)} 전날까지 · 원화</p>
      <p>분석 시각 · {new Date(result.analyzedAt).toLocaleString('ko-KR')} · {result.ruleVersion}</p>
      <p>{period.deductRecovery?'예상 회수액 차감':'회수액 별도 표시'} · 기간 전 종료 확인 {period.endedPayments.map(human).join(', ') || '없음'}</p>
      <p>업데이트·교체 대상의 기존 검증은 후보에게 이전되지 않습니다. 지원 기간, 실행 관찰, 작업 성공과 성능 측정은 각각 따로 확인합니다.</p>
      <p>판정·비용 규칙 · 두 안 모두 동일합니다. 차이는 반올림 전 기간 금액으로 구합니다.</p>
      {pendingAmounts && <p>기존 결제와 별개로 입력한 후보 금액입니다. 날짜와 수량이 빠진 비용은 확인 전까지 합계에 넣지 않습니다.</p>}
      <details>
        <summary>분석한 작업과 후보의 근거</summary>
        {!result.snapshot.input.edges.length && <p>등록한 방향 관계가 없습니다. 기기 간 호환성은 평가하지 않았습니다.</p>}
        {!result.snapshot.input.tasks.length && <p>정의한 필수 작업이 없습니다. 작업 성공 여부는 평가하지 않았습니다.</p>}
        {result.snapshot.input.tasks.map((t,i)=><p key={i}>{human(t.name)} · {t.conditions.map(human).join(' / ') || '조건 미확인'}</p>)}
        {result.snapshot.changes.map((change,i)=>{
          const source=result.snapshot.lines[i].catalog || change.source
          const extra=change.proposedCharges || change.candidate?.charges || []
          return <div key={i} className="note-line">
            <strong>{human(result.differences[i])}</strong>
            {change.kind!=='remove' && <p>{change.existingId?'보유 자료와 예정 비용':
              change.candidate?.itemId?'카탈로그 자료와 입력 비용':'직접 입력한 정보와 비용'}</p>}
            {source && <p>{[source.rights,dateLabel(source.checkedOn),source.edition,source.region,...(source.conditions||[])].filter(Boolean).join(' · ')}</p>}
            {!!extra.length && <p>후보에 입력한 결제 · {extra.map(r=>human(r.paymentKey)).join(', ')}</p>}
          </div>
        })}
      </details>
      {result.differences.map((line,i)=><p key={i}>{human(line)}</p>)}
      <CostDifference result={result}/>
      <p>{result.canApply?'확인한 필수 조건에서 차단 항목이 없습니다.':'변경 전 해결하거나 확인할 조건이 남아 있습니다.'} 실제 적용은 실행되지 않습니다.</p>
      <div className="comparison-pair">
        <Side baseline={result.baseline.tools} period={period} title="유지안" report={result.baseline}/>
        <Side baseline={result.baseline.tools} period={period} title="변경안" report={result.proposed}/>
      </div>
      <h3>더 확인할 사항 · {result.checks.length}</h3>
      {result.checks.map((item,i)=>{
        const side=item.match(/^(유지안|변경안) · /)?.[0] || ''
        const display=side==='변경안 · '?proposedLabels:labels
        return <p key={i}>{side}{display.finding(display.explanation(item.slice(side.length)))}</p>
      })}
      {eligible && <div className="actions">
        <button className="primary" disabled={busy} onClick={onKeep}>유지안 선택</button>
        <p>현재 환경을 유지하는 결정만 기록합니다. 미확인 조건이 해결되거나 작업이 실행되지는 않습니다.</p>
      </div>}
    </>}
  </section>
}
