import {NameInput} from '../shared/NameInput'
import {titleOf,productTypes,dateLabel,money,human,itemLabels,scopes,guide} from '../shared/ui'
import React, {useState} from 'react'
import {useLibrary} from './library'

export const kinds={installed:'설치됨',connected:'연결됨',depends:'의존함',uses:'사용함'}

function removeAt(rows,index){
  return rows.filter((_,i)=>i!==index)
}

function replaceAt(rows,index,value){
  return rows.map((row,i)=>i===index?value:row)
}

function TaskFields({task,options,update}){
  return <fieldset>
    <legend>작업 정보</legend>
    <label>작업 이름<input required maxLength={100} value={task.name}
      onChange={e=>update({...task,name:e.target.value})}/></label>
    <label>필요 조건 · 한 줄에 하나씩 입력하고 모르면 비워 두세요
      <textarea rows={3} value={task.conditions.join('\n')}
        onChange={e=>update({...task,conditions:e.target.value.split('\n')})}/>
    </label>
    <p>사용 자산</p>
    {options.map(({id,label,archived})=>{
      const selected=task.assetIds.includes(id)
      return <label key={id}><input type="checkbox" checked={selected} disabled={archived && !selected}
        onChange={e=>update({...task,assetIds:e.target.checked?[...task.assetIds,id]:task.assetIds.filter(v=>v!==id)})}/>
        {label}</label>
    })}
  </fieldset>
}

function RelationFields({edge,options,update}){
  const locked=options.some(o=>o.archived && [edge.fromAssetId,edge.toAssetId].includes(o.id))
  return <fieldset disabled={locked}>
    <legend>관계 방향</legend>
    {['fromAssetId','toAssetId'].map(key=><label key={key}>{key==='fromAssetId'?'출발 자산':'대상 자산'}
      <select required value={edge[key]} onChange={e=>update({...edge,[key]:e.target.value})}>
        <option value="">선택하세요</option>
        {options.map(o=><option key={o.id} disabled={o.archived} value={o.id}>{o.label}</option>)}
      </select>
    </label>)}
    <label>관계 유형<select value={edge.kind} onChange={e=>update({...edge,kind:e.target.value})}>
      {Object.entries(kinds).map(([key,name])=><option key={key} value={key}>{name}</option>)}
    </select></label>
  </fieldset>
}

export function Configuration({room,assets,editing,setEditing}){
  const {busy,save}=useLibrary()
  const [tasks,setTasks]=useState(room.tasks)
  const [relations,setRelations]=useState(room.relations)
  const options=room.assets.map(({assetId,role})=>{
    const asset=assets.find(a=>a.id===assetId)
    const archived=asset?.status==='archived'
    return {id:assetId,label:(archived?'[보관] ':'')+titleOf(asset,assets)+' · '+role,archived}
  })
  const label=id=>options.find(o=>o.id===id)?.label
  async function submit(event){
    event.preventDefault()
    if(busy) return
    const form=new FormData(event.currentTarget)
    const data={
      name:form.get('name') || room.name,purpose:form.get('purpose'),
      roles:options.map(({id})=>({assetId:id,role:form.get(id)})),
      tasks:tasks.map(t=>({...t,conditions:t.conditions.map(s=>s.trim()).filter(Boolean)})),
      relations
    }
    if(await save('environments/'+room.id,data,room.revision)) setEditing(false)
  }
  if(!editing) return <>
    <button disabled={busy} onClick={()=>setEditing(true)}>환경 구성 수정</button>
    <h3>필수 작업</h3>
    {!room.tasks.length && <p>아직 필수 작업이 없습니다. 환경 구성을 수정해 작업과 조건을 추가하세요.</p>}
    {room.tasks.map((task,i)=><div className="note-line" key={i}>
      <strong>{human(task.name)}</strong>
      <p>조건 · {task.conditions.join(' / ') || '미확인'}</p>
      <p>사용 자산 · {task.assetIds.map(label).join(', ') || '미연결'}</p>
    </div>)}
    <h3>자산 관계</h3>
    {!room.relations.length && <p>{options.length<2?'두 자산을 연결한 뒤 관계를 정할 수 있습니다.':'환경 구성 수정에서 함께 쓰는 자산의 관계를 정하세요.'}</p>}
    {room.relations.map((r,i)=><p key={i}>출발 {label(r.fromAssetId)} · {kinds[r.kind]} · 대상 {label(r.toAssetId)}</p>)}
  </>
  return <form className="entry configuration" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>환경과 역할</legend>
      <p className="help-line">필수 항목은 왼쪽에 진한 녹색 선이 있습니다. 작업과 관계는 필요할 때 추가하세요.</p>
      <label>환경 이름<NameInput name="name" original={room.name}/></label>
      <label>목적<input required maxLength={120} name="purpose" defaultValue={room.purpose}/></label>
      {options.map((o,i)=><label key={o.id}>{o.label} 역할
        <input required maxLength={80} name={o.id} defaultValue={room.assets[i].role}/></label>)}
      <h3>필수 작업</h3>
      {tasks.map((task,i)=><div className="note-line" key={i}>
        <TaskFields task={task} options={options} update={t=>setTasks(replaceAt(tasks,i,t))}/>
        <button type="button" aria-label={'작업 제거 · '+(i+1)+'번째'} onClick={()=>setTasks(removeAt(tasks,i))}>작업 제거</button>
      </div>)}
      <button type="button" onClick={()=>setTasks([...tasks,{name:'',conditions:[],assetIds:[]}])}>작업 추가</button>
      <h3>자산 관계</h3>
      {relations.map((edge,i)=><div className="note-line" key={i}>
        <RelationFields edge={edge} options={options} update={r=>setRelations(replaceAt(relations,i,r))}/>
        <button type="button" aria-label={'관계 제거 · '+(i+1)+'번째'} onClick={()=>setRelations(removeAt(relations,i))}>관계 제거</button>
      </div>)}
      {options.filter(o=>!o.archived).length>=2 ?
        <button type="button" onClick={()=>setRelations([...relations,{fromAssetId:'',toAssetId:'',kind:'installed'}])}>관계 추가</button>
        : <p>관계를 추가하려면 사용 중인 자산 두 개를 연결하세요.</p>}
      <div className="actions"><button className="primary">구성 저장</button>
        <button type="button" onClick={()=>{setTasks(room.tasks);setRelations(room.relations);setEditing(false)}}>취소</button>
      </div>
    </fieldset>
  </form>
}
