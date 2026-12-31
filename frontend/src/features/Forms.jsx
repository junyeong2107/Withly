import {titleOf,productTypes,human} from '../shared/ui'
import React, {useRef, useState} from 'react'
import {AnimatePresence, motion, useIsPresent, useReducedMotion} from 'motion/react'
import {Link} from 'react-router'
import {useLibrary} from './library'
import {Configuration} from './Configuration'
import {CurrentState} from './CurrentState'
import {Pixel} from '../shared/Pixel'

export const types = productTypes

function EntryForm({children,...props}){
  const present = useIsPresent()
  const reduce = useReducedMotion()
  const form = useRef(null)
  React.useLayoutEffect(()=>{
    if(present) form.current.querySelector('input,select')?.focus()
  },[present])
  return <motion.form {...props} ref={form} inert={!present} aria-hidden={!present}
    initial={reduce ? false : {opacity:0,y:-6}}
    animate={{opacity:1,y:0,transition:{duration:0.18,ease:'easeOut'}}}
    exit={reduce ? undefined : {opacity:0,y:-4,transition:{duration:0.12,ease:'easeIn'}}}>
    {children}
  </motion.form>
}

export function Entry({path,action,revision,children,open=false,onClose}){
  const {save,busy,error} = useLibrary()
  const [visible,setVisible] = useState(open)
  const [notice,setNotice] = useState('')
  const trigger = useRef(null)
  function close(){
    setVisible(false)
    onClose?.()
    trigger.current?.focus()
  }
  async function submit(event){
    event.preventDefault()
    if (!visible || busy) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setNotice('')
    if (await save(path,data,revision)) {
      close()
      setNotice(action+' 완료')
    }
  }
  return <>
    <button ref={trigger} className="primary" aria-expanded={visible} disabled={busy}
      onClick={()=>visible ? close() : setVisible(true)}><Pixel name="plus"/>{action}</button>
    {!visible && notice && <p aria-live="polite" className="success">{notice}</p>}
    <AnimatePresence>
      {visible && <EntryForm className="entry" onSubmit={submit} onKeyDown={event=>{
        if(event.key==='Escape' && !busy) close()
      }}>
        <fieldset disabled={busy}>
          {children}
          <div className="actions"><button className="primary">저장</button>
            <button type="button" onClick={close}>취소</button></div>
        </fieldset>
        {error && <p>입력 내용을 확인한 뒤 저장을 다시 시도하세요.</p>}
      </EntryForm>}
    </AnimatePresence>
  </>
}

export function Room({room,assets,rooms,review}){
  const {save,busy} = useLibrary()
  const path = 'environments/' + room.id + '/assets'
  const [editing,setEditing]=useState(false)
  const [view,setView]=useState('manage')
  const mode=review?'review':view
  const available = assets.filter(item => item.status!=='archived' && !room.assets.some(link => link.assetId === item.id))
  const shared=room.assets.filter(link=>rooms.some(other=>other.id!==room.id && other.assets.some(a=>a.assetId===link.assetId)))
  function detach(id){
    const tasks=room.tasks.filter(task=>task.assetIds.includes(id)).map(task=>task.name)
    const edges=room.relations.filter(edge=>edge.fromAssetId===id || edge.toAssetId===id)
    const impact='작업 '+(tasks.join(', ') || '없음')+' · 관계 '+edges.length+'개. 작업은 남고 이 자산의 작업 연결과 관련 관계는 삭제됩니다.\n'
    if (window.confirm(impact+'이 환경에서만 연결을 해제할까요? 원본 자산과 다른 환경의 연결은 유지됩니다.')) {
      save(path + '/' + id, undefined, room.revision)
    }
  }
  return <article aria-label={titleOf(room,rooms,'환경')} className="work">
    <div className="scene"><h2>{titleOf(room,rooms,'환경')}</h2><p>{human(room.purpose)}</p></div>
    {!review && <div className="actions" role="group" aria-label="환경에서 할 일">
      {[['manage','환경 구성'],['state','현재 상태 보기'],['analysis','현재 환경 분석']].map(([key,label])=>
        <button type="button" key={key} aria-pressed={mode===key} disabled={editing}
          onClick={()=>setView(key)}>{label}</button>)}
    </div>}
    {mode==='state' || mode==='analysis' ? <CurrentState room={room} mode={mode}/> : <>
    {!review && <Configuration key={room.revision} room={room} assets={assets} editing={editing} setEditing={setEditing}/>}
    {review && <p>연결을 해제하면 이 환경의 역할만 사라집니다. 함께 쓰는 환경의 역할은 그대로 유지됩니다.</p>}
    {review && !shared.length && <p>다른 환경에 함께 연결한 자산이 없습니다.</p>}
    <h3>{review?'공유 관계 검토':'구성 자산'} · {review?shared.length:room.assets.length}</h3>
    {!review && !room.assets.length && <p className="empty">연결한 자산이 없습니다.</p>}
    {(review?shared:room.assets).map(({assetId,role}) =>{
      const asset=assets.find(item=>item.id===assetId)
      const others=rooms.filter(other=>other.id!==room.id && other.assets.some(a=>a.assetId===assetId))
      return <div className="edge" key={assetId}>
        <Pixel name={asset?.type}/>
        <div><strong>{asset?.status==='archived' && '[보관] '}{asset ? titleOf(asset,assets) : '다시 조회하세요'}</strong>
          <p>역할 · <span>{human(role)}</span></p>
          {others.length>0 && <div className="relations">함께 사용 {others.map(other=>
            <Link key={other.id} to={'?room='+other.id+(review?'&review=1':'')}>{titleOf(other,rooms,'환경')} · {human(other.assets.find(link=>link.assetId===assetId).role)}</Link>)}</div>}
        </div>
        {!review && <button className="detach" disabled={busy || editing} onClick={() => detach(assetId)}>연결 해제</button>}
      </div>
    })}
    {!review && !editing && available.length > 0 && <Entry path={path} action="자산 연결" revision={room.revision}>
      <label>보유 자산<select name="assetId" required defaultValue="">
        <option disabled value="">선택하세요</option>
        {available.map(item => <option key={item.id} value={item.id}>{titleOf(item,assets)} · {types[item.type]}</option>)}
      </select></label>
      <label>역할<input required name="role" maxLength={80} placeholder="이 환경에서 하는 일"/></label>
    </Entry>}
    {!review && !available.length && <Link to="/assets">{assets.length?'다른 자산 등록':'먼저 내 자산에 도구 등록하기'}</Link>}
    </>}
  </article>
}
