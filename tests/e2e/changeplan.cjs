const assert=require('node:assert/strict')
const key=()=>crypto.randomUUID()
// Isolated server only: creates workspace-owned synthetic QA records.
const port=Number(process.argv[2])
assert(Number.isInteger(port) && port>0 && port<=65535)
const root='http://127.0.0.1:'+port+'/api/v1/'
async function call(method,route,status,body,rev){
  const headers={'Content-Type':'application/json','Idempotency-Key':key()}
  if(rev!==undefined)headers['If-Match']='"'+rev+'"'
  const reply=await fetch(root+route,{method,headers,body:JSON.stringify(body)})
  const value=reply.status===204 ? null : await reply.json()
  assert.equal(reply.status,status,JSON.stringify(value).slice(0,180))
  return value
}


async function run(){
  const get=route=>call('GET',route,200)
  const create=(route,data,revision)=>call('POST',route,201,data,revision)
  const room=await create('environments',{name:key(),purpose:'directed setup'})
  const shared=await create('environments',{name:key(),purpose:'second workspace role'})
  const path='environments/'+room.id, list=path+'/plans'
  const source={kind:'fixture',rights:'private review only',checkedOn:'2025-01-01'}
  const bill={kind:'once',paymentKey:key(),amount:'0',currency:'KRW',due:'2025-03-01',source}
  const assets=[]
  for (const type of ['physical','software','ai','service','physical','service']) {
    assets.push(await create('assets',{name:key(),version:'1.0',type,charges:[bill]}))
  }
  const [a,b,c,d,owned,archived]=assets
  for (const [i,row] of [a,b,c,d].entries()) {
    await create(path+'/assets',{assetId:row.id,role:'active '+i},i)
  }
  await create('environments/'+shared.id+'/assets',{assetId:a.id,role:'other'},0)
  await call('DELETE','assets/'+archived.id,204,undefined,0)
  const base=await call('PATCH',path,200,{name:room.name,purpose:room.purpose,
    tasks:[{name:'music export',conditions:['format'],assetIds:[a.id,b.id]}],
    relations:[{kind:'uses',fromAssetId:a.id,toAssetId:b.id}]},4)
  const item=(await get('catalog/items?limit=1'))[0]
  const original=async()=>Promise.all([get(path+'?view=current'),get('environments/'+shared.id+'?view=current'),
    ...(assets.map(row=>get('assets/'+row.id))),get('catalog/items/'+item.id),get('assets?limit=100&sort=id')])
  const real=await original()
  const remove={kind:'remove',targetId:b.id}
  const update={kind:'update',targetId:c.id,candidate:{name:c.name,type:c.type,version:'2.0'}}
  const manual={kind:'add',role:'audio',candidate:{name:key(),type:'service',charges:[bill]},conditions:['check input'],source}
  const existing={kind:'replace',targetId:a.id,existingId:owned.id,role:'screen',proposedCharges:[bill]}
  const catalog={kind:'add',role:'reading',candidate:{itemId:item.id,name:item.name,type:item.type}}
  const changes=[manual,existing,remove,update,catalog]
  const draft={name:key(),changes,baseRevision:base.revision}
  const invalid=(status,...rows)=>call('POST',list,status,{...draft,changes:rows})
  await invalid(409,remove,remove)
  await invalid(409,update,{kind:'remove',targetId:c.id})
  await invalid(409,manual,manual)
  await invalid(409,existing,{kind:'add',existingId:owned.id,role:'again'})
  await invalid(409,{...existing,existingId:archived.id})
  await invalid(409,{...existing,existingId:b.id})
  await invalid(404,{...update,targetId:owned.id})
  await invalid(404,{...catalog,candidate:{...catalog.candidate,itemId:key()}})
  await invalid(400,{...catalog,candidate:{...catalog.candidate,type:item.type==='ai'?'service':'ai'}})
  await invalid(400,{...catalog,candidate:{...catalog.candidate,name:'tampered'}})
  await invalid(400,{...manual,existingId:owned.id})
  await invalid(400,{...manual,proposedCharges:[bill]})
  await invalid(400,{...manual,role:' '})
  await invalid(400,{...remove,candidate:manual.candidate})
  await invalid(400,{...remove,kind:'apply'})
  await invalid(400,{...manual,candidate:{name:'x',type:'not-supported'}})
  await invalid(400,{...manual,candidate:{...manual.candidate,charges:[{...bill,amount:'-1'}]}})
  await invalid(400,{...manual,conditions:[' ']})
  await invalid(400,{...manual,candidate:{...manual.candidate,checks:[]}})
  await call('POST',list,409,{...draft,baseRevision:999})
  assert.deepEqual(await get(list),[])
  let saved=await create(list,draft)
  const route='plans/'+saved.id
  assert.equal(saved.state,'comparable')
  assert.deepEqual(saved.changes[0].candidate.charges,[bill])
  assert.deepEqual(saved.lines[1].tasks,['music export'])
  assert.deepEqual(saved.lines[1].relations,base.relations)
  assert.equal(saved.lines[1].existing.id,owned.id)
  assert.deepEqual(saved.changes[1].proposedCharges,[bill])
  assert.equal(saved.lines[1].existing.charges,undefined)
  assert.equal(saved.lines[4].catalog.rights,item.source.rights)
  assert.equal(saved.lines[4].catalog.kind,item.source.kind)
  assert.equal(saved.changes[3].candidate.version,'2.0')
  assert.equal(saved.lines[3].before.version,'1.0')
  assert.equal(JSON.stringify(saved.base).includes('charges'),false)
  assert.equal(JSON.stringify(saved.lines).includes('evidence'),false)
  assert.deepEqual(await get(route),saved)
  const decision=(action,rev,more={})=>call('POST',route+'/decisions',200,{action,...more},rev)
  for (const action of ['resume','keep'])await call('POST',route+'/decisions',409,{action},0)
  await call('POST',route+'/decisions',400,{action:'defer',reason:' '},0)
  await call('POST',route+'/decisions',400,{action:'apply'},0)
  await call('DELETE',route,409,undefined,0)
  const amended=await call('PATCH',route,200,{...draft,name:'B'+key()},0)
  assert.equal(amended.state,'draft')
  const held=await decision('defer',1,{reason:'later',nextCheck:'confirm scope'})
  assert.equal(held.state,'deferred')
  const back=await decision('resume',2)
  assert.equal(back.state,'comparable')
  assert.equal(back.decisions.length,2)
  await decision('cancel',3)
  assert.deepEqual(await original(),real)
  const empty=await create(list,{name:'A'+key(),baseRevision:base.revision,changes:[]})
  const first=await fetch(root+list+'?limit=1&sort=name')
  assert.equal((await first.json())[0].id,empty.id)
  assert.equal(first.headers.get('Next-Cursor'),empty.id)
  assert.equal((await get(list+'?sort=name&cursor='+empty.id))[0].id,saved.id)
  assert.equal((await get(list+'?q='+empty.name)).length,1)
  await call('DELETE','plans/'+empty.id,204,undefined,0)
  assert.deepEqual(await original(),real)
  const drift=await create(list,draft)
  const env=await call('PATCH',path,200,{name:room.name,purpose:'new goal',roles:[{assetId:a.id,role:'renamed'}]},base.revision)
  const change=await get('plans/'+drift.id)
  assert.equal(change.state,'stale')
  assert.equal(change.revision,0)
  assert.deepEqual(change.base,drift.base)
  assert.equal(change.differences.length,2)
  const versions=Object.fromEntries([a,b,c,d,owned].map(row=>[row.id,row.revision]))
  await call('PATCH','plans/'+drift.id,409,{...draft,refreshBase:true,baseRevision:env.revision,assetRevisions:{...versions,[a.id]:2}},0)
  const fresh=await call('PATCH','plans/'+drift.id,200,{...draft,refreshBase:true,baseRevision:env.revision,assetRevisions:versions},0)
  assert.equal(fresh.baseRevision,env.revision)
  await call('DELETE','assets/'+owned.id,204,undefined,0)
  assert.equal((await get('plans/'+drift.id)).state,'stale')
  assert.deepEqual(await get('environments/'+shared.id),real[1].environment)
  console.log('PASS real plan-only mutation, four kinds, three sources, charge, linkage, decisions, drift, invalid inputs, receipts and cursor')
}
run()
