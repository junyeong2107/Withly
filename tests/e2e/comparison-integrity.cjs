// Only for a loopback QA server backed by a new synthetic schema.
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const fs=require('node:fs')
const {period,post,change,get,charge,call}=require('./comparison.cjs')
const mode=process.argv[3]
const file=process.argv[4]
if(require.main===module)assert(['before','after','legacy'].includes(mode))
if(require.main===module)assert(/^\.tmp\/[a-z0-9_-]+\.json$/i.test(file))
const tag=()=>randomUUID().slice(0,7)
const due='2027-01-01'
const pathOf=v=>'/environments/'+v.plan.environmentId+'/'+v.path
const key=s=>s.split('/').at(-1)
const planOf=url=>'plans/'+key(url)
const submit=(url,rev,status=201,token)=>call('POST',planOf(url)+'/analysis',period,rev,status,token)
const keep=(url,rev,row,status=200,token)=>call('POST',planOf(url)+'/decisions',
  {action:'keep',comparisonId:row.id,reason:'가상 판단 유지'},rev,status,token)
const tool=(name,charges=[])=>({name,type:'software',version:'1.0',model:'기준',charges})
const owned=(name,cost=[])=>post('assets',tool(name+' '+tag(),cost))
const config=(room,tasks=[],relations=[])=>({name:room.name,purpose:room.purpose,tasks,relations})
const edge=(a,b,kind='uses')=>({kind,fromAssetId:a.id,toAssetId:b.id})
const task=(name,t,condition)=>({name,conditions:[condition],assetIds:[t.id]})
async function room(title,links){
  const r=await post('environments',{name:title+' '+tag(),purpose:'가상 편집'})
  const path='environments/'+r.id
  for(const [i,[asset,role]] of links.entries())await post(path+'/assets',{assetId:asset.id,role},i)
  return {...r,path}
}
async function draft(r,baseRevision,row){
  const input={baseRevision,changes:[row]}
  const plan=await post(r.path+'/plans',input)
  return {plan,input,path:'plans/'+plan.id}
}
async function linked(){
  const a=await owned('문서 편집기',[charge('5000','공유 월계약','monthly')])
  const b=await owned('교정기'),c=await owned('인쇄기')
  const primary=await room('원고 환경',[[a,'작성']])
  const other=await room('편집 환경',[[a,'공유 작성'],[b,'교정'],[c,'인쇄']])
  const direct=task('교정 요청',a,'PDF')
  const separate=task('별도 발송',b,'복사')
  const setup=config(other,[direct,separate],[edge(a,b),edge(b,c)])
  await change(other.path,setup,3)
  const patch={kind:'update',targetId:a.id,candidate:{type:'software',name:a.name,version:'1.1'}}
  const v=await draft(primary,1,patch)
  return {a,b,c,primary,other,direct,separate,setup,patch,v}
}
const price=(note,amount,kind='once',overrides={})=>({
  ...charge(amount,'같은 청구',kind,due),source:{...charge('0','기준').source,rights:note},...overrides})
const known=()=>price('근거 가','100')
const foreign=()=>price('근거 나','8','once',{currency:'USD'})
const absent=()=>price('근거 다',null)
async function priced(rows){
  const asset=await owned('계약 도구',[...rows,charge('55','정상 계약')])
  const r=await room('과금 비교',[[asset,'계약 확인']])
  const v=await draft(r,1,{kind:'add',role:'별도 기능',candidate:tool('무료 후보 '+tag(),[charge('0','명시적 무료')])})
  const path=pathOf(v)
  const record=await submit(path,0)
  assert.deepEqual((await get(v.path)).latestComparison,record)
  return {path,record,asset}
}
const brief=r=>r.baseline.cost.rows.filter(x=>x.paymentKey==='같은 청구')
  .map(x=>[x.source.rights,x.currency,x.amount??null,x.category])
async function previous(){
  assert(!fs.existsSync(file))
  const {v,other,a,b,c,direct,setup}=await linked()
  const path=pathOf(v)
  const first=await submit(path,0)
  const stored=await get(v.path)
  await change(other.path,{...setup,tasks:[{...direct,conditions:['SVG']},setup.tasks[1]]},4)
  const live=await get(v.path)
  const lines=first.proposed.directImpacts.join(' / ')
  const cases={shared:path}
  console.log('D01 same name PDF=>SVG',stored.validity,live.validity,live.state)
  console.log('D02 neighbor, indirect',lines.includes(b.name),lines.includes(c.name))
  assert.equal(live.validity,'valid')
  assert(!lines.includes(b.name))
  await change(other.path,setup,5)
  await change(other.path,{...setup,relations:[edge(b,a),edge(b,c)]},6)
  assert.equal((await get(v.path)).validity,'valid')
  console.log('D01 A->B to B->A: valid')
  await change(other.path,setup,7)
  for(const [id,rows] of Object.entries({mixed:[known(),foreign()],unknown:[known(),absent()],
    reverse:[foreign(),known()],legacy:[known(),known()]})){
    const {path,record}=await priced(rows)
    cases[id]=path
    console.log('D03',id,record.baseline.cost.status,JSON.stringify(brief(record)))
    if(id!=='legacy')assert.equal(brief(record).length,1)
  }
  fs.writeFileSync(file,JSON.stringify(cases),{flag:'wx'})
}
async function legacy(){
  for(const [label,path] of Object.entries(JSON.parse(fs.readFileSync(file)))){
    const view=await get(planOf(path))
    assert.equal(view.validity,'expired')
    assert.equal(view.latestComparison.ruleVersion,'P05-P08/09.7.1')
    await keep(path,view.revision,view.latestComparison,409)
    console.log('old',label,view.validity,view.state)
  }
}
async function verify(){
  const paths={}
  const {v,other,a,b,c,direct,separate,setup}=await linked()
  paths.shared=pathOf(v)
  const first=await submit(paths.shared,0)
  const text=first.proposed.directImpacts.join(' ')
  assert(text.includes(b.name)&&text.includes('→ 사용함 →')&&text.includes('PDF')&&text.includes(direct.name))
  assert(!text.includes(c.name)&&!text.includes(separate.name))
  let rev=4
  const check=async (values,stale)=>{
    await change(other.path,{...setup,...values},rev++)
    const view=await get(v.path)
    assert.equal(view.revision,1)
    assert.equal(view.baseRevision,1)
    assert.deepEqual(view.differences,[])
    assert.equal(view.validity,stale?'expired':'valid')
    assert.equal(view.state,stale?'stale':'comparable')
    assert.deepEqual(view.latestComparison,first)
    if(stale){
      assert.equal((await keep(paths.shared,1,first,409)).code,'INVALID_STATE')
      assert.equal((await submit(paths.shared,1,409)).code,'INVALID_STATE')
      assert.deepEqual(await get(v.path),view)
    }
  }
  await check({tasks:[direct,{...separate,conditions:['메일']}]},false)
  await check({relations:[edge(a,b),edge(c,b)]},false)
  await check({relations:[edge(a,b)]},false)
  await check({relations:[edge(a,b,'depends'),edge(b,c)]},true)
  await check({tasks:[{...direct,assetIds:[a.id,b.id]},separate]},true)
  await check({relations:[]},true)
  await check({relations:[edge(a,b),edge(a,c)]},true)
  await check({relations:[edge(b,a)]},true)
  await check({tasks:[separate]},true)
  await check({roles:[{assetId:a.id,role:'새 역할'}]},true)
  await check({roles:[{assetId:a.id,role:'공유 작성'}]},false)
  await check({tasks:[{...direct,conditions:['SVG']},separate]},true)
  console.log('D01/D02 stale',v.path,first.id,rev)
  await change(v.path,{...v.input,refreshBase:true,assetRevisions:{[a.id]:0}},1)
  const live=await get(v.path)
  const token=randomUUID()
  const next=await submit(paths.shared,live.revision,201,token)
  assert.deepEqual(await submit(paths.shared,live.revision,201,token),next)
  assert.notEqual(next.id,first.id)
  assert(next.proposed.directImpacts.join(' ').includes('SVG'))
  assert.equal((await get(v.path)).validity,'valid')
  const saved=await keep(paths.shared,next.planRevision,next)
  assert.equal(saved.state,'kept')
  assert.deepEqual(saved.latestComparison,next)
  console.log('D01 refreshed, replay, kept',next.id,saved.revision)
  const usage=price('수량 미입력','100','usage',{unit:'쪽'})
  const proof=price('근거 없음','100','once',{source:{kind:'unknown',rights:'미확인'}})
  const undated=price('미확인 날짜','100','once',{source:{kind:'user',rights:'근거 날짜 누락'}})
  const metered=(rights,unitPrice,quantity)=>price(rights,unitPrice,'usage',{unit:'쪽',quantity})
  const cases=[
    ['unitConflict',[metered('단가 가','10','10'),metered('단가 나','20','5')],'conflict','55'],
    ['equivalent',[metered('표기 가','10.00','10'),metered('표기 나','10','10.0')],'duplicate','155'],
    ['undated',[known(),undated],'unknown','55'],
    ['mixed',[known(),foreign()],'suspended','55'],
    ['unknown',[known(),absent()],'unknown','55'],
    ['reverse',[foreign(),known()],'suspended','55'],
    ['reverseMissing',[absent(),known()],'unknown','55'],
    ['usage',[known(),usage],'unknown','55'],
    ['proof',[known(),proof],'unknown','55'],
    ['conflict',[known(),price('근거 라','200')],'conflict','55'],
    ['duplicate',[known(),price('근거 마','100.0')],'duplicate','155'],
    ['separate',[known(),price('근거 바','100','once',{due:'2027-01-02'})],'included','255']
  ]
  for(const [id,rows,category,sum] of cases){
    const {record,path}=await priced(rows)
    paths[id]=path
    for(const side of [record.baseline,record.proposed]){
      const group=side.cost.rows.filter(r=>r.paymentKey==='같은 청구')
      assert.equal(group.length,rows.length)
      if(!['duplicate','included'].includes(category))assert.equal(record.deltaKRW,null)
      assert.equal(side.cost.roundedKRW,sum)
      assert.equal(side.cost.status,category==='suspended'?'suspended':['included','duplicate'].includes(category)?'complete':'partial')
      assert.deepEqual(group.map(r=>r.category).sort(),[category,category==='duplicate'?'included':category].sort())
      for(const input of rows){
        const entry=group.find(r=>r.source.rights===input.source.rights)
        for(const k of ['amount','quantity','unit','currency','kind','due','paymentKey'])
          assert.equal(entry.input[k]??null,input[k]??null)
        assert.deepEqual(entry.source,input.source)
      }
    }
    console.log(id,record.id,record.baseline.cost.status,sum,JSON.stringify(brief(record)))
  }
  fs.writeFileSync(file,JSON.stringify(paths),{flag:'wx'})
}
module.exports={linked,priced,known,submit,keep,pathOf}
if(require.main===module)(async()=>{
  if(mode==='before')await previous()
  else if(mode==='legacy')await legacy()
  else await verify()
})().catch(e=>{console.error(e);process.exitCode=1})
