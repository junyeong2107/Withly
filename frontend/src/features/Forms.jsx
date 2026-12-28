import React from 'react'
import {useLibrary} from './library'

export function Entry({path,action,revision,children}){
  const save = useLibrary(state => state.save)
  async function submit(event){
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    if (await save(path,data,revision)) form.reset()
  }
  return <form className="row" onSubmit={submit}>{children}<button className="primary">{action}</button></form>
}

export function Room({room,assets}){
  const save = useLibrary(state => state.save)
  const path = 'environments/' + room.id + '/assets'
  const available = assets.filter(item => !room.assets.some(link => link.assetId === item.id))
  function detach(id){
    if (window.confirm('이 환경에서만 연결을 해제할까요? 원본 자산과 다른 환경의 연결은 유지됩니다.')) {
      save(path + '/' + id, undefined, room.revision)
    }
  }
  return <article aria-label={room.name}>
    <h2>{room.name}</h2><p>{room.purpose}</p>
    {!room.assets.length && <p>연결한 자산이 없습니다.</p>}
    {room.assets.map(({assetId,role}) =>
      <div className="row my-3" key={assetId}>
        <strong>{assets.find(item => item.id === assetId)?.name || '다시 조회하세요'}</strong>
        <span>{role}</span><button onClick={() => detach(assetId)}>연결 해제</button>
      </div>)}
    {available.length > 0 && <Entry path={path} action="자산 연결" revision={room.revision}>
      <label>보유 자산<select name="assetId" required defaultValue="">
        <option disabled value="">선택하세요</option>
        {available.map(item => <option key={item.id} value={item.id}>{item.name} · {item.type} · {item.id.slice(0,6)}</option>)}
      </select></label>
      <label>역할<input required name="role" maxLength={80}/></label>
    </Entry>}
    {!assets.length && <p>내 자산에서 먼저 자산을 등록하세요.</p>}
  </article>
}
