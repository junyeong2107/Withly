import {NameInput} from '../shared/NameInput'
import {titleOf,productTypes,dateLabel,money,human,itemLabels,scopes,guide} from '../shared/ui'
import React,{useState} from 'react'
import {types} from './Forms'
import {Rows,ChargeFields,blankSource,SourceFields} from './AnalysisInputs'
import {page} from '../shared/api'

export const changes={add:'추가',remove:'제거',replace:'교체',update:'업데이트'}
const modes={catalog:'카탈로그',existing:'보유 자산',manual:'직접 입력'}
const fields={manufacturer:'제조사',model:'모델',version:'버전',edition:'에디션',planName:'요금제',possession:'보유 조건'}
const priorities={physical:['manufacturer','model'],software:['version','edition'],ai:['model','version'],service:['planName','version']}
const itemName=(a,items)=>titleOf(a,items)+' · '+types[a.type]
const inputFields=a=>({name:a.name,type:a.type,model:a.model,version:a.version,manufacturer:a.manufacturer,
  edition:a.edition,planName:a.planName,possession:a.possession,subscription:a.subscription})

function CatalogChoice({candidate,choose}){
  const [query,setQuery]=useState('')
  const [options,setOptions]=useState([])
  const [cursor,setCursor]=useState('')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  async function search(more){
    const params=new URLSearchParams({limit:'12'})
    if(query.trim()) params.set('q',query.trim())
    if(more) params.set('cursor',cursor)
    setLoading(true)
    setError('')
    try{
      const result=await page('catalog/items',params)
      setOptions(more?[...options,...result.rows]:result.rows)
      setCursor(result.next)
      if(!result.rows.length) setError('공개된 후보를 찾지 못했습니다.')
    }catch(e){ setError(e.message) }
    finally{ setLoading(false) }
  }
  return <>
    <label>항목 검색<input disabled={loading} value={query} maxLength={100}
      onChange={e=>{setQuery(e.target.value);setOptions([]);setCursor('');setError('')}}
      onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();search(false)}}}/></label>
    <button type="button" disabled={loading} onClick={()=>search(false)}>카탈로그 검색</button>
    {error && <p role="status">{error}</p>}
    <label>공개 항목<select value={candidate?.itemId || ''} required onChange={e=>{
      const item=options.find(o=>o.id===e.target.value)
      choose(item && {itemId:item.id,name:item.name,type:item.type,version:item.version})
    }}>
      <option value="">검색 후 선택</option>
      {candidate?.itemId && !options.some(o=>o.id===candidate.itemId) &&
        <option value={candidate.itemId}>{titleOf(candidate)} · 저장한 항목</option>}
      {options.map(o=><option value={o.id} key={o.id}>{types[o.type]} · {o.name} · {itemLabels[o.type]} {o.version || '미확인'}</option>)}
    </select></label>
    {options.filter(o=>o.id===candidate?.itemId).map(o=>
      <div key={o.id} className="candidate-summary" aria-live="polite">
        <strong>{types[o.type]} · {o.name}</strong>
        <p>{itemLabels[o.type]} · {o.version || '미확인'}</p>
        <p>{scopes[o.type]} · {o.conditions?.join(' / ') || '미확인'}</p>
        {o.source?.kind==='fixture' && <small>가상 검수 자료</small>}
      </div>)}
    {cursor && <button type="button" disabled={loading} onClick={()=>search(true)}>후보 더 보기</button>}
  </>
}

function CostsInput({rows=[],update}){
  return <details><summary>예정 비용 · {rows.length}건</summary>
    <p>예정된 지출만 적으세요. 보유 자산의 결제 내역에는 저장되지 않습니다.</p>
    <Rows rows={rows} setRows={update} label="비용"
      add={()=>({paymentKey:'',kind:'once',currency:'KRW',source:blankSource()})}
      render={(row,change)=><ChargeFields row={row} update={change}/>}/>
  </details>
}

function Proposal({change,update,owned,baseline}){
  const {kind,targetId,candidate,existingId}=change
  const target=baseline.find(a=>a.id===targetId)
  const editing=kind==='update'
  const [mode,selectMode]=useState(existingId?'existing':candidate?.itemId?'catalog':'manual')
  const put=(key,value)=>update({...change,[key]:value})
  const setCandidate=value=>put('candidate',value)
  const field=key=>e=>setCandidate({...candidate,[key]:e.target.value || undefined})
  const available=owned.filter(a=>a.status==='owned' && !baseline.some(item=>item.id===a.id))
  return <>
    <label>가상 역할<input placeholder="예: 읽은 내용을 기록" required maxLength={80} value={change.role || ''} onChange={e=>put('role',e.target.value)}/></label>
    {!editing && <label>후보 입력 방식<select value={mode} onChange={e=>{
      selectMode(e.target.value)
      update({kind,targetId,role:change.role,candidate:e.target.value==='manual'?{type:'physical'}:undefined})
    }}>{Object.entries(modes).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>}
    {mode==='existing' ? <label>재사용할 자산<select required value={existingId || ''} onChange={e=>update({...change,existingId:e.target.value,proposedCharges:undefined})}>
      <option value="">연결되지 않은 보유 자산 선택</option>
      {existingId && !available.some(a=>a.id===existingId) && <option disabled value={existingId}>후보를 다시 지정하세요</option>}
      {available.map(a=><option key={a.id} value={a.id}>{itemName(a,owned)}</option>)}
    </select></label> : <>
      {mode==='catalog' ? <CatalogChoice candidate={candidate} choose={setCandidate}/> :
        <>
          <label>후보 이름<NameInput name="candidateName" original={editing?target?.name:''} readOnly={editing}
            value={candidate?.name || ''} onChange={value=>setCandidate({...candidate,name:value || undefined})}/></label>
          <label>후보 유형<select disabled={editing} value={candidate?.type || target?.type || 'physical'} onChange={field('type')}>
            {Object.entries(types).map(([type,title])=><option key={type} value={type}>{title}</option>)}
          </select></label>
        </>}
      {candidate && <>
        {Object.entries(fields).sort(([a],[b])=>{
          const preferred=priorities[candidate.type] || []
          return Number(preferred.includes(b))-Number(preferred.includes(a))
        }).map(([key,name])=><label key={key}>{name}<input maxLength={100}
          readOnly={mode==='catalog' && key==='version'} value={candidate[key] || ''} onChange={field(key)}/></label>)}
        <label>구독 여부<select value={String(candidate.subscription ?? '')}
          onChange={e=>setCandidate({...candidate,subscription:e.target.value===''?undefined:e.target.value==='true'})}>
          <option value="">미확인</option><option value="true">구독</option><option value="false">미구독</option>
        </select></label>
        {mode==='manual' && <details><summary>직접 입력 자료의 출처</summary>
          <SourceFields source={change.source || blankSource()} update={source=>put('source',source)}/>
        </details>}
        <CostsInput rows={candidate.charges} update={charges=>setCandidate({...candidate,charges})}/>
      </>}
    </>}
    {mode==='existing' && <CostsInput rows={change.proposedCharges} update={rows=>put('proposedCharges',rows)}/>}
    <label>확인할 조건 · 한 줄에 하나<textarea rows={2} value={change.conditions?.join('\n') || ''}
      onChange={e=>put('conditions',e.target.value.split('\n'))}/></label>
    {kind==='replace' && <p>기존 작업·관계·호환 근거를 새 후보에 그대로 연결하지 않습니다.</p>}
  </>
}

export function PlanEditor({saved,baseline,owned,submit,close,busy}){
  const [name,setName]=useState(saved?.name || baseline.name)
  const [rows,setRows]=useState(saved?.changes || [])
  function update(i,change){
    setRows(rows.map((r,j)=>i===j?change:r))
  }
  function save(event){
    event.preventDefault()
    const operations=rows.map(row=>({...row,conditions:row.conditions?.map(s=>s.trim()).filter(Boolean)}))
    submit({name,changes:operations,baseRevision:baseline.revision})
  }
  return <form className="entry configuration analysis" onSubmit={save}>
    <fieldset disabled={busy}>
      <legend>{saved?'계획 수정':'새 변경 계획'}</legend>
      <label>계획 이름<NameInput original={saved?.name || baseline.name} value={name} onChange={setName}/></label>
      <p>가상 계획 · 저장해도 내 자산과 환경은 달라지지 않습니다.</p>
      {rows.map((row,i)=><fieldset key={i} className="proposal-fields">
        <legend>변경 {i+1} · {changes[row.kind]}</legend>
        <p className="help-line">{{
          add:'어떤 역할을 더할지 정하고 사용할 후보를 고르세요.',
          remove:'현재 환경에서 연결을 해제할 자산을 고르세요. 다른 환경에는 남습니다.',
          replace:'기존 역할을 맡을 후보와 새 역할을 확인하세요. 작업과 관계는 다시 검토해야 합니다.',
          update:'같은 자산의 바뀔 정보만 수정하세요.'
        }[row.kind]}</p>
        <label>변경 유형<select value={row.kind} onChange={e=>update(i,{kind:e.target.value})}>
          {Object.entries(changes).map(([kind,title])=>
            <option key={kind} value={kind}>{title}</option>)}
        </select></label>
        {row.kind!=='add' && <label>기준 자산<select value={row.targetId || ''} required onChange={e=>{
          const a=baseline.assets.find(a=>a.id===e.target.value)
          update(i,{kind:row.kind,targetId:a?.id,role:row.kind==='update'?a?.role:undefined,
            candidate:row.kind==='update' && a?inputFields(a):undefined})
        }}>
          <option value="">대상 선택</option>
          {baseline.assets.map(a=><option key={a.id} value={a.id}>{itemName(a,baseline.assets)} · {a.role}</option>)}
        </select></label>}
        {row.kind!=='remove' && <Proposal key={[i,row.kind,row.targetId || ''].join(':')}
          change={row} update={value=>update(i,value)} owned={owned} baseline={baseline.assets}/>}
        <button type="button" onClick={()=>setRows(rows.filter((_,j)=>i!==j))}>이 변경 빼기</button>
      </fieldset>)}
      {!rows.length && <p className="help-line">이름만 저장하면 초안이 됩니다. 구성을 바꿔 보려면 변경 항목을 추가하세요.</p>}
      <button type="button" disabled={rows.length>=50} onClick={()=>setRows([...rows,{kind:'add',candidate:{type:'physical'}}])}>변경 항목 추가</button>
      <div className="actions">
        <button className="primary">{saved?'수정 저장':'계획 저장'}</button>
        <button type="button" onClick={close}>편집 취소</button>
      </div>
    </fieldset>
  </form>
}
