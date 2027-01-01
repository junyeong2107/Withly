// Synthetic loopback API and UI only. The last two arguments are read-only builds.
const assert=require('node:assert/strict')
const {chromium}=require('../../frontend/node_modules/playwright')
const {example,period,charge,get}=require('./comparison.cjs')
const site=port=>{
  assert(Number.isInteger(+port)&&port>1024&&port<=65535)
  return 'http://127.0.0.1:'+port
}

async function detail(page,url){
  await page.goto(url)
  await page.locator('.comparison-side').first().waitFor({timeout:5000}).catch(async err=>{
    console.error(url)
    throw err
  })
  const values=[]
  for(const side of await page.locator('.comparison-side').all()){
    const details=side.locator('details').first()
    await details.locator('summary').click()
    values.push(await details.locator('.note-line p:first-of-type').allTextContents())
  }
  return values
}

;(async()=>{
  const chrome=await chromium.launch({channel:'chrome'})
  try{
    const p=await chrome.newPage()
    const api=site(process.argv[2])
    const ui=site(process.argv[3])
    const demo=JSON.parse(require('node:fs').readFileSync(process.argv[4],'utf8'))
    assert(demo.valid && demo.kept && demo.expired && demo.cancelled)
    for(const path of Object.values(demo)){
      const id=path.split('/').pop()
      const load=async port=>(await p.request.get(site(port)+'/api/v1/plans/'+id)).json()
      const old=await load(process.argv[5])
      const now=await load(process.argv[6])
      const before=old.latestComparison,after=now.latestComparison
      if(path===demo.valid){
        const oldLines=await detail(p,site(process.argv[5])+path)
        assert(oldLines[0].some(x=>x.startsWith('자산 연결 확인 필요')))
      }
      const rendered=await detail(p,site(process.argv[6])+path)
      for(const [index,key] of ['baseline','proposed'].entries()){
        const tools=[...after.baseline.tools,...after[key].tools]
        const rows=after[key].cost.rows
        assert.equal(rows.length,rendered[index].length)
        rows.forEach((row,i)=>{
          const asset=tools.find(t=>t.name+' · '+t.id===row.asset)
          assert(asset)
          assert(rendered[index][i].startsWith(asset.name+' · '))
          const prior=before[key].cost.rows[i]
          if(prior.asset!==row.asset){
            assert.equal(prior.asset,asset.name+' · 예시')
            prior.asset=row.asset
          }
        })
      }
      assert.deepEqual(old,now)
      console.log('PASS saved',now.state,now.validity)
    }
    for(const kind of ['remove','replace']){
      const v=await example('software',kind)
      await v.analyze(period)
      const rows=await detail(p,ui+'/'+v.roomPath+'/'+v.path)
      assert(rows[0].every(x=>x.startsWith(v.original.name+' · ')))
      assert.equal(rows[1].filter(x=>x.startsWith(v.original.name+' · ')).length,6)
      if(kind==='replace')assert(rows[1].some(x=>x.startsWith(v.draft.changes[0].candidate.name+' · ')))
      console.log('PASS retained',kind)
    }
    const v=await example('software')
    const item=(await get('catalog/items?limit=1'))[0]
    const create=async (route,data,rev)=>{
      const r=await fetch(api+'/api/v1/'+route,{method:'POST',headers:{'content-type':'application/json',
        'idempotency-key':crypto.randomUUID(),...(rev==null?{}:{'if-match':'"'+rev+'"'})},body:JSON.stringify(data)})
      assert.equal(r.status,201,await r.clone().text())
      return r.json()
    }
    const name='결제 · 예시 (제거) · draft-1'
    const owned=await create('assets',{type:'software',name,charges:[charge('123','개인 계약')]})
    const plan=await create(v.roomPath+'/plans',{name:'세 출처',baseRevision:2,changes:[
      {kind:'add',role:'보유',existingId:owned.id},
      {kind:'add',role:'직접',candidate:{name,type:'software',charges:[charge('456','추가 계약')]}},
      {kind:'add',role:'목록',candidate:{type:item.type,itemId:item.id,name:item.name,charges:[charge('789','목록 계약')]}}
    ]})
    const path='plans/'+plan.id
    const report=await create(path+'/analysis',period,0)
    const url=ui+'/'+v.roomPath+'/'+path
    const [,lines]=await detail(p,url)
    for(const [key,label] of [['개인 계약',name+' · 보유'],['추가 계약',name+' · 직접'],['목록 계약',item.name]]){
      const i=report.proposed.cost.rows.findIndex(r=>r.paymentKey===key)
      assert(i>=0 && lines[i].startsWith(label+' · '),key+' '+lines[i])
    }
    assert.deepEqual((await get(path)).latestComparison,report)
    console.log('PASS catalog, owned, direct, duplicate names and unknown key')
  }finally{await chrome.close()}
})().catch(e=>{console.error(e.message.slice(0,430));process.exitCode=1})
