import {guide} from '../shared/ui'
import React,{useEffect,useRef,useState} from 'react'
import {Pixel} from '../shared/Pixel'
import {changeQuery,selections} from './catalogQuery'
import './catalog.css'

function Examples({examples,onChoose}){
  return <div className="examples">
    <span>예시</span>
    {examples.map(word=><button key={word} onClick={()=>onChoose(word)}>{word}</button>)}
  </div>
}

function axisName(filter,options){
  if(filter.key!=='kind') return {type:'종류',purpose:'목적',q:'검색'}[filter.key]
  const parent=options.kinds.find(k=>k.id===filter.id)?.parent
  return (options.types.find(t=>t.id===parent)?.name || '종류 미확인')+' 세부'
}

function Options({legend,code,items,params,apply}){
  return <fieldset>
    <legend>{legend}</legend>
    <div className="choices">
      {items.map(item=><button key={item.id} type="button"
        aria-label={legend+' · '+item.name} aria-pressed={params.getAll(code).includes(item.id)}
        onClick={()=>apply(code,item.id)}>{item.name}</button>)}
    </div>
  </fieldset>
}

const purposes={
  '개발':'코드를 작성하고 실행하기','디자인':'시각 자료와 화면 만들기','사진·영상':'촬영하고 편집하기',
  '생활·주거':'일상과 집안 관리하기','음악·창작':'소리와 작품 만들기','학습·독서':'읽고 배우며 정리하기'
}
function Browse({options,params,apply,branches,toggle}){
  const parents=params.getAll('type')
  return <>
    <section className="type-shelf" aria-label="종류별 탐색">
      <h2>무엇을 찾으세요?</h2>
      <p>종류를 누르면 검색에 적용됩니다. 세부 분류만 펼쳐 보거나 분류 하나만 골라도 됩니다.</p>
      <fieldset className="type-options"><legend className="sr-only">종류별 탐색</legend>
      <div className="families">
        {options.types.map(t=>{
          const active=parents.includes(t.id)
          const open=branches.includes(t.id)
          const children=options.kinds.filter(k=>k.parent===t.id)
          const selected=children.filter(k=>params.getAll('kind').includes(k.id))
          return <section className={'family '+t.id} key={t.id}>
            <button type="button" aria-pressed={active} aria-label={t.name} onClick={()=>apply('type',t.id)}>
              <Pixel name={t.id}/>
              <strong>{t.name}</strong><span>{active?'선택됨':'선택'}</span>
              <small>{guide[t.id]}</small>
            </button>
            <button type="button" className="branch-control" aria-expanded={open}
              aria-controls={'branch-'+t.id} aria-label={t.name+' 세부 분류'}
              onClick={()=>toggle(t.id)}>
              세부 분류 {open?'접기':'보기'}{selected.length>0 && ' · '+selected.length+'개 적용'}
            </button>
            <div id={'branch-'+t.id} hidden={!open}>
              <Options code="kind" legend={t.name+' 세부 분류'} items={children} params={params} apply={apply}/>
              {selected.length>0 && <p>선택 · {selected.map(k=>k.name).join(', ')}</p>}
            </div>
            {!open && <p>{selected.length?'선택한 분류 · '+selected.map(k=>k.name).join(', '):
              children.map(k=>k.name).join(' · ')}</p>}
          </section>
        })}
      </div></fieldset>
      <p>종류를 해제하면 남은 종류에 속한 세부 조건만 유지해요. 마지막 종류를 해제하면 세부 조건만으로 검색해요.</p>
    </section>
    <section className="purposes" aria-label="목적별 탐색">
      <h2>무엇을 하고 싶으세요?</h2>
      <p>한 가지 목적에 맞는 제품과 프로그램, 도구와 서비스를 함께 살펴보세요.</p>
      <fieldset><legend className="sr-only">목적별 탐색</legend><div>{options.purposes.map(p=><button type="button" key={p.id}
        aria-label={'목적 · '+p.name} aria-pressed={params.getAll('purpose').includes(p.id)}
        onClick={()=>apply('purpose',p.id)}><strong>{p.name}</strong><span>{purposes[p.name]}</span></button>)}</div></fieldset>
    </section>
  </>
}

export function CatalogFilters({params,options,onChange,restore}){
  const active=selections(params,options)
  const term=params.get('q') || ''
  const [draft,setDraft]=useState(restore.current?.draft ?? term)
  const [expanded,setExpanded]=useState(restore.current?.expanded ?? (!active.length && !params.has('cursor')))
  const [branches,setBranches]=useState(()=>restore.current?.branches ??
    options.types.filter(type=>options.kinds.some(k=>k.parent===type.id && params.getAll('kind').includes(k.id))).map(t=>t.id))
  useEffect(()=>{
    restore.current={expanded,branches,draft}
  },[expanded,branches,draft,restore])
  const expand=useRef(null)
  const search=useRef(null)
  const previousTerm=useRef(term)
  useEffect(()=>{
    if(previousTerm.current!==term) setDraft(term)
    previousTerm.current=term
  },[term])
  function change(key,value){
    // BrowserRouter can commit navigation before React renders the next selection.
    // A second action must use the URL from the preceding action.
    const current=new URLSearchParams(window.location.search)
    onChange(changeQuery(current,key,value,options.kinds))
  }
  function find(word){
    setDraft(word.trim())
    setExpanded(false)
    search.current.focus()
    change('q',word)
  }
  function reset(){
    setDraft('')
    setExpanded(true)
    setBranches([])
    search.current.focus()
    onChange(new URLSearchParams())
  }
  function remove(filter){
    if(filter.key==='q') setDraft('')
    expand.current.focus()
    change(filter.key,filter.key==='q'?'':filter.id)
  }
  return <section className="discovery" aria-label="카탈로그 탐색">
    <form role="search" onSubmit={event=>{event.preventDefault();find(draft)}}>
      <label htmlFor="item-query">이름, 모델·버전 또는 관련 검색어</label>
      <div className="query-line">
        <input id="item-query" name="q" ref={search} type="search" maxLength={100}
          value={draft} onChange={event=>setDraft(event.target.value)} placeholder="어떤 도구를 찾으세요?"/>
        <button className="primary"><Pixel name="catalog"/>검색</button>
      </div>
    </form>
    {expanded && <Examples examples={options.examples} onChoose={find}/>}
    <button className="explore-toggle" ref={expand} aria-expanded={expanded}
      aria-controls="browse-axes" onClick={()=>setExpanded(!expanded)}>
      <Pixel name="leaf"/>{expanded?'종류·목적 접기':'종류·목적 선택하기'}
    </button>
    <div hidden={!expanded} id="browse-axes">
      <Browse options={options} params={params} apply={change} branches={branches}
        toggle={id=>setBranches(list=>list.includes(id)?list.filter(k=>k!==id):[...list,id])}/>
      <p>여러 개를 고를 수 있어요. 같은 분류 안에서는 하나라도, 종류·세부 분류·목적 사이는 모두 맞는 도구를 찾습니다.</p>
    </div>
    <div className="chosen">
      <h2>선택 조건</h2>
      <button className="clear-filters" onClick={reset}>초기화</button>
      {active.length===0 ? <span>전체</span> : active.map(filter=>
        <button key={filter.key+':'+filter.id} aria-label={axisName(filter,options)+' · '+filter.name+' 조건 해제'}
          onClick={()=>remove(filter)}><small>{axisName(filter,options)}</small> {filter.name}<span aria-hidden="true">×</span></button>)}
      <label>정렬<select aria-label="정렬" value={params.get('sort') || 'name'}
        onChange={event=>change('sort',event.target.value)}>
        <option value="name">이름순</option><option value="id">기본 순서</option>
      </select></label>
    </div>
  </section>
}
