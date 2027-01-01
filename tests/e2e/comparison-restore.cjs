// Run against isolated synthetic data only. The second port is a read-only fixture gate.
const assert=require('node:assert/strict')
const {chromium}=require('../../frontend/node_modules/playwright')
const {example,period,get,charge}=require('./comparison.cjs')
const origin=port=>{
  assert(Number.isInteger(+port) && +port>1024 && +port<=65535)
  return 'http://127.0.0.1:'+port
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(6000)
    const writes=[]
    page.on('request',req=>{
      if(!['GET','HEAD'].includes(req.method())) writes.push(req)
    })
    const keep=page.getByRole('button',{name:'유지안 선택',exact:true})
    const mismatch=page.getByText(/저장한 조건과 입력/)
    const field=name=>page.locator('.comparison [name='+name+']').first()
    const compare=page.getByRole('button',{name:'다시 비교하기',exact:true})
    async function check(enabled,different=false){
      assert.equal(await keep.count()>0 && await keep.isEnabled(),enabled)
      assert.equal(await mismatch.count(),Number(different))
    }
    async function open(url){
      await page.goto(url)
      await page.locator('.comparison').waitFor()
    }
    const review=origin(process.argv[3])
    for(const [name,path] of Object.entries(JSON.parse(require('fs').readFileSync(process.argv[4])))){
      const plan=await (await page.request.get(review+'/api/v1/plans/'+path.split('/').pop())).json()
      await open(review+path)
      await check(name==='valid')
      console.log(name,plan.state,plan.validity)
    }
    const v=await example('software','replace',undefined,[charge('1000','추가 연 계약','yearly')])
    const endedPayments=['추가 연 계약','작업용 월 계약']
    const first=await v.analyze({...period,endedPayments})
    const url=origin(process.argv[2])+'/environments/'+v.plan.environmentId+'/'+v.path
    await open(url)
    const saved=await get(v.path)
    await check(true)
    for(const [name,value] of [['start','2027-01-02'],['endExclusive','2027-07-02']]){
      await field(name).fill(value)
      await check(false,true)
      await field(name).fill(period[name])
      await check(true)
    }
    const recovery=field('deductRecovery')
    await recovery.click()
    await check(false,true)
    await recovery.click()
    await check(true)
    const payments=page.locator('.comparison [name=endedPayments]')
    assert.equal(await payments.count(),2)
    for(const [index,restored] of [[0,false],[0,true],[1,false],[1,true]]){
      await payments.nth(index).click()
      await check(restored,!restored)
    }
    assert.equal(writes.length,0)
    assert.deepEqual(await get(v.path),saved)
    console.log('PASS restore dates, recovery and reversed payments, no writes')
    let release
    const gate=new Promise(resolve=>{release=resolve})
    let calls=0
    await page.route('**/analysis',async route=>{
      calls++
      if(calls===1) await gate
      if(calls<=2) return route.fulfill({status:503,json:{code:'SERVICE_UNAVAILABLE'}})
      return route.continue()
    })
    await compare.click()
    await page.getByText(/계산하고 있습니다/).waitFor()
    await check(false)
    release()
    await keep.waitFor()
    await check(true)
    await recovery.click()
    await compare.click()
    await page.waitForFunction(()=>!document.querySelector('.comparison fieldset').disabled)
    await check(false,true)
    assert.deepEqual(await get(v.path),saved)
    await compare.click()
    await page.getByText(/^예상 회수액 차감 ·/).waitFor()
    await keep.waitFor()
    await check(true)
    const current=await get(v.path)
    assert.notEqual(current.latestComparison.id,first.id)
    assert.equal(current.latestComparison.period.deductRecovery,true)
    await keep.click()
    await page.getByRole('button',{name:'유지 기록'}).click()
    await page.getByText('종료 당시 기록',{exact:true}).waitFor()
    await check(false)
    assert.equal(writes.length,4)
    const decision=writes.at(-1)
    assert.equal(decision.postDataJSON().comparisonId,current.latestComparison.id)
    assert.equal(decision.headers()['if-match'],'"'+current.revision+'"')
    assert(decision.headers()['idempotency-key'])
    assert.equal((await get(v.path)).state,'kept')
    console.log('PASS pending, failed same/different, new comparison and keep',url)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
