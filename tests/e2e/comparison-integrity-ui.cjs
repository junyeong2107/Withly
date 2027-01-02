// Real isolated Spring Boot only. No response interception.
const {chromium}=require('../../frontend/node_modules/playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='http://127.0.0.1:'+Number(process.argv[2])
assert(process.env.WITHLY_SYNTHETIC==='yes')
const paths=JSON.parse(fs.readFileSync(process.argv[3]))
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    console.log(browser.version())
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
    page.setDefaultTimeout(5000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const button=name=>page.getByRole('button',{name,exact:true})
    for(const [id,path] of Object.entries(paths)){
      if(process.argv[4]==='refresh' && id!=='shared')continue
      const res=await page.request.get(root+'/api/v1/plans/'+path.split('/').pop())
      assert.equal(res.status(),200)
      const view=await res.json()
      await page.goto(root+path)
      await page.locator('[data-pair=cost]').waitFor()
      if(view.state==='stale'){
        assert.equal(await button('유지안 선택').count(),0)
        await button('기준 갱신 검토').tap()
        await button('현재 기준으로 갱신').waitFor()
        if(process.argv[4]==='refresh' && id==='shared'){
          const action=async (title,method,status)=>{
            const receipt=page.waitForResponse(r=>r.request().method()===method && r.url().includes('/api/v1/plans/'))
            await button(title).tap()
            assert.equal((await receipt).status(),status)
          }
          await action('현재 기준으로 갱신','PATCH',200)
          await action('다시 비교하기','POST',201)
          await button('유지안 선택').waitFor()
          const latest=await (await page.request.get(res.url())).json()
          assert.equal(latest.validity,'valid')
          assert.notEqual(latest.latestComparison.id,view.latestComparison.id)
          console.log('Chrome refreshed',latest.revision,latest.latestComparison.id)
        }else console.log(id,'stale refresh form')
        continue
      }
      if(id==='shared'){
        await page.locator('.compare-impacts summary').first().tap()
        const text=await page.locator('.compare-impacts').innerText()
        assert.match(text,/교정 요청.*SVG/)
        assert.match(text,/→ 사용함 → 교정기/)
        assert.doesNotMatch(text,/별도 발송|인쇄기/)
        assert.equal(await button('유지안 선택').count(),0)
      }else{
        await page.locator('.compare-payments > summary').tap()
        for(const summary of await page.locator('.compare-payments section summary').all())await summary.tap()
        const rows=page.locator('.compare-payments .note-line').filter({hasText:'같은 청구'})
        const expected=[view.latestComparison.baseline,view.latestComparison.proposed]
          .flatMap(side=>side.cost.rows.filter(r=>r.paymentKey==='같은 청구'))
        assert.equal(await rows.count(),expected.length)
        for(const [i,r] of expected.entries()){
          const text=await rows.nth(i).innerText()
          assert(text.includes(r.amount==null?'금액 미확인':r.currency==='KRW'?r.amount+'원':r.amount+' '+r.currency),text)
          if(id==='usage'&&r.kind==='usage')assert.match(text,/수량 미확인/)
        }
        await page.locator('.compare-payments > summary').tap()
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      console.log('Chrome PASS',id,view.state)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
