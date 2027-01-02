// Reads only the synthetic records from comparison-audit.cjs. No response injection.
const assert=require('node:assert/strict')
const {chromium}=require('../../frontend/node_modules/playwright')
const port=Number(process.argv[2])
assert(Number.isInteger(port)&&port>1024&&port<=65535)
const cases=JSON.parse(require('fs').readFileSync(process.argv[3],'utf8'))
const url='http://127.0.0.1:'+port
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    console.log('Chrome',browser.version())
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
    page.setDefaultTimeout(7000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(!['GET','HEAD'].includes(req.method()))errors.push(req.method())})
    const shared=['I01-I05-update','I01-I05-remove','I01-I05-replace']
    const labels=process.argv[4]==='shared'?shared:['A01','A02','A06a','A06b','A05-update',...shared]
    for(const label of labels){
      const route=cases[label]
      assert.match(route,/^\/environments\/[a-f0-9-]+\/plans\/[a-f0-9-]+$/)
      const reply=await page.request.get(url+'/api/v1/plans/'+route.split('/').at(-1))
      assert.equal(reply.status(),200)
      const plan=await reply.json()
      const r=plan.latestComparison
      await page.goto(url+route)
      const panel=page.locator('.comparison')
      await panel.locator('[data-pair=cost]').waitFor()
      const content=await panel.innerText()
      assert(content.includes(r.canApply?'확인한 필수 조건에서 차단 항목이 없습니다.':'변경 전 해결하거나 확인할 조건이 남아 있습니다.'))
      assert(content.includes('실제 적용은 실행되지 않습니다.'))
      for(const field of ['compatibility','tasks']){
        const pair=panel.locator('[data-pair='+field+']')
        assert.equal(await pair.count(),1)
        assert.deepEqual(await pair.locator('.verdict').allTextContents(),[r.baseline[field][0].status,r.proposed[field][0].status])
      }
      if(label==='A01'){
        const proof=panel.locator('[data-pair=compatibility] details').last()
        await proof.locator('summary').tap()
        for(const text of ['판본 1','KR','2026년 12월 1일','가상 검수 전용','[1,2)'])assert((await proof.innerText()).includes(text))
      }
      if(label==='A06a'||label==='A06b')assert.match(content,/전체 비용은 아직 비교할 수 없습니다/)
      if(label==='A02'){
        assert.equal(plan.state,'kept')
        assert.equal(await page.getByRole('button',{name:'유지안 선택',exact:true}).count(),0)
        assert(content.includes('종료 당시 기록'))
      }
      if(label.startsWith('I')){
        await panel.locator('.compare-impacts summary').first().tap()
        const impacts=await panel.locator('.compare-impacts').innerText()
        assert.match(impacts,/원고 교정/)
        assert.doesNotMatch(impacts,/외부 전송/)
        assert.match(impacts,/→ 사용함 → 직접 도구/)
        assert(impacts.includes(label.endsWith('update')?'자산 자체':'기존 연결은 유지'))
        assert(impacts.includes('간접 영향은 평가하지 않았습니다.'))
      }
      console.log('PASS',label,r.id,r.canApply,plan.state,plan.validity)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
