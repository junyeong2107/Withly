import React from 'react'
import {human} from './ui'

// A name imported as an identifier must survive an unrelated edit verbatim.
export function NameInput({original='',value,onChange,name,readOnly,...rest}){
  const masked=human(original)!==original
  const field=masked?'':original
  const shown=value===original?field:value
  return <>
    {masked && <small>{readOnly?' · 이름 확인 필요':' · 비워 두면 저장된 이름 유지'}</small>}
    <input {...rest} name={name} readOnly={readOnly} required={!masked && !readOnly}
      maxLength={100} defaultValue={onChange?undefined:field}
      value={onChange?shown:undefined}
      onChange={onChange && (e=>onChange(masked && !e.target.value.trim()?original:e.target.value))}/>
  </>
}
