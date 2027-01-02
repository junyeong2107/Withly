import {Comparison} from '../features/Comparison'
import {SharedChanges} from '../features/SharedChanges'
import {productInfo} from '../shared/ProductInfo'
import {titleOf,dateLabel,money,human} from '../shared/ui'
import React,{useEffect,useState} from 'react'
import {Link,useNavigate,useParams} from 'react-router'
import {comparisonMessage,list,request} from '../shared/api.js'
import {writeLibrary} from '../features/libraryApi'
import {PlanEditor,changes} from '../features/PlanEditor'
import {kinds} from '../features/Configuration'
import {types} from '../features/Forms'

import {sourceLabels} from '../features/AnalysisInputs'
const states={kept:'유지 결정',draft:'작성 중',comparable:'비교 준비됨',deferred:'보류',stale:'재검증 필요',cancelled:'취소됨'}
const actions={keep:'유지',defer:'보류',resume:'재개',cancel:'계획 취소'}
const fields={name:'이름',type:'유형',manufacturer:'제조사',model:'모델',version:'버전',edition:'에디션',
  planName:'요금제',possession:'보유 조건',subscription:'구독',role:'역할'}

function display(row,key){
  if(!row) return '해당 없음'
  if(row[key]==null) return key==='subscription'?'미확인':'미입력'
  if(key==='type') return types[row.type] || '유형 확인 필요'
  if(key==='subscription') return row[key]?'구독':'미구독'
  if(key==='name') return titleOf(row)
  return human(row[key])
}

function Delta({data,index}){
  const change=data.changes[index]
  const {before,existing,catalog,tasks,relations}=data.lines[index]
  const update=change.kind==='update'
  const candidate=existing || change.candidate
  const after=candidate && {...(update?before:{}),...candidate,role:change.role}
  const asset=id=>titleOf(data.base.assets.find(item=>item.id===id),data.base.assets)
  return <div className="proposal-line">
    <h3>{changes[change.kind]} · {before?titleOf(before,data.base.assets):titleOf(candidate)}</h3>
    <p>변경 전 · {before?titleOf(before,data.base.assets)+' · '+before.role:'연결 없음'}</p>
    <p>변경 후 · {after?titleOf(after)+' · '+after.role:'이 환경에서만 연결 해제'}</p>
    {after && <>
      <p>{update?'동일 자산의 예정 정보':existing?'보유 후보':
        catalog?'카탈로그 · '+catalog.rights:'직접 입력 · '+(sourceLabels[change.source?.kind] || '출처 미확인')}</p>
      <dl className="evidence">
        {Object.entries(fields).map(([key,label])=>{
          const from=display(before,key),to=display(after,key)
          if(update && from===to) return null
          if(before?.[key]==null && after[key]==null && !['name','type','role'].includes(key)) return null
          return <React.Fragment key={key}><dt>{productInfo(after.type).labels[key] || label}</dt><dd>{before?from+' → ':''}{to}</dd></React.Fragment>
        })}
      </dl>
      {catalog && <p>{[dateLabel(catalog.checkedOn),catalog.region,catalog.edition,...catalog.conditions].filter(Boolean).join(' · ')}</p>}
      {change.source && <p>{[change.source.rights,change.source.url,dateLabel(change.source.checkedOn),change.source.region,
        change.source.edition].filter(Boolean).join(' · ')}</p>}
      <p>확인할 조건 · {change.conditions?.join(' / ') || '미확인'}</p>
      {!(candidate.charges?.length || change.proposedCharges?.length) && <p>예정 비용 · 미입력</p>}
      {(change.proposedCharges || candidate.charges)?.map((price,i)=><p key={i}>예정 비용 · {human(price.paymentKey)} · {money(price.amount,price.currency)}
        {' · '}{dateLabel(price.due) || '시점 미확인'} {price.quantity} {price.unit} · {price.source.rights}</p>)}
    </>}
    {!!tasks.length && <p>기준에서 사용한 작업 · {tasks.map(human).join(', ')}</p>}
    {relations.map((r,i)=><p key={i}>{asset(r.fromAssetId)} → {kinds[r.kind]} → {asset(r.toAssetId)}</p>)}
    {change.kind==='replace' && <p>새 후보에 작업·관계·호환 근거가 이전되지 않습니다.</p>}
  </div>
}

function Decide({action,submit,close,busy}){
  const defer=action==='defer'
  function send(event){
    event.preventDefault()
    const data={action}
    for(const [key,value] of new FormData(event.currentTarget)) if(value.trim()) data[key]=value.trim()
    submit(data)
  }
  return <form className="entry" onSubmit={send}>
    <fieldset disabled={busy}>
      <legend>{actions[action]}</legend>
      {action==='keep' && <p>확인한 비교를 근거로 유지 결정을 저장하고 계획을 종료합니다. 유지안이 완전히 검증됐다는 뜻은 아닙니다.</p>}
      {action==='cancel' && <p>취소한 계획은 열람할 수 있지만 재개할 수 없습니다.</p>}
      <label>결정 사유<input required={defer} name="reason" maxLength={400}/></label>
      {action!=='keep' && <label>다음 확인 사항<input required={defer} name="nextCheck" maxLength={200}/></label>}
      <div className="actions"><button className="primary">{actions[action]} 기록</button>
        <button type="button" onClick={close}>닫기</button></div>
    </fieldset>
  </form>
}

function Detail({plan,live,owned,execute,basePath,busy,needsReview}){
  const [mode,setMode]=useState('')
  const path='plans/'+plan.id
  if(needsReview && mode==='keep') setMode('')
  const locked=['cancelled','kept'].includes(plan.state)
  const canDiscard=!plan.latestComparison && plan.state==='draft' && !plan.decisions.length
  const deferred=plan.savedState==='deferred'
  const connected=Object.fromEntries(live.references.map(({asset})=>[asset.id,asset.revision]))
  const versions={...connected}
  for(const row of plan.changes){
    if(row.existingId) versions[row.existingId]=owned.find(a=>a.id===row.existingId)?.revision
  }
  function renew(){
    execute(path,{name:plan.name,changes:plan.changes,baseRevision:live.environment.revision,
      assetRevisions:versions,refreshBase:true},plan.revision)
  }
  return <>
    <Link to={basePath}>계획 목록으로</Link>
    <h2>{titleOf(plan,[],'계획')}</h2>
    <p><strong className="verdict">{states[plan.state]}</strong></p>
    {plan.state==='stale' && <p role="status">환경이나 후보 정보가 달라졌습니다. 아래에서 달라진 내용을 확인하고 기준 갱신을 검토하세요.</p>}
    {plan.state==='comparable' && !plan.latestComparison && <p className="help-line">변경 항목과 기준이 준비됐습니다. 비교 결과는 아직 없습니다.</p>}
    <p>실제 환경 · {titleOf(live.environment,[],'환경')}</p>
    {plan.differences.length>0 && <section className="entry">
      <h3>기준 변경 내역</h3>
      {plan.differences.map((d,i)=><p key={i}>{human(d.name)} · {d.fields.map(key=>fields[key] || kinds[key] || (/^[가-힣]/.test(key)?human(key):'구성 정보')).join(', ')} · {d.currentRevision==null?'연결 확인 필요':d.savedRevision==null?'새로 추가됨':'내용 변경'}</p>)}
      <p>기존 기준과 수정 중인 내용은 자동으로 대체되지 않습니다.</p>
    </section>}
    <SharedChanges plan={plan}/>
    {!mode && <Comparison needsReview={needsReview} key={plan.id+':'+plan.revision} plan={plan} live={live} path={path} busy={busy} execute={execute} onKeep={()=>setMode('keep')}/>}
    {locked && <p className="help-line">종료된 기록입니다. 다시 검토하려면 <Link to={basePath+'/new'}>별도의 계획을 만드세요</Link>.</p>}
    {!locked && !mode && <div className="actions">
      <button className="primary" disabled={busy} onClick={()=>setMode('edit')}>계획 수정</button>
      {(plan.state==='stale'||plan.state==='draft') && !!plan.changes.length &&
        <button disabled={busy} onClick={()=>setMode('refresh')}>기준 갱신 검토</button>}
      {plan.state!=='stale' && !!plan.changes.length && <button disabled={busy}
        onClick={()=>setMode(deferred?'resume':'defer')}>{deferred?'재개':'보류'}</button>}
      <button disabled={busy} onClick={()=>setMode('cancel')}>계획 취소</button>
      {canDiscard && <button disabled={busy} onClick={()=>setMode('delete')}>초안 삭제</button>}
    </div>}
    {mode==='edit' && <PlanEditor saved={plan} baseline={plan.base} owned={owned} busy={busy}
      submit={data=>execute(path,data,plan.revision)} close={()=>setMode('')}/>}
    {mode==='refresh' && <section className="entry">
      {!!plan.sharedChanges?.length && <p>위 공유 기준 변경 내역을 먼저 확인하세요. 갱신 후 다시 비교해야 유지안을 선택할 수 있습니다.</p>}
      <p>현재 환경 기준으로 구성과 보유 후보 정보를 교체합니다. 기존 결정 기록은 유지됩니다.</p>
      {live.references.map(({asset,role})=><p key={asset.id}>{titleOf(asset,owned)} · {role}</p>)}
      {plan.changes.filter(c=>c.existingId).map(c=>{
        const row=owned.find(a=>a.id===c.existingId)
        return <p key={c.existingId}>후보 · {row?titleOf(row,owned):'접근 불가'} · {row?.model || row?.version || row?.planName || '세부 정보 미입력'}</p>
      })}
      <div className="actions">
        <button className="primary" disabled={busy} onClick={renew}>현재 기준으로 갱신</button>
        <button disabled={busy} onClick={()=>setMode('')}>돌아가기</button>
      </div>
    </section>}
    {mode==='delete' && <div className="entry">
      <p>결정 기록이 없는 이 초안만 영구 삭제합니다.</p>
      <button disabled={busy} onClick={()=>execute(path,undefined,plan.revision)}>삭제 확인</button>
      <button disabled={busy} onClick={()=>setMode('')}>돌아가기</button>
    </div>}
    {actions[mode] && <Decide action={mode} busy={busy} close={()=>setMode('')}
      submit={data=>execute(path+'/decisions',mode==='keep'?{...data,comparisonId:plan.latestComparison.id}:data,plan.revision)}/>}
    <h3>가상 변경 · {plan.changes.length}</h3>
    {!plan.changes.length && <p>작성한 항목이 없습니다. {!locked && '계획을 수정해 후보를 추가할 수 있습니다.'}</p>}
    {plan.changes.map((change,i)=><Delta key={i} data={plan} index={i}/>)}
    <h3>결정 기록 · {plan.decisions.length}</h3>
    {!plan.decisions.length && <p>기록된 결정이 없습니다.</p>}
    {plan.decisions.map(entry=><div key={entry.revision} className="note-line">
      <strong>{actions[entry.action]}</strong>
      <p>{new Date(entry.recordedAt).toLocaleString('ko-KR')}</p>
      <p>이유 · {human(entry.reason) || '미입력'}</p><p>다음 확인 · {human(entry.nextCheck) || '미입력'}</p>
    </div>)}
  </>
}

export function Plans(){
  const {roomId,planId}=useParams()
  const path='/environments/'+roomId+'/plans'
  const navigate=useNavigate()
  const [key,reload]=useState(0)
  const [data,setData]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const route=path+'/'+planId
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    setError('')
    const info=planId==='new'?null:planId?request('plans/'+planId,{signal}):list(path.slice(1),{signal})
    Promise.all([request('environments/'+roomId+'?view=current',{signal}),list('assets',{signal}),info])
      .then(([live,owned,info])=>{
        if(planId && info && info.environmentId!==roomId) throw new Error('환경과 계획이 일치하지 않습니다.')
        if(!signal.aborted) setData({live,owned,info,route,key})
      }).catch(e=>{
        if(signal.aborted) return
        setData(prev=>prev?.route===route && prev.info?{...prev,needsReview:true}:prev)
        setError(e.message)
      })
    return ()=>controller.abort()
  },[key,route,path,roomId,planId])
  // A conflict belongs to the fetched snapshot. Only a successful read
  // replaces it. Keep the form mounted while retrying a failed refresh.
  const screen=data?.route===route && (data.key===key || data.needsReview || data.info?.id===planId && !!planId) ? data : null
  const refreshing=!!screen && screen.key!==key && !error
  async function execute(url,input,revision){
    if(busy || refreshing) return
    setBusy(true)
    setError('')
    setMessage('')
    try{
      const result=await writeLibrary(url,input,revision)
      if(url.endsWith('/analysis')){
        setMessage('비교 저장 완료 · 실제 환경과 결제는 유지됩니다.')
      }else{
        setMessage(result?'계획 저장 완료 · 실제 환경은 유지됩니다.':'초안 삭제 완료')
        navigate(result?path+'/'+result.id:path,{replace:true})
      }
      // Keep the saved evidence until the following GET has confirmed the new plan.
      if(planId && (input?.refreshBase || url.endsWith('/analysis')))
        setData(prev=>prev?.route===route?{...prev,needsReview:true}:prev)
      reload(value=>value+1)
    }catch(e){
      const reviewing=url.endsWith('/analysis') || (url.endsWith('/decisions') && input?.action==='keep')
      if(input?.refreshBase || e.status===409 && (e.code==='STALE_BASE' || (reviewing && e.code==='INVALID_STATE'))){
        setData(current=>current===screen?{...current,needsReview:true}:current)
      }
      setError(url.endsWith('/analysis')?comparisonMessage(e):
        e.status===409?e.message+' 변경된 내용을 다시 확인하세요.':e.message)
    }finally{setBusy(false)}
  }
  const room=screen?.live.environment
  return <main className="wrap panel plans">
    <Link to={'/environments?room='+roomId}>내 환경으로</Link>
    <div className="bar"><h1>변경 계획</h1>
      <button disabled={busy || refreshing} onClick={()=>{setMessage('');reload(key+1)}}>다시 조회</button></div>
    <p className="help-line">후보와 예상 비용을 검토하는 공간입니다. 저장해도 실제 보유 자산이나 결제 내역은 바뀌지 않습니다.</p>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {!screen && !error && <p role="status">계획 확인 중…</p>}
    {room && <>
      <h2>{titleOf(room,[],'환경')} · 현재 환경</h2>
      <p>{human(room.purpose)} · 현재 연결 {room.assets.length}개</p>
      <p>가상 변경만 저장합니다. 실제 구성과 결제는 그대로 유지됩니다.</p>
      {planId==='new'?<PlanEditor baseline={{...room,assets:screen.live.references.map(r=>({...r.asset,role:r.role}))}}
        owned={screen.owned} submit={input=>{
          const revisions=Object.fromEntries(screen.live.references.map(({asset})=>[asset.id,asset.revision]))
          for(const row of input.changes) if(row.existingId)
            revisions[row.existingId]=screen.owned.find(a=>a.id===row.existingId)?.revision
          execute(path.slice(1),{...input,assetRevisions:revisions})
        }} close={()=>navigate(path)} busy={busy}/>:
      planId?<Detail key={planId+':'+screen.info.revision} plan={screen.info} live={screen.live} owned={screen.owned} basePath={path}
        execute={execute} needsReview={screen.needsReview} busy={busy || refreshing}/>:
      <>
        <Link className="primary" to={path+'/new'}>계획 만들기</Link>
        {!screen.info.length && <p>아직 저장한 계획이 없습니다.</p>}
        {screen.info.map(p=><div className="edge" key={p.id}>
          <Link to={path+'/'+p.id}><span>{titleOf(p,screen.info,'계획')}<small> · 변경 {p.changes.length}건</small></span><strong>{states[p.state]}</strong></Link>
        </div>)}
      </>}
    </>}
  </main>
}
