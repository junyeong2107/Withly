// Chrome reads the same saved snapshot as the real loopback API. No synthetic responses.
const {chromium}=require('../../frontend/node_modules/playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const port=Number(process.argv[2])
assert(Number.isInteger(port)&&port>1024&&port<65536)
const root='http://127.0.0.1:'+port
const paths=JSON.parse(fs.readFileSync(process.argv[3]))
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
    page.setDefaultTimeout(6000)
    const faults=[]
    page.on('pageerror',e=>faults.push(e.message))
    page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))faults.push(r.method())})
    const keep=page.getByRole('button',{name:'유지안 선택',exact:true})
    const included=[]
    for(const [key,path] of Object.entries(paths)){
      const reply=await page.request.get(root+'/api/v1/plans/'+path.split('/').pop())
      assert.equal(reply.status(),200)
      const view=await reply.json()
      await page.goto(root+path)
      await page.locator('[data-pair=cost]').waitFor()
      if(['archive','version','model'].includes(key)&&process.argv[4]!=='renewed'){
        assert.equal(view.state,'stale')
        assert.equal(await keep.count(),0)
        await page.getByRole('button',{name:'기준 갱신 검토'}).tap()
        await page.getByRole('button',{name:'현재 기준으로 갱신'}).waitFor()
      }else{
        await keep.waitFor()
        assert(await keep.isEnabled())
        assert.equal(view.validity,'valid')
        if(['model','version','archive'].includes(key)){
          assert.equal(view.revision,3)
          assert.equal(view.latestComparison.planRevision,3)
        }else if(key==='indirect'||key==='charges'){
          await page.locator('.compare-impacts summary').first().tap()
          const impacts=await page.locator('.compare-impacts').innerText()
          assert.match(impacts,/→ 사용함 → 교정기/)
          assert.doesNotMatch(impacts,/인쇄기|별도 발송/)
        }else{
          const panel=page.locator('.compare-payments')
          await panel.locator(':scope > summary').tap()
          for(const summary of await panel.locator('section summary').all())await summary.tap()
          const rows=panel.locator('.note-line').filter({hasText:'같은 청구'})
          assert.equal(await rows.count(),4)
          const expected=[view.latestComparison.baseline,view.latestComparison.proposed]
            .flatMap(side=>side.cost.rows.filter(r=>r.paymentKey==='같은 청구'))
          for(const [i,row] of expected.entries()){
            const text=await rows.nth(i).innerText()
            const labels={included:'합계에 포함',duplicate:'중복 제외',conflict:'입력 충돌'}
            assert(text.includes(labels[row.category]),text)
            if(row.kind==='usage')assert(text.includes('수량 '+row.input.quantity+' 쪽'),text)
            const proof=row.input.source
            for(const field of [proof.edition,proof.region,proof.url])assert(text.includes(field),text)
            if(row.category==='included'&&key.startsWith('combined'))included.push(proof)
          }
          await panel.locator(':scope > summary').tap()
        }
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      console.log('Chrome',key,view.validity)
    }
    if(paths.combined0 || paths.combined1)assert.equal(included.length,4)
    for(const source of included)assert.deepEqual(source,included[0])
    assert.deepEqual(faults,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
