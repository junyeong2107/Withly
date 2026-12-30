import React,{useEffect,useState} from 'react'
import {Link,useNavigate,useParams} from 'react-router'
import {list,request} from '../shared/api.js'
import {writeLibrary} from '../features/libraryApi'
import {PlanEditor,changes} from '../features/PlanEditor'
import {kinds} from '../features/Configuration'
import {types} from '../features/Forms'

const states={draft:'작성 중',comparable:'비교 가능',deferred:'보류',stale:'재검증 필요',cancelled:'취소됨'}
const actions={defer:'보류',resume:'재개',cancel:'계획 취소'}
const fields={name:'이름',type:'유형',manufacturer:'제조사',model:'모델',version:'버전',edition:'에디션',
  planName:'요금제',possession:'보유 조건',subscription:'구독',role:'역할'}

function display(row,key){
  if(!row || row[key]==null) return '미확인'
  if(key==='type') return types[row.type]
  if(key==='subscription') return row[key]?'구독':'미구독'
  return row[key]
}

function Delta({data,index}){
  const change=data.changes[index]
  const {before,existing,catalog,tasks,relations}=data.lines[index]
  const update=change.kind==='update'
  const candidate=existing || change.candidate
  const after=candidate && {...(update?before:{}),...candidate,role:change.role}
  const asset=id=>data.base.assets.find(item=>item.id===id)?.name || '대상 미확인'
  return <div className="detail">
    <h3>{changes[change.kind]} · {before?.name || candidate.name}</h3>
    <p>기준 · {before?before.name+' · '+before.role+' · r'+before.revision:'연결 없음'}</p>
    <p>가상 · {after?after.name+' · '+after.role:'이 환경에서만 연결 해제'}</p>
    {after && <>
      <p>{update?'동일 자산의 예정 정보':existing?'보유 후보 · r'+existing.revision:
        catalog?'공개 카탈로그 · '+catalog.kind+' · '+catalog.rights:'직접 입력 · '+(change.source?.kind || '출처 미확인')}</p>
      <dl className="evidence">
        {Object.entries(fields).map(([key,label])=>{
          const from=display(before,key),to=display(after,key)
          if(update && from===to) return null
          return <React.Fragment key={key}><dt>{label}</dt><dd>{before?from+' → ':''}{to}</dd></React.Fragment>
        })}
      </dl>
      {catalog && <p>{[catalog.checkedOn,catalog.region,catalog.edition,...catalog.conditions].filter(Boolean).join(' · ')}</p>}
      {change.source && <p>{[change.source.rights,change.source.url,change.source.checkedOn,change.source.region,
        change.source.edition].filter(Boolean).join(' · ')}</p>}
      <p>확인할 조건 · {change.conditions?.join(' / ') || '미확인'}</p>
      {!(candidate.charges?.length || change.proposedCharges?.length) && <p>예정 비용 · 미입력</p>}
      {(change.proposedCharges || candidate.charges)?.map((price,i)=><p key={i}>{price.paymentKey} · {price.amount ?? '미확인'} {price.currency}
        {' · '}{price.due || '시점 미확인'} {price.quantity} {price.unit} · {price.source.rights}</p>)}
    </>}
    {!!tasks.length && <p>기준에서 사용한 작업 · {tasks.join(', ')}</p>}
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
      {action==='cancel' && <p>취소한 계획은 열람할 수 있지만 재개할 수 없습니다.</p>}
      <label>결정 사유<input required={defer} name="reason" maxLength={400}/></label>
      <label>다음 확인 사항<input required={defer} name="nextCheck" maxLength={200}/></label>
      <div className="actions"><button className="primary">{actions[action]} 기록</button>
        <button type="button" onClick={close}>닫기</button></div>
    </fieldset>
  </form>
}

function Detail({plan,live,owned,execute,basePath,busy}){
  const [mode,setMode]=useState('')
  const path='plans/'+plan.id
  const locked=plan.state==='cancelled'
  const canDiscard=plan.state==='draft' && !plan.decisions.length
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
    <h2>{plan.name}</h2>
    <p>{states[plan.state]} · 계획 r{plan.revision} · 기준 환경 r{plan.baseRevision}</p>
    <p>실제 환경 · {live.environment.name} · r{live.environment.revision}</p>
    {plan.differences.length>0 && <section className="entry">
      <h3>기준 변경 내역</h3>
      {plan.differences.map((d,i)=><p key={i}>{d.name} · {d.fields.join(', ')}
        {' · '}{d.savedRevision ?? '없음'} → {d.currentRevision ?? '없음'}</p>)}
      <p>기존 기준과 수정 중인 내용은 자동으로 대체되지 않습니다.</p>
    </section>}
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
      <p>환경 r{live.environment.revision} 기준으로 구성과 보유 후보 정보를 교체합니다. 기존 결정 기록은 유지됩니다.</p>
      {live.references.map(({asset,role})=><p key={asset.id}>{asset.name} · {role} · r{asset.revision}</p>)}
      {plan.changes.filter(c=>c.existingId).map(c=>{
        const row=owned.find(a=>a.id===c.existingId)
        return <p key={c.existingId}>후보 · {row?.name || '접근 불가'} · {row?.version || '버전 미확인'} · r{row?.revision}</p>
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
      submit={data=>execute(path+'/decisions',data,plan.revision)}/>}
    <h3>가상 변경 · {plan.changes.length}</h3>
    {plan.changes.map((change,i)=><Delta key={i} data={plan} index={i}/>)}
    <h3>결정 기록 · {plan.decisions.length}</h3>
    {plan.decisions.map(entry=><div key={entry.revision} className="detail">
      <strong>{actions[entry.action]} · 계획 r{entry.revision}</strong>
      <p>{new Date(entry.recordedAt).toLocaleString('ko-KR')}</p>
      <p>이유 · {entry.reason || '미입력'}</p><p>다음 확인 · {entry.nextCheck || '미입력'}</p>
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
      }).catch(e=>{if(!signal.aborted) setError(e.message)})
    return ()=>controller.abort()
  },[key,route,path,roomId,planId])
  const screen=data?.route===route && data.key===key ? data : null
  async function execute(url,input,revision){
    if(busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try{
      const result=await writeLibrary(url,input,revision)
      setMessage(result?'계획 저장 완료 · 실제 환경은 유지됩니다.':'초안 삭제 완료')
      navigate(result?path+'/'+result.id:path,{replace:true})
      reload(value=>value+1)
    }catch(e){
      setError(e.status===409?e.message+' 변경된 내용을 다시 확인하세요.':e.message)
    }finally{setBusy(false)}
  }
  const room=screen?.live.environment
  return <main className="wrap panel plans">
    <Link to={'/environments?room='+roomId}>내 환경으로</Link>
    <div className="bar"><h1>변경 계획</h1>
      <button disabled={busy} onClick={()=>{setMessage('');reload(key+1)}}>다시 조회</button></div>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {!screen && !error && <p role="status">계획 확인 중…</p>}
    {room && <>
      <h2>{room.name} · 현재 환경</h2>
      <p>{room.purpose} · 현재 연결 {room.assets.length}개 · 환경 r{room.revision}</p>
      <p>가상 변경만 저장합니다. 실제 구성과 결제는 그대로 유지됩니다.</p>
      {planId==='new'?<PlanEditor baseline={{...room,assets:screen.live.references.map(r=>({...r.asset,role:r.role}))}}
        owned={screen.owned} submit={input=>{
          const revisions=Object.fromEntries(screen.live.references.map(({asset})=>[asset.id,asset.revision]))
          for(const row of input.changes) if(row.existingId)
            revisions[row.existingId]=screen.owned.find(a=>a.id===row.existingId)?.revision
          execute(path.slice(1),{...input,assetRevisions:revisions})
        }} close={()=>navigate(path)} busy={busy}/>:
      planId?<Detail key={planId+':'+screen.info.revision} plan={screen.info} live={screen.live} owned={screen.owned} basePath={path}
        execute={execute} busy={busy}/>:
      <>
        <Link className="primary" to={path+'/new'}>계획 만들기</Link>
        {!screen.info.length && <p>아직 저장한 계획이 없습니다.</p>}
        {screen.info.map(p=><div className="edge" key={p.id}>
          <Link to={path+'/'+p.id}>{p.name} · {states[p.state]} · 변경 {p.changes.length}건</Link>
        </div>)}
      </>}
    </>}
  </main>
}
