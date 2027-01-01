// Isolated synthetic MySQL and loopback UI only. No public writes.
const assert=require('node:assert/strict')
const {chromium}=require('../../frontend/node_modules/playwright')
const {example,period,get}=require('./comparison.cjs')
const port=Number(process.argv[3])
assert(process.env.WITHLY_SYNTHETIC==='yes' && Number.isInteger(port) && port>1024 && port<=65535)

;(async()=>{
  const v=await example('software')
  const first=await v.analyze(period)
  const initial=await get(v.path)
  const path='/environments/'+v.plan.environmentId+'/'+v.path
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const p=await browser.newPage()
    p.setDefaultTimeout(6000)
    const url='http://127.0.0.1:'+port+path
    const action=p.getByRole('button',{name:'다시 비교하기',exact:true})
    const alert=p.getByRole('alert')
    const keep=p.getByRole('button',{name:'유지안 선택',exact:true})
    const end=p.locator('.comparison [name=endExclusive]')
    const result=p.locator('.comparison-pair')
    const keys=[]
    p.on('request',r=>{if(r.url().endsWith('/analysis'))keys.push(r.headers()['idempotency-key'])})
    await p.goto(url)
    await keep.waitFor()
    let saved=await result.innerText()
    let savedEnd=period.endExclusive
    const next='2027-08-01'
    async function failure(message,expected,staleBase=false){
      const input=await end.inputValue()
      const reply=expected?p.waitForResponse(r=>r.url().endsWith('/analysis')):null
      await action.click()
      const response=await reply
      if(response)assert.equal(response.status(),expected)
      await alert.waitFor()
      const label=await alert.innerText()
      assert.match(label,message)
      assert.doesNotMatch(label,/fetch|TypeError|secret|stack|내부 예외/i)
      assert.equal(await end.inputValue(),input)
      assert.equal(await result.innerText(),saved)
      assert(await action.isEnabled())
      assert.equal(await keep.count(),Number(!staleBase && input===savedEnd))
      console.log('PASS',expected||'offline',label)
      if(response)return response.json()
    }
    for(const [status,pattern] of [[0,/네트워크/],[400,/시작일과 종료일/],[409,/다시 조회/],[405,/읽기 전용/],[503,/서버 오류/]]){
      await end.fill(status===0?period.endExclusive:next)
      await p.route('**/analysis',r=>status?r.fulfill({status,json:{message:'내부 예외 secret stack'}}):r.abort('failed'),{times:1})
      await failure(pattern,status)
    }
    assert.deepEqual(await get(v.path),initial)
    // A real offline request never reaches Spring.
    await p.context().setOffline(true)
    try{await failure(/네트워크/)}finally{await p.context().setOffline(false)}
    // A five-digit year is a valid Chrome date but outside the API period.
    await p.locator('.comparison [name=start]').fill('10000-01-01')
    await end.fill('10001-01-01')
    await failure(/시작일과 종료일/,400)
    await p.locator('.comparison [name=start]').fill(period.start)
    await end.fill(next)
    assert.deepEqual(await get(v.path),initial)
    const retry=async()=>{
      const reply=p.waitForResponse(r=>r.url().endsWith('/analysis'))
      await action.click()
      const response=await reply
      assert.equal(response.status(),201)
      const data=await response.json()
      await keep.waitFor()
      assert.equal(await alert.count(),0)
      assert.equal(await end.inputValue(),data.period.endExclusive)
      assert.deepEqual((await get(v.path)).latestComparison,data)
      assert.notEqual(data.id,first.id)
      return data
    }
    // Lose a real 201 after the server commits. Retry must reuse its receipt.
    await p.route('**/analysis',async r=>{
      const reply=await r.fetch()
      assert.equal(reply.status(),201)
      await r.abort()
    },{times:1})
    await failure(/네트워크/)
    const stored=await get(v.path)
    assert.equal(stored.revision,2)
    assert.deepEqual(await retry(),stored.latestComparison)
    assert(keys.at(-1)&&keys.at(-1)===keys.at(-2))
    assert.deepEqual(await get(v.path),stored)
    console.log('PASS lost 201 and replay',url)
    saved=await result.innerText()
    savedEnd=next
    await v.analyze(period,2)
    assert.equal((await failure(/다시 조회/,409,true)).code,'STALE_BASE')
    await p.getByRole('button',{name:'다시 조회',exact:true}).click()
    await p.waitForFunction(date=>document.querySelector('[name=endExclusive]')?.value===date,period.endExclusive)
    await end.fill(next)
    await retry()
    console.log('PASS actual conflict, reload and new result')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
