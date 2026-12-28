// 로컬 시안 전용 브라우저 회귀와 조작 기록
const { chromium } = require('playwright')
const path = require('node:path')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const output = path.resolve(__dirname,'../../docs/design/reviews')
const cases = [
  [
    ['#inspect', '18,000원'],
    ['#actions button:first-child','보류 · 현재'],
    ['#saved','전자책 이용권 · 보류'],
    ['#actions button','전자책 이용권 비교하기'],
    ['#next','음악 구독 비교하기'],
    ['#inspect','저장한 곡'],
    ['Escape','음악 구독 비교하기'],
    ['#next','사진 보관함 비교하기'],
    ['#spaces','작업대'],
    ['.scenes button:first-child','현재 구성은 그대로입니다.']
  ],
  [
    ['.categories button:nth-of-type(2)','카메라'],
    ['#list button:first-child','사용 중'],
    ['#scope','사용 중','2'],
    ['#save','헤드폰 → 디지털 독서'],
    ['.categories button:first-of-type','24,500원'],
    ['#new','활동 목적'],
    ['input','활동 목적','생활 기록'],
    ['form button','빈 환경입니다'],
    ['#connect','사용 중'],
    ['#save','헤드폰 → 생활 기록'],
    ['.categories button:first-of-type','24,500원'],
    ['#list button:nth-child(6)','클라우드 저장소'],
    ['#scope','사용 중','1'],
    ['#save','클라우드 저장소 → 영상 제작'],
    ['.categories button:first-of-type','24,500원']
  ],
  [
    ['#fee','120,000원 절감'],
    ['#fee','90,000원 절감'],
    ['#select','기본 요금제'],
    ['#options button:nth-child(2)','42,000원 절감'],
    ['details:nth-child(2) summary','팀 검토'],
    ['#hold','보류 결정 남기기'],
    ['#options button:first-of-type','기본 요금제 · 공동 편집'],
    ['Escape','판단 근거'],
    ['#select','연간 이용권'],
    ['#options button:nth-child(3)','30,000원 추가 지출'],
    ['#history','기본 요금제 · 공동 편집'],
    ['Escape','연간 이용권']
  ]
]
async function test(browser, i, size, viewport) {
  const name = 'concept-0'+(i+1)
  const file = pathToFileURL(path.resolve(__dirname,name,'index.html')).href
  const narrow = size==='mobile'
  const reduced = size==='reduced'
  const context=await browser.newContext({
    viewport, hasTouch:narrow, reducedMotion:reduced?'reduce':'no-preference',
    recordVideo:reduced?undefined:{dir:output,size:viewport}
  })
  const page=await context.newPage()
  const issues=[]
  page.on('pageerror',err=>issues.push(err.message))
  page.on('requestfailed',req=>issues.push(req.url()))
  page.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text())})
  page.setDefaultTimeout(3800)
  const prefix = path.join(output,name+'-'+size)
  const shots = label=>page.screenshot({path:prefix+label+'.png',animations:'allow'})
  let actions=0
  try {
    await page.goto(file)
    await page.waitForFunction(()=>[...document.images].every(img=>img.complete&&img.naturalWidth))
    await page.waitForTimeout(600)
    if(!reduced)await shots('')
    for(const [selector,expected,value] of cases[i]){
      if(selector==='Escape') await page.keyboard.press('Escape')
      else {
        const target=page.locator(selector)
        if(value!==undefined) {
          if(selector==='input') await target.fill(value)
          else await target.selectOption(value)
        } else if(reduced) {
          await target.focus()
          await page.keyboard.press('Enter')
        } else if(narrow) await target.tap()
        else await target.click()
      }
      const changing = [['#inspect'],['.categories button:nth-of-type(2)'],['#fee']][i].includes(selector)
      if (changing) {
        const count=await page.evaluate(()=>document.getAnimations().length)
        if (reduced) assert.equal(count,0,'reduced animation')
        else if (actions===0) assert(count>0,'no transition')
      }
      await page.waitForTimeout(reduced?50:670)
      const body=await page.locator('body').innerText()
      assert(body.replace(/\s+/g,' ').includes(expected),selector+' → '+expected+' '+body.slice(-180))
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow')
      if(i===1&&selector==='#list button:first-child') {
        assert(await page.isDisabled('#save')===false)
        await page.selectOption('#scope','0')
        assert(await page.isDisabled('#save'),'existing link')
      }
      if(i===2 && selector==='#fee') {
        assert.equal(await page.locator('.meter .solid').count(),actions===0?100:75)
      }
      if(actions===0) assert(!await page.evaluate(()=>document.querySelector('dialog[open]')?.scrollWidth>innerWidth))
      if(i===1&&actions===13) assert((await page.locator('.totals').innerText()).includes('18,000원'))
      if(++actions===[1,2,4][i]&&!reduced) await shots('-action')
    }
    if(i===2) assert(await page.isDisabled('#fee'))
    if(i===0) assert.equal(await page.locator('dialog').isVisible(),false)
    if(i===1) assert.equal(await page.locator('#list button').count(),8)
    for (const width of [360,412,768,820,1024,1366]){
      await page.setViewportSize({width,height:800})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'width '+width)
    }
    assert.deepEqual(issues,[])
    console.log(name,size,actions,'PASS')
  } catch(error) {
    console.error(name,size,error.message.slice(0,310))
    process.exitCode=1
  } finally {
    await context.close()
    if(!reduced) {
      await page.video().saveAs(prefix+'.webm')
      await page.video().delete()
    }
  }
}
async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try {
    console.log('Chrome',browser.version())
    for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844],['reduced',320,700]]) {
      await Promise.all(cases.map((_,i)=>test(browser,i,name,{width,height})))
    }
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
