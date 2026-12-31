import {titleOf} from '../shared/ui'
import React, {useState} from 'react'
import {useLibrary} from './library'
import {kinds} from './Configuration'

export const sourceLabels={user:'직접 확인',observed:'실제 기록',official:'공식 자료',estimate:'입력 추정',unknown:'미확인',fixture:'가상 검수'}
export const chargeLabels={once:'일회성',monthly:'매월',yearly:'매년',usage:'사용량',recovery:'예상 회수'}
export const outcomes={pass:'요구 충족',fail:'요구 불충족',conditional:'조건부',excluded:'공식 지원 제외',
  ended:'지원 종료',success:'실행 성공',failure:'실행 실패',unknown:'미확인'}

function choices(options){
  return Object.entries(options).map(([value,label])=><option key={value} value={value}>{label}</option>)
}

export function SourceFields({source,update,proof=false}){
  const change=key=>event=>update({...source,[key]:event.target.value || undefined})
  return <>
    <label>자료 구분<select required value={source.kind} onChange={change('kind')}>
      {choices(sourceLabels)}</select></label>
    <label>확인일<input type="date" required={proof} value={source.checkedOn || ''} onChange={change('checkedOn')}/></label>
    <label>근거 URL<input type="url" required={source.kind==='official'} maxLength={500} value={source.url || ''}
      onChange={change('url')}/></label>
    <label>{proof?'근거 자료 판본':'적용 모델·판본'}<input required={proof} maxLength={200} value={source.edition || ''} onChange={change('edition')}/></label>
    <label>적용 지역<input required={proof} maxLength={80} value={source.region || ''} onChange={change('region')}/></label>
    <p className="help-line">이용 범위를 모르면 미확인으로 남기세요. 비공개 자료는 권리자가 허락하기 전까지 다른 사람에게 배포하지 마세요. 확인한 범위만 적으세요.</p>
    <label>자료 이용 범위<input required maxLength={100} value={source.rights} onChange={change('rights')}/></label>
  </>
}

export function blankSource(){
  return {kind:'unknown',rights:'비공개 · 재배포 미확인'}
}

export function Rows({rows,setRows,render,add,label}){
  return <>
    {rows.map((row,i)=><div key={i} className="input-group" role="group" aria-label={label+' '+(i+1)}>
      {render(row,value=>setRows(rows.map((r,j)=>j===i?value:r)))}
      <button type="button" aria-label={label+' 삭제 · '+(i+1)+'번째'} onClick={()=>setRows(rows.filter((_,j)=>j!==i))}>{label} 삭제</button>
    </div>)}
    <button type="button" onClick={()=>setRows([...rows,add()])}>{label} 추가</button>
  </>
}

export function ChargeFields({row,update}){
  function change(key){
    return event=>update({...row,[key]:event.target.value || undefined})
  }
  return <fieldset>
    <label>결제 식별명<input required maxLength={100} placeholder="같은 계약에만 같은 이름" value={row.paymentKey} onChange={change('paymentKey')}/></label>
    <label>비용 유형<select value={row.kind} onChange={e=>{
      const kind=e.target.value
      update({...row,kind,quantity:undefined,unit:undefined})
    }}>{choices(chargeLabels)}</select></label>
    <label>실제 또는 확인된 예정 결제일<input type="date" value={row.due || ''} onChange={change('due')}/></label>
    <label>통화<input title="영문 대문자 세 자리 (예: KRW)" required pattern="[A-Z]{3}" maxLength={3} value={row.currency || ''} onChange={change('currency')}/></label>
    <label>{row.kind==='usage'?'단위당 가격':'회차 금액'}<input inputMode="decimal" value={row.amount || ''}
      onChange={change('amount')} placeholder="무료라면 0, 모르면 비우기"/></label>
    {row.kind==='usage' && <>
      <label>청구 수량 · 포함량 제외<input inputMode="decimal" value={row.quantity || ''} onChange={change('quantity')}/></label>
      <label>단가와 수량의 공통 단위<input maxLength={50} value={row.unit || ''} onChange={change('unit')}/></label>
    </>}
    <SourceFields source={row.source} update={source=>update({...row,source})}/>
  </fieldset>
}

export function Charges({asset,done}){
  const {save,busy}=useLibrary()
  const [charges,setCharges]=useState(asset.charges || [])
  async function submit(event){
    event.preventDefault()
    if(await save('assets/'+asset.id,{charges},asset.revision)) done()
  }
  return <form className="entry analysis" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>{titleOf(asset)} · 결제 정보</legend>
      <p>이 자산을 함께 쓰는 모든 환경에 반영됩니다. 카드 번호나 계정 정보는 적지 마세요.</p>
      <p>구매·구독·추가 사용료는 서로 다른 식별명으로 입력하세요. 반복 결제는 처음 확인한 기준일에서 시작합니다.</p>
      <p className="help-line">금액을 모르면 비워 두고, 무료일 때만 0을 입력하세요. 미확인 자료는 기간 합계에서 제외될 수 있습니다.</p>
      <Rows rows={charges} setRows={setCharges} label="결제" add={()=>({paymentKey:'',kind:'once',currency:'KRW',source:blankSource()})}
        render={(row,update)=><ChargeFields row={row} update={update}/>}/>
      <div className="actions"><button className="primary">비용 저장</button>
        <button type="button" onClick={done}>취소</button></div>
    </fieldset>
  </form>
}

function targets(data){
  const {environment:room,references}=data
  const title=id=>{
    const a=references.find(row=>row.asset.id===id).asset
    return titleOf(a,references.map(r=>r.asset))
  }
  const options=room.relations.map((r,i)=>['R:'+i,{
    title:title(r.fromAssetId)+' → '+kinds[r.kind]+' → '+title(r.toAssetId),
    assets:[r.fromAssetId,r.toAssetId]
  }])
  room.tasks.forEach((t,i)=>t.conditions.forEach((condition,j)=>t.assetIds.forEach(id=>
    options.push(['T:'+i+':'+j+':'+id,{title:t.name+' · '+condition+' · '+title(id),assets:[id]}]))))
  return Object.fromEntries(options)
}

function Coverage({row,update,target,data}){
  function set(id,field){
    return e=>update({...row,coverage:{...row.coverage,[id]:{
      ...row.coverage?.[id],[field]:e.target.value || undefined
    }}})
  }
  return <fieldset>
    <legend>자료에 명시된 적용 범위</legend>
    <p>자료의 판본과 제품의 적용 버전은 별개입니다. 모델과 범위를 확인하지 못하면 미확인으로 남습니다.</p>
    {target.assets.map((id,index)=>{
      const asset=data.references.find(ref=>ref.asset.id===id).asset
      const label=(target.assets.length===1?'작업 자산':index===0?'출발':'대상')+' · '+titleOf(asset,data.references.map(r=>r.asset))
      return <div key={id}>
        <strong>{label}</strong>
        <p>{[asset.model,asset.version].filter(Boolean).join(' · ') || '모델과 버전을 확인해 주세요.'}</p>
        <label>{label} 적용 모델<input maxLength={100} value={row.coverage?.[id]?.model || ''}
          onChange={set(id,'model')}/></label>
        <label>{label} 버전 범위<input maxLength={100} value={row.coverage?.[id]?.versions || ''}
          placeholder="예: 3.1.0 또는 >=3.0 <4" onChange={set(id,'versions')}/></label>
      </div>
    })}
    <p>숫자 버전만 비교합니다. [1,2)는 1 이상 2 미만입니다.</p>
  </fieldset>
}

function ProofFields({row,update,options,data}){
  const change=key=>e=>update({...row,[key]:e.target.value || undefined})
  return <fieldset>
    <label>확인 대상<select required value={row.target || ''} onChange={e=>update({...row,target:e.target.value,coverage:undefined})}>
      <option value="">관계 또는 작업 조건 선택</option>{Object.entries(options).map(([key,item])=><option key={key} value={key}>{item.title}</option>)}
    </select></label>
    {options[row.target] && <Coverage row={row} update={update} target={options[row.target]} data={data}/>}
    <label>필수 요구사항<input required maxLength={200} value={row.requirement || ''} onChange={change('requirement')}/></label>
    <label>확인 결과<select value={row.outcome} onChange={change('outcome')}>{choices(outcomes)}</select></label>
    <label>판단 근거<input required maxLength={400} value={row.note || ''} onChange={change('note')}/></label>
    <label>적용 조건·추가 확인 사항<input required={row.outcome==='conditional'} maxLength={200}
      value={row.nextCheck || ''} onChange={change('nextCheck')}/></label>
    <label>규칙 버전<input required maxLength={50} value={row.ruleVersion || ''} onChange={change('ruleVersion')}/></label>
    <SourceFields proof source={row.source} update={source=>update({...row,source})}/>
  </fieldset>
}

export function Proofs({data}){
  const {save,busy}=useLibrary()
  const {environment:room,references}=data
  const options=targets(data)
  const basis=room.evidence
  const stale=basis && (basis.environmentRevision!==room.revision ||
    references.some(({asset})=>basis.assetRevisions[asset.id]!==asset.revision))
  const [proofs,setProofs]=useState(stale?[]:basis?.proofs || [])
  async function submit(e){
    e.preventDefault()
    const evidence={environmentRevision:room.revision,proofs,
      assetRevisions:Object.fromEntries(references.map(({asset})=>[asset.id,asset.revision]))}
    await save('environments/'+room.id,{name:room.name,purpose:room.purpose,evidence},room.revision)
  }
  if (!Object.keys(options).length && !basis) return <p>자산 관계 또는 작업 조건과 사용 자산을 연결하면 근거를 입력할 수 있습니다.</p>
  return <details>
    <summary>판정 근거 입력 · {proofs.length}건</summary>
    <form className="entry analysis" onSubmit={submit}>
      <fieldset disabled={busy}>
        {stale && <p>저장 기준이 바뀌었습니다. 다시 확인한 근거만 새로 입력하세요. 저장하면 이전 근거를 교체합니다.</p>}
        <p>확인한 필수 조건마다 한 줄씩 입력하세요. 같은 조건의 근거를 대조하려면 요구사항 이름을 동일하게 적으세요.</p>
        <Rows rows={proofs} setRows={setProofs} label="근거" add={()=>({outcome:'unknown',source:blankSource()})}
          render={(row,update)=><ProofFields row={row} update={update} options={options} data={data}/>}/>
        <button className="primary">근거 저장</button>
      </fieldset>
    </form>
  </details>
}
