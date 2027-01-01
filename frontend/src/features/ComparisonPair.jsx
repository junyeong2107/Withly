import React,{useSyncExternalStore} from 'react'
import {dateLabel,human,titleOf} from '../shared/ui'
import {FindingBody,Findings,CostAmount,CostDetails,CostRows} from './Analysis'
import {analysisLabels} from './analysisLabels'
import {pairedTools,requirements} from './comparisonPairs'

const money=value=>BigInt(value).toLocaleString('ko-KR')+'원'

export function compositionLabels(tools){
  const unique=new Map(tools.map(asset=>[asset.id+' · '+asset.role,asset]))
  return analysisLabels([...unique.values()].map(asset=>({asset,role:asset.role})))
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

function ToolInfo({t,tools,heading}){
  return <>
    <strong>{heading || titleOf(t,tools)} · {human(t.role)}</strong>
    {!!t.shared.length && <p>함께 쓰는 환경 · {t.shared.length}곳</p>}
    <p>{t.model || '모델 미입력'} · {t.version || '버전 미입력'}</p>
    {!t.charges.length && <p>확인한 비용 없음 · 무료 여부를 확인하세요.</p>}
    {t.charges.map((c,i)=><p key={i}>
      {human(c.paymentKey)} · {c.source.rights} · {dateLabel(c.source.checkedOn) || '확인일 미입력'}
      {c.kind==='usage' && ' · '+(c.quantity || '사용량 미확인')+' '+(c.unit || '단위 미확인')}
    </p>)}
  </>
}

function Direct({report,labels}){
  return report.directImpacts.map((v,i)=><p key={i}>{labels.finding(v)}</p>)
}

function view(title,report,baseline){
  // Retained contracts use the original identity. Only findings use the removal marker.
  const active=new Set(report.tools.map(t=>t.id))
  const retained=baseline.filter(t=>!active.has(t.id))
  const removed=retained.map(t=>({...t,name:t.name+' (제거)'}))
  const labels=compositionLabels([...report.tools,...removed])
  const costLabels=compositionLabels([...report.tools,...retained])
  return {title,report,labels,costLabels}
}

function Side({title,report,period,labels,costLabels}){
  return <section className="comparison-side">
    <h3>{title}</h3>
    <CostRows cost={report.cost} labels={costLabels} net={period.deductRecovery}/>
    <details open>
      <summary>구성과 역할 · {report.tools.length}개</summary>
      {!report.tools.length && <p>남은 연결이 없습니다.</p>}
      {report.tools.map(t=><div className="note-line" key={t.id}>
        <ToolInfo t={t} tools={report.tools}/>
      </div>)}
    </details>
    <Findings title="관계별 호환성" rows={report.compatibility} assets={report.tools} finding={labels.finding}/>
    <Findings title="필수 작업" rows={report.tasks} assets={report.tools} finding={labels.finding}/>
    <details><summary>직접 영향</summary>
      <Direct report={report} labels={labels}/>
    </details>
  </section>
}

const query=window.matchMedia('(max-width: 760px)')
function subscribe(listener){
  query.addEventListener('change',listener)
  return ()=>query.removeEventListener('change',listener)
}
const isNarrow=()=>query.matches

function Both({sides,children,kind}){
  return <div className="both" data-pair={kind}>
    {sides.map((side,index)=><div key={side.title}>
      <strong className="plan-caption">{side.title}</strong>
      {children(side,index)}
    </div>)}
  </div>
}

const actions={remove:'제거',replace:'교체',update:'업데이트',add:'추가',same:'유지',unmatched:'대응 확인 필요'}
function Configuration({sides,pairs}){
  const assets=new Map()
  for(const {before,after} of pairs){
    for(const t of [before,after]) if(t) assets.set(t.id,t)
  }
  const identities=[...assets.values()]
  return <details className="compare-config" open>
    <summary>구성과 역할 · {pairs.length}개 항목</summary>
    {!pairs.length && <p>분석할 구성이 없습니다.</p>}
    {pairs.map(({kind,before,after})=><section className="paired-item" key={before?.id || after?.id}>
      <h4>{actions[kind]} · {human(before?.role || after?.role)}</h4>
      <Both sides={sides} kind={kind}>{({report},index)=>{
        const asset=index?after:before
        if(!asset)return <p>{kind==='add'?'추가 전 · 해당 없음':kind==='remove'?'이 환경에서 제거':'연결 정보 미확인'}</p>
        return <ToolInfo t={asset} tools={report.tools} heading={titleOf(asset,identities)}/>
      }}</Both>
    </section>)}
  </details>
}

function Requirements({sides,pairs,result,field,title}){
  const groups=requirements(result,pairs,field)
  return <section className="criteria">
    <h3>{title}</h3>
    {!groups.length && <p>분석할 항목이 없습니다.</p>}
    {groups.map(({source,rows},index)=><div className="paired-item" key={index}>
      {source?.name && <h4>{human(source.name)}</h4>}
      {source?.conditions?.length>0 && <p>{source.conditions.map(human).join(' · ')}</p>}
      <Both sides={sides} kind={field}>{({report,labels},i)=>rows[i]
        ? <FindingBody row={rows[i]} assets={report.tools} finding={labels.finding}/>
        : <p>대응 판정 미확인</p>}
      </Both>
    </div>)}
  </section>
}

function Impacts({sides,pairs}){
  const shared=pairs.filter(({before,after})=>before?.shared.length || after?.shared.length)
  return <details className="compare-impacts">
    <summary>직접 영향과 공유 환경 · 공유 자산 {shared.length}개</summary>
    <h4>이 환경의 연결 및 변경 내역</h4>
    {sides.map(side=><section key={side.title}>
      <h4>{side.title}</h4>
      <Direct {...side}/>
    </section>)}
    <h4>함께 쓰는 환경의 확인 범위</h4>
    {!shared.length && <p>기록에 연결된 공유 환경이 없습니다.</p>}
    {shared.map(({before,after,kind})=><div className="paired-item" key={before?.id || after.id}>
      <strong>{actions[kind]} · {titleOf(before || after,before?sides[0].report.tools:sides[1].report.tools)}</strong>
      {before?.shared.map((line,i)=><p key={i}>기존 연결 · {human(line)}</p>)}
      {kind==='replace' || kind==='remove'?<p>이 환경의 연결만 변경합니다. 다른 환경의 기존 연결은 유지됩니다.</p>:
        kind==='update'?<p>자산 자체를 변경할 때 함께 쓰는 환경의 작업을 확인하세요.</p>:null}
      {(kind==='replace' || kind==='add') && after?.shared.map((line,i)=><p key={i}>변경 후보 · {human(line)}</p>)}
    </div>)}
  </details>
}

export function ComparisonPair({result}){
  const narrow=useSyncExternalStore(subscribe,isNarrow)
  const sides=[view('유지안',result.baseline,result.baseline.tools),view('변경안',result.proposed,result.baseline.tools)]
  const net=result.period.deductRecovery
  if(!narrow)return <>
    <CostDifference result={result}/>
    <div className="comparison-pair">
      {sides.map(side=><Side key={side.title} {...side} period={result.period}/>)}
    </div>
  </>
  const pairs=pairedTools(result)
  return <div className="comparison-pair compact-comparison">
    <Both sides={sides} kind="cost">{({report})=><CostAmount cost={report.cost} net={net}/>}</Both>
    <CostDifference result={result}/>
    {sides.some(s=>s.report.cost.status==='partial') && <p className="help-line">미확인 결제는 부분 합계에 포함되지 않습니다.</p>}
    <details className="compare-payments">
      <summary>결제 내역과 확인할 비용</summary>
      {sides.map(({title,report,costLabels})=><section key={title}>
        <h3>{title}</h3>
        <CostDetails cost={report.cost} labels={costLabels} net={net}/>
      </section>)}
    </details>
    <Configuration sides={sides} pairs={pairs}/>
    <Requirements sides={sides} pairs={pairs} result={result} field="compatibility" title="관계별 호환성"/>
    <Requirements sides={sides} pairs={pairs} result={result} field="tasks" title="필수 작업"/>
    <Impacts sides={sides} pairs={pairs}/>
  </div>
}
