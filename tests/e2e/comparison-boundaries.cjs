// Run against a private, isolated MySQL fixture via the real loopback service.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {get,change,call}=require('./comparison.cjs')
const {linked,priced,known,submit,keep,pathOf}=require('./comparison-integrity.cjs')
const mode=process.argv[3],file=process.argv[4]
assert(['before','after','legacy','pending'].includes(mode))
assert(/^\.tmp\/[a-z0-9_-]+\.json$/i.test(file))
const checked=mode!=='before'
async function payments(paths){
  const original=known()
  const source=original.source
  const base={...original,source:{...source,edition:'v1',region:'KR',url:'https://example.invalid/a'}}
  const usage=q=>({...base,kind:'usage',amount:'0',unit:'쪽',quantity:q})
  const other={edition:'v2',region:'US',url:'https://example.invalid/z'}
  const cases={
    edition:[base,{...base,source:{...base.source,edition:'v2'}}],
    region:[base,{...base,source:{...base.source,region:'US'}}],
    url:[base,{...base,source:{...base.source,url:other.url}}],
    combined:[base,{...base,source:{...base.source,...other}}],
    identical:[base,base],
    free:[usage('10'),usage('20')],
    equivalent:[usage('10'),usage('10.0')]
  }
  for(const [name,list] of Object.entries(cases)){
    const reps=[]
    for(const [i,rows] of [list,[...list].reverse()].entries()){
      const {path,record}=await priced(rows)
      paths[name+i]=path
      for(const side of [record.baseline,record.proposed]){
        const cost=side.cost
        const group=cost.rows.filter(x=>x.paymentKey===base.paymentKey)
        assert.equal(group.length,2)
        const details=group.map(x=>x.input)
        for(const input of rows)assert(details.some(y=>y.quantity===input.quantity && y.source.edition===input.source.edition &&
          y.source.region===input.source.region && y.source.url===input.source.url))
        const conflict=checked && name==='free'
        assert.deepEqual(group.map(x=>x.category).sort(),conflict?['conflict','conflict']:['duplicate','included'])
        assert.equal(cost.roundedKRW,['free','equivalent'].includes(name)?'55':'155')
        assert.equal(cost.status,conflict?'partial':'complete')
        if(conflict)assert.equal(record.deltaKRW,null)
        reps.push(group.find(x=>x.category==='included')?.input)
      }
      console.log(name,i,record.id.slice(0,8),record.baseline.cost.status,
        record.baseline.cost.rows.filter(r=>r.paymentKey===base.paymentKey).map(r=>[r.category,r.input.source.edition,r.input.source.region,r.input.source.url.slice(-1),r.input.quantity]))
    }
    if(checked)for(const x of reps)assert.deepEqual(x,reps[0])
    else if(['edition','region','url','combined'].includes(name))assert.notDeepEqual(reps[0],reps[2])
  }
}
async function peers(paths){
  for(const [field,patch] of Object.entries({indirect:{model:'인쇄 변경'},charges:{charges:[known()]},
    model:{model:'교정 2'},version:{version:'3.0'},archive:null})){
    if(mode==='pending'&&['indirect','charges'].includes(field))continue
    const {a,b,c,v}=await linked()
    const url=pathOf(v)
    paths[field]=url
    const row=await submit(url,0)
    const asset=field==='indirect'?c:b
    const route='assets/'+asset.id
    if(patch)await change(route,patch,0)
    else await call('DELETE',route,null,0,204)
    const live=await get(route)
    const plan=await get(v.path)
    console.log(field,asset.id.slice(0,8),live.status,live.model,live.version,row.id.slice(0,8),plan.validity,plan.state)
    assert.deepEqual(plan.latestComparison,row)
    const expired=checked && !['indirect','charges'].includes(field)
    assert.equal(plan.validity,expired?'expired':'valid')
    if(expired){
      assert.equal((await keep(url,1,row,409)).code,'INVALID_STATE')
      if(mode==='pending')continue
      await change(v.path,{...v.input,refreshBase:true,assetRevisions:{[a.id]:0}},1)
      const current=await submit(url,2)
      const neighbor=current.snapshot.directSharing[a.id][0].neighbors[0]
      for(const k of ['model','version','status'])assert.equal(neighbor[k],live[k])
      assert.equal((await get(v.path)).validity,'valid')
    }
  }
}
;(async()=>{
  if(mode==='legacy'){
    for(const url of Object.values(JSON.parse(fs.readFileSync(file)))){
      const plan=await get('plans/'+url.split('/').pop())
      assert.equal(plan.validity,'expired')
      assert.equal(plan.latestComparison.ruleVersion,'P05-P08/09.7.7')
      await keep(url,1,plan.latestComparison,409)
    }
    console.log('legacy expired and keep rejected')
    return
  }
  assert(!fs.existsSync(file))
  const paths={}
  if(mode!=='pending')await payments(paths)
  await peers(paths)
  fs.writeFileSync(file,JSON.stringify(paths),{flag:'wx'})
})().catch(error=>{console.error(error);process.exitCode=1})
