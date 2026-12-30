import {NameInput} from '../shared/NameInput'
import {titleOf,productTypes,dateLabel,money,human,itemLabels,scopes,guide} from '../shared/ui'
import React, {useState} from 'react'
import {useLocation, useNavigate} from 'react-router'
import {types} from './Forms'
import {Charges} from './AnalysisInputs'
import {useLibrary} from './library'
import {request} from '../shared/api'

const fields = {manufacturer:'제조사', model:'모델', version:'버전', edition:'에디션', planName:'요금제', possession:'실제 보유 상태'}
const relevant=(type,key)=>key==='possession' || (type==='physical'?['manufacturer','model']:['ai','software'].includes(type)?['version','edition','model']:['planName','version']).includes(key)
const subscription = value => value == null ? '미확인' : value ? '구독 중' : '구독 안 함'

export function AssetEditor({asset,onDone}){
  const {assets,busy,save} = useLibrary()
  const {state,pathname} = useLocation()
  const navigate = useNavigate()
  const initial = asset || state?.candidate || {}
  const [open,setOpen] = useState(Boolean(asset || initial.itemId))
  const [name,setName] = useState(initial.name || '')
  const [type,setType] = useState(initial.type || 'physical')
  const [notice,setNotice] = useState('')
  const [model,setModel] = useState(initial.model || '')
  const matches = asset ? [] : assets.filter(a=>a.status==='owned' && a.type===type &&
    ((initial.itemId && a.itemId===initial.itemId) || (model.trim() && a.model?.toLowerCase()===model.trim().toLowerCase()) || a.name.toLowerCase()===name.trim().toLowerCase()))
  function close(){
    if(state?.candidate && !asset) navigate(pathname,{replace:true})
    setOpen(false)
    setModel('')
    setName('')
    setType('physical')
    onDone()
  }
  async function submit(event){
    event.preventDefault()
    if(busy) return
    const data=Object.fromEntries(new FormData(event.currentTarget))
    if(!data.name.trim() && name===initial.name) data.name=initial.name
    for(const field of Object.keys(fields)){
      if(!data[field].trim()){
        if(asset) data[field]=null
        else delete data[field]
      }
    }
    if(data.subscription) data.subscription=data.subscription==='true'
    else if(asset) data.subscription=null
    else delete data.subscription
    if(initial.itemId && !data.unlink) data.itemId=initial.itemId
    else if(asset && initial.itemId) data.itemId=null
    delete data.unlink
    if(await save(asset?'assets/'+asset.id:'assets',data,asset?.revision)){
      close()
      setNotice('자산 등록 완료')
    }
  }
  return <>
    {!asset && <button className="primary" disabled={busy} aria-expanded={open}
      onClick={()=>{setNotice('');open?close():setOpen(true)}}>자산 등록</button>}
    {notice && <p className="success" aria-live="polite">{notice}</p>}
    {open && <form className="entry" onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape' && !busy) close()}}>
      <fieldset disabled={busy}>
        <p className="help-line">이름과 유형은 필수입니다. 모델이나 버전을 모르면 비워 두세요.</p>
        {initial.itemId && <label><input type="checkbox" name="unlink"/> 카탈로그 연결 제외 · 실제 정보를 확인하세요</label>}
        <label>자산 이름<NameInput placeholder="예: 거실 독서등" name="name" original={initial.name} value={name} onChange={setName}/></label>
        <label>유형<select name="type" value={type} onChange={e=>setType(e.target.value)}>
          {Object.entries(types).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
        <details open={Boolean(asset || initial.version)}><summary>상세 정보 (선택)</summary>
          {Object.entries(fields).map(([key,label])=><label key={key}>{label}
            <input name={key} maxLength={100} defaultValue={initial[key] || ''} onChange={key==='model'?e=>setModel(e.target.value):undefined}/></label>)}
          <label>구독 여부<select name="subscription" defaultValue={String(initial.subscription ?? '')}>
            <option value="">미확인</option><option value="true">구독 중</option><option value="false">구독 안 함</option>
          </select></label>
        </details>
        {matches.length>0 && <p>같은 자산이라면 기존 상세에서 환경을 연결하세요. 별개라면 저장하세요.
          {matches.map(a=><a key={a.id} href={'#asset-'+a.id}>{titleOf(a,assets)}</a>)}</p>}
        <div className="actions"><button className="primary">저장</button>
          <button type="button" onClick={close}>취소</button></div>
      </fieldset>
    </form>}
  </>
}

export function AssetDetail({asset,links}){
  const {save,busy} = useLibrary()
  const [detail,setDetail]=useState(null)
  const [mode,setMode]=useState('')
  const path='assets/'+asset.id
  async function show(){
    setMode('loading')
    try {
      setDetail(await request(path))
      setMode('view')
    } catch {
      setMode('error')
    }
  }
  const archived=asset.status==='archived'
  return <div id={'asset-'+asset.id}>
    {archived && <strong>보관됨 · 기존 연결만 유지</strong>}
    <button disabled={busy || mode==='loading'} onClick={mode==='view'?()=>setMode(''):show}>
      {mode==='view'?'닫기':mode==='loading'?'조회 중…':'상세 보기'}</button>
    {mode==='error' && <p role="alert">상세 조회 실패 · 다시 선택하세요.</p>}
    {mode==='view' && <>
      <p className="help-line">{detail.status==='owned'?'보유 중':'보관 중'} · {links.length?'연결된 환경 '+links.length+'개':'연결된 환경 없음'}</p>
      <dl className="evidence">{Object.entries(fields).filter(([key])=>detail[key] || relevant(detail.type,key)).map(([key,label])=>
        <React.Fragment key={key}><dt>{label}</dt><dd>{human(detail[key]) || '미입력'}</dd></React.Fragment>)}
        {(detail.type!=='physical'||detail.subscription!=null) && <><dt>구독</dt><dd>{subscription(detail.subscription)}</dd></>}
      </dl>
      {detail.status==='owned' && <div className="actions">
        <button disabled={busy} onClick={()=>setMode('charges')}>비용 입력 · {detail.charges?.length || 0}건</button>
        <button disabled={busy} onClick={()=>setMode('edit')}>수정</button>
        <button disabled={busy} onClick={()=>setMode('archive')}>보관</button>
      </div>}
    </>}
    {mode==='charges' && <Charges asset={detail} done={()=>setMode('')}/>}
    {mode==='edit' && <AssetEditor asset={detail} onDone={()=>setMode('')}/>}
    {mode==='archive' && <div>
      <p>환경 {links.length}개의 역할은 유지됩니다. 보관 후 수정과 새 연결이 제한됩니다.</p>
      <button disabled={busy} onClick={async()=>{if(await save(path,undefined,detail.revision)) setMode('')}}>보관 확인</button>
      <button disabled={busy} onClick={()=>setMode('view')}>취소</button>
    </div>}
  </div>
}
