import assert from 'node:assert/strict'
import test from 'node:test'
import {changeQuery,itemQuery,selections} from '../src/features/catalogQuery.js'

const kinds=[{id:'camera',name:'촬영',parent:'physical'},{id:'editor',name:'편집',parent:'software'}]
const base=()=>new URLSearchParams('type=physical&type=software&kind=camera&kind=editor&purpose=media&sort=id&limit=3&cursor=old')

test('removing a parent prunes only children outside the remaining scope',()=>{
  const current=base()
  const next=changeQuery(current,'type','physical',kinds)
  assert.deepEqual(next.getAll('type'),['software'])
  assert.deepEqual(next.getAll('kind'),['editor'])
  assert.deepEqual(next.getAll('purpose'),['media'])
  assert(!next.has('cursor'))
  assert.equal(current.get('cursor'),'old')
  const all=changeQuery(next,'type','software',kinds)
  assert(!all.has('type'))
  assert.deepEqual(all.getAll('kind'),['editor'])
})

test('all filter, sort and text edits invalidate paging without editing the source URL',()=>{
  for(const [field,value] of [['q','  A I  '],['type','ai'],['kind','camera'],['purpose','media'],['sort','name'],['limit','6']]){
    const next=changeQuery(base(),field,value,kinds)
    assert(!next.has('cursor'))
    if(field==='q')assert.equal(next.get('q'),'A I')
  }
  assert.equal(itemQuery(new URLSearchParams()),'limit=3&sort=name')
})

test('chosen conditions can be removed even when a bookmarked ID is no longer offered',()=>{
  const params=new URLSearchParams('kind=camera&kind=camera&purpose=unknown')
  const labels=selections(params,{types:[],kinds,purposes:[]})
  assert.equal(labels.length,2)
  assert.equal(labels[0].name,'촬영')
  assert.equal(changeQuery(params,'kind','camera',kinds).toString(),'purpose=unknown')
})
