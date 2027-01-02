const assert=require('node:assert/strict')
const {chromium}=require('../../frontend/node_modules/playwright')
const fs=require('node:fs')
const root='http://127.0.0.1:'+Number(process.argv[2])
const mode=process.argv[3],cases=JSON.parse(fs.readFileSync(process.argv[4]))
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const api=path=>'/api/v1/plans/'+path.split('/').at(-1)
async function visit(p,entry){
  const path=entry.path
  const reply=await p.request.get(root+api(path))
  assert.equal(reply.status(),200)
  const body=await reply.json()
  await p.goto(root+path)
  await p.locator('.comparison').waitFor()
  return body
}
const group=p=>p.getByRole('region',{name:'공유 기준 변경 내역'})
const keep=p=>button(p,'유지안 선택')
async function visible(p,name,entry){
  const plan=await visit(p,entry)
  if(name==='control'){
    await keep(p).waitFor()
    assert.equal(await group(p).count(),0)
    return
  }
  if(entry.comparisonId)assert.equal(plan.latestComparison.id,entry.comparisonId)
  const section=group(p)
  const all=section.locator('[data-field]')
  await section.waitFor()
  assert.equal(await all.count(),plan.sharedChanges.length)
  assert.equal(await keep(p).count(),0)
  async function inspect(){
    for(const [i,change] of plan.sharedChanges.entries()){
      const line=all.nth(i)
      const target=change.target
      const block=line.locator('xpath=..')
      for(const [attr,id] of Object.entries({environment:target.environmentId,anchor:target.assetId,peer:target.neighborId})){
        if(!id)continue
        assert.equal(await block.getAttribute('data-'+attr),id)
        assert((await block.innerText()).includes(id.slice(0,8)))
      }
      assert.equal(await line.getAttribute('data-field'),change.field)
      if(change.field==='sharing'){
        assert((await line.innerText()).includes('미기록'))
        continue
      }
      for(const side of ['before','after']){
        const value=change[side]
        const node=line.locator('[data-side='+side+']')
        const text=await node.innerText()
        if(!value){
          assert(text.includes(change.action==='unrecorded'?'미기록':'해당 없음'),text)
        }else if(value.task){
          assert(text.includes(value.task.name))
          for(const k of value.task.conditions)assert(text.includes(k),text)
          assert.deepEqual(await node.locator('[data-asset]').evaluateAll(xx=>xx.map(e=>e.dataset.asset)),value.task.assetIds)
        }else if(value.relation){
          const r=value.relation
          assert.deepEqual(await node.locator('[data-asset]').evaluateAll(xx=>xx.map(e=>e.dataset.asset)),[r.fromAssetId,r.toAssetId])
          assert(text.includes({uses:'사용함',depends:'의존함',installed:'설치됨'}[r.kind]),text)
        }else if(change.field==='status')assert(text.includes(value.text==='owned'?'보유':'보관'),text)
        else assert(text.includes(value.text??'미입력'),text)
      }
    }
  }
  await inspect()
  await button(p,'기준 갱신 검토').click()
  const approve=button(p,'현재 기준으로 갱신')
  await approve.waitFor()
  assert.equal(await keep(p).count(),0)
  assert(await section.evaluate((el,b)=>el.getBoundingClientRect().bottom<=b.getBoundingClientRect().top,await approve.elementHandle()))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert(await all.evaluateAll(rows=>rows.every(el=>el.scrollWidth<=el.clientWidth+1)))
  if(name==='multiple'){
    assert.equal(await all.count(),14)
    assert(!((await section.innerText()).includes('별도 발송')))
  }
  console.log('Chrome evidence',p.viewportSize().width,name,plan.latestComparison.id.slice(0,8),await all.count())
  await button(p,'돌아가기').click()
  if(name==='multiple'||name==='saved')await button(p,'기준 갱신 검토').waitFor()
}
async function failure(page){
  const f=cases.fail
  const value=await visit(page,f)
  const section=group(page)
  const old=await section.innerText()
  const previous=await page.locator('[data-pair=cost]').innerText()
  const ctx=page.context()
  await ctx.setOffline(true)
  try{
    await button(page,'다시 조회').click()
    await page.getByRole('alert').first().waitFor()
    assert.equal(await section.innerText(),old)
    assert.equal(await page.locator('[data-pair=cost]').innerText(),previous)
    assert.equal(await keep(page).count(),0)
    await button(page,'기준 갱신 검토').click()
    await button(page,'현재 기준으로 갱신').click()
    await page.getByRole('alert').first().waitFor()
    assert.equal(await section.innerText(),old)
    assert.equal(await keep(page).count(),0)
  }finally{await ctx.setOffline(false)}
  await button(page,'돌아가기').click()
  await button(page,'다시 조회').click()
  await button(page,'기준 갱신 검토').click()
  const {change,get}=require('./comparison.cjs')
  const asset=await get('assets/'+f.anchor)
  await change('assets/'+f.anchor,{version:'기준 조회 이후'},asset.revision)
  const res=page.waitForResponse(r=>r.request().method()==='PATCH' && r.url().endsWith(api(f.path)))
  await button(page,'현재 기준으로 갱신').click()
  const conflict=await res
  assert.equal(conflict.status(),409)
  await page.getByRole('alert').first().waitFor()
  assert.equal(await section.innerText(),old)
  assert.equal(await keep(page).count(),0)
  await button(page,'돌아가기').click()
  assert.equal(await page.locator('[data-pair=cost]').innerText(),previous)
  const check=await get('plans/'+value.id)
  assert.equal(check.revision,value.revision)
  assert.deepEqual(check.latestComparison,value.latestComparison)
  assert.deepEqual(check.sharedChanges,value.sharedChanges)
  console.log('real offline GET + refresh, 409',value.id,(await conflict.json()).code)
}
async function success(p){
  const f=cases.multiple
  const original=await visit(p,f)
  await button(p,'기준 갱신 검토').click()
  const patch=p.waitForResponse(r=>r.request().method()==='PATCH' && r.url().endsWith(api(f.path)))
  await button(p,'현재 기준으로 갱신').click()
  const refreshed=await patch
  assert.equal(refreshed.status(),200)
  const input=await refreshed.json()
  assert.equal(input.revision,2)
  assert.deepEqual(input.latestComparison,original.latestComparison)
  assert.equal(input.validity,'expired')
  assert.deepEqual(input.sharedChanges,[])
  await button(p,'다시 비교하기').waitFor()
  assert.equal(await keep(p).count(),0)
  assert.equal(await group(p).count(),0)
  const analysis=p.waitForResponse(r=>r.url().endsWith('/analysis')&&r.request().method()==='POST')
  await button(p,'다시 비교하기').click()
  const result=await analysis
  assert.equal(result.status(),201)
  const row=await result.json()
  assert.notEqual(row.id,f.comparisonId)
  assert.equal(row.planRevision,3)
  await keep(p).waitFor()
  const latest=await (await p.request.get(root+api(f.path))).json()
  assert.equal(latest.validity,'valid')
  assert.deepEqual(latest.latestComparison,row)
  assert.deepEqual(latest.sharedChanges,[])
  const live=row.snapshot.directSharing[f.anchor].find(x=>x.usage.environmentId===f.other)
  assert(live.tasks.some(x=>x.conditions.includes('교정 완료')))
  assert.equal(live.neighbors.find(x=>x.edge.fromAssetId===f.peer).status,'archived')
  await keep(p).click()
  await button(p,'유지 기록').waitFor()
  console.log('refresh 200 then 201 and keep form restored',row.id)
}

async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    console.log(browser.version())
    for(const width of [390,1440]){
      const p=await browser.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390})
      p.setDefaultTimeout(6500)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      if(mode!=='before'){
        if(mode==='failure')await failure(p)
        else if(mode==='success')await success(p)
        else for(const [name,item] of Object.entries(cases))await visible(p,name,item)
        assert.deepEqual(errors,[])
        await p.close()
        if(mode==='success'||mode==='failure')break
        continue
      }
      const path=cases.path
      await p.goto(root+path)
      await button(p,'기준 갱신 검토').click()
      await button(p,'현재 기준으로 갱신').waitFor()
      const text=await p.locator('main').innerText()
      assert.equal(await button(p,'유지안 선택').count(),0)
      if(mode==='before'){
        assert(!text.includes('교정 2')&&!text.includes('3.0'))
        console.log('before',width,text.split('\n').filter(t=>t.includes('검증 필요')||t.includes('기준 갱신')||t.includes('공유 범위')))
      }
      assert.deepEqual(errors,[])
      await p.close()
    }
  }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
