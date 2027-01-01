const assert=require('node:assert/strict')
const {example,period,get}=require('./comparison.cjs')
const port=Number(process.argv[2])
const {chromium}=require('../../frontend/node_modules/playwright')
;(async()=>{
 const {plan,path}=await example('software')
 const url='http://127.0.0.1:'+port+'/environments/'+plan.environmentId+'/'+path
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({hasTouch:true})
  p.setDefaultTimeout(4400)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const btn=name=>p.getByRole('button',{name,exact:true})
  const click=name=>btn(name).click()
  const wait=()=>p.waitForLoadState('networkidle')
  const measured=[]
  async function measure(title){
    for(const width of [1920,1440,1280,1024,768,430,390,360]){
      await p.setViewportSize({width,height:width===1920?993:844})
      await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
      const r=await p.evaluate(()=>{
        const root=document.querySelector('.comparison')
        const boxes=[...root.querySelectorAll('section,fieldset,summary,button,input,p,dd,h3,li')].filter(el=>el.clientWidth>0&&el.clientHeight>0)
        const out=boxes.filter(el=>el.getBoundingClientRect().right>innerWidth+1||el.getBoundingClientRect().left<-1||(!el.matches('input,summary')&&el.scrollWidth>el.clientWidth+3))
        return {w:innerWidth,h:innerHeight,doc:document.documentElement.scrollWidth,issues:out.map(e=>e.tagName+' '+e.textContent.slice(0,16)),
          pair:[...root.querySelectorAll('.comparison-side')].map(e=>[e.clientWidth,e.clientHeight]),ids:/[0-9a-f]{8}-[0-9a-f]{4}-|\[[0-9a-f]{6}\]|draft-\d|revision/i.test(root.innerText)}
      })
      measured.push({title,width,...r})
      console.log(title,width,r.doc,r.issues.length,r.ids,r.pair[0]?.[0],r.issues.slice(0,2))
    }
  }
  await p.goto(url);await wait()
  const form=p.locator('.comparison')
  await p.locator('[name=start]').fill(period.endExclusive)
  await p.locator('[name=endExclusive]').fill(period.start)
  await click('비교 결과 저장')
  await p.getByRole('alert').first().waitFor()
  await p.locator('[name=start]').fill(period.start)
  await p.locator('[name=endExclusive]').fill(period.endExclusive)
  const keys=[]
  await p.route('**/analysis',async route=>{
    keys.push(route.request().headers()['idempotency-key'])
    if(keys.length===1){const res=await route.fetch();assert.equal(res.status(),201);return route.abort()}
    await route.continue()
  })
  await click('비교 결과 저장')
  await p.getByRole('alert').first().waitFor()
  await btn('비교 결과 저장').focus()
  await p.keyboard.press('Enter')
  await btn('다시 비교하기').waitFor().catch(async e=>{console.log(errors.slice(0,3),keys.length,(await p.locator('body').innerText()).slice(0,197));throw e})
  assert(keys[0]&&keys[0]===keys[1])
  assert.equal((await get(path)).revision,1)
  await measure('partial-input')
  await p.locator('.comparison .assumption input[name=endedPayments]').tap()
  await btn('다시 비교하기').tap()
  await p.getByText(/90,000원/).first().waitFor()
  await p.locator('.comparison-side details').first().locator('summary').click()
  await measure('full')
  await btn('유지안 선택').tap()
  await click('유지 기록')
  await p.getByText('유지 결정',{exact:true}).first().waitFor()
  await p.reload()
  await p.getByText('종료 당시 기록',{exact:true}).waitFor()
  await measure('kept')
  assert.equal(await btn('계획 수정').count(),0)
  assert.deepEqual(errors,[])
  console.log('comparison metrics',JSON.stringify(measured))
  assert(measured.every(x=>x.w===x.width && x.doc===x.width && !x.ids&&!x.issues.length))
  console.log('PASS UI comparison, loss, retry and keep',url)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
