// Read only: loopback gate and existing synthetic fixture paths, no public mutation.
const assert=require('node:assert/strict')
const {chromium}=require('../../frontend/node_modules/playwright')
const fs=require('node:fs')
const paths=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
const gate=Number(process.argv[3])
const local=Number(process.argv[4])
const base=port=>{
  assert(Number.isInteger(port)&&port>1024&&port<=65535)
  return 'http://127.0.0.1:'+port
}
const widths=[360,390,430,768,1024,1280,1440,1920]
;(async()=>{
  const b=await chromium.launch({channel:'chrome'})
  try{
    const p=await b.newPage({hasTouch:true})
    p.setDefaultTimeout(5500)
    const errors=[]
    const measurements=[]
    p.on('pageerror',error=>errors.push(error.message))
    p.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))errors.push(r.method())})
    const report=p.locator('.comparison-pair')
    const keep=p.getByRole('button',{name:'유지안 선택',exact:true})
    const cases=['valid','conditions','os','removed','foreign','partial','stale','kept','deferred','recovery','shared']
    for(const name of cases){
      const path=paths[name]
      assert(path,name)
      const host=base(name==='shared'?local:gate)
      assert(/^\/environments\/[a-f0-9-]+\/plans\/[a-f0-9-]+$/.test(path))
      const response=await p.request.get(host+'/api/v1/plans/'+path.split('/').pop())
      assert.equal(response.status(),200)
      const plan=await response.json()
      const data=plan.latestComparison
      const sides=[data.baseline,data.proposed]
      await p.goto(host+path)
      await report.waitFor()
      const canKeep=plan.state==='comparable' && plan.validity==='valid'
      for(const width of widths){
        const compact=width<=430
        await p.setViewportSize({width,height:width===1920?993:844})
        await report.locator(compact?'[data-pair=cost]':'.comparison-side').first().waitFor()
        if(compact){
          for(const id of ['payments','impacts','config']){
            const box=p.locator('.compare-'+id)
            const summary=box.locator('summary').first()
            await summary.tap()
            if(!(await box.evaluate(e=>e.open)))await summary.tap()
            assert(await box.evaluate(e=>e.open))
          }
          const closed=report.locator('details:not([open])>summary')
          while(await closed.count()){
            const count=await closed.count()
            await closed.first().tap()
            assert((await closed.count())<count)
          }
          assert.equal(await report.locator('details:not([open])').count(),0)
          for(const [index,side] of sides.entries()){
            const owner=p.locator('.compare-payments > section').nth(index)
            assert.equal(await owner.locator('.note-line').count(),side.cost.rows.length)
            const amount=report.locator('[data-pair=cost]>div').nth(index)
            if(side.cost.status==='partial' && !side.cost.rows.some(r=>r.category==='included'||(data.period.deductRecovery && r.category==='recovery'))){
              assert.match(await amount.innerText(),/확인된 비용 없음/)
            }
          }
          if(name==='valid') {
            assert.match(await report.innerText(),/120,000원/)
            assert.match(await report.innerText(),/30,000원/)
            assert.match(await report.innerText(),/90,000원/)
          }
          if(name==='foreign')assert.match(await report.innerText(),/합계 보류/)
          if(name==='removed')assert.match(await report.innerText(),/이 환경에서 제거/)
          if(name==='recovery')assert.match(await report.innerText(),/예상 회수 · 차감/)
          if(name==='shared'){
            assert.match(await p.locator('.compare-impacts').innerText(),/동시 검토/)
            const pair=report.locator('[data-pair=replace]')
            assert.match(await pair.innerText(),/교체형/)
            assert.doesNotMatch(await pair.innerText(),/공유형/)
            assert.match(await report.locator('[data-pair=add]').innerText(),/공유형/)
          }
          for(const field of ['compatibility','tasks']){
            const pairs=report.locator('[data-pair='+field+']')
            assert.equal(await pairs.count(),data.baseline[field].length,name+' '+field)
            for(const [i,side] of sides.entries()){
              const actual=await pairs.locator(':scope > div:nth-child('+(i+1)+') .verdict').allTextContents()
              assert.deepEqual(actual,side[field].map(row=>row.status))
            }
          }
        }else{
          assert.equal(await report.locator('.comparison-side').count(),2)
          for(const side of await report.locator('.comparison-side').all()){
            const details=side.locator('details').first()
            if(!(await details.evaluate(e=>e.open)))await details.locator('summary').click()
          }
        }
        assert.equal(await keep.count(),Number(canKeep))
        if(name==='valid')await p.locator('.comparison-pair').evaluate(node=>node.scrollIntoView({block:'start'}))
        const measured=await p.evaluate(()=>{
          const root=document.querySelector('.comparison')
          const list=[...root.querySelectorAll('section,fieldset,summary,button,input,p,strong,h3,h4,li,details,div,span')]
            .filter(e=>e.clientWidth && e.clientHeight && e.getClientRects().length)
          const issues=list.filter(e=>{
            const b=e.getBoundingClientRect()
            return (e.matches('p,h3,h4,summary,button,strong') && e.scrollHeight>e.clientHeight+2)
              || b.left<-1||b.right>innerWidth+1||(!e.matches('input')&&e.scrollWidth>e.clientWidth+2)
              ||(e.matches('summary') && b.height<43)
          }).map(e=>[e.className,e.tagName,e.textContent.slice(0,17),e.clientWidth,e.scrollWidth]).slice(0,4)
          const amounts=[...root.querySelectorAll('[data-pair=cost] > div > strong:last-child,.comparison-side>strong')].map(e=>e.getBoundingClientRect().top)
          const paired= [...root.querySelectorAll('.both')].every(pair=>{
            const [left,right]=[...pair.children].map(e=>e.getBoundingClientRect())
            return Math.abs(left.top-right.top)<1 && left.right<=right.left && left.width>=110
          })
          return {width:innerWidth,scroll:document.documentElement.scrollWidth,issues,paired,
            positions:amounts.map(Math.round),ids:/\[[0-9a-f]{6}\]|draft-\d|[0-9a-f]{8}-[0-9a-f]{4}-/i.test(root.innerText),
            minText:Math.min(...list.filter(e=>e.matches('p,summary')).map(e=>parseFloat(getComputedStyle(e).fontSize)))}
        })
        measurements.push({name,...measured})
        assert.equal(measured.width,width)
        assert.equal(measured.scroll,width)
        assert.deepEqual(measured.issues,[],name+' '+width)
        assert(measured.paired && !measured.ids && measured.minText>=14,JSON.stringify(measured))
        assert.equal(measured.positions.length,2)
        if(compact)assert(Math.abs(measured.positions[0]-measured.positions[1])<=1)
        if(name==='valid'){
          const input=p.locator('.comparison [name=endExclusive]')
          await input.fill('2027-08-01')
          assert.equal(await keep.count(),0)
          await input.fill(data.period.endExclusive)
          await keep.waitFor()
          if(compact)await keep.tap()
          else await keep.click()
          await p.locator('input[name=reason]').fill('가상 검토')
          assert.equal(await p.locator('input[name=nextCheck]').count(),0)
          await p.getByRole('button',{name:'닫기',exact:true}).click()
          await keep.waitFor()
        }
      }
      console.log('PASS',name,plan.state,plan.validity,widths.length)
    }
    assert.deepEqual(errors,[])
    if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(measurements))
    console.log('PASS Chrome',measurements.length,'no writes, no errors')
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
