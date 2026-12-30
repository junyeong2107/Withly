// Synthetic local review DB only. This test creates a virtual plan.
const assert = require('node:assert/strict')
const {createRequire} = require('node:module')
const {resolve} = require('node:path')
const {chromium} = createRequire(resolve(__dirname,'../../frontend/package.json'))('playwright')

async function run(browser) {
  const port = Number(process.argv[2])
  const roomId = process.argv[3]
  assert(Number.isInteger(port) && port >= 1024 && port <= 65535)
  assert.match(roomId,/^[a-f0-9-]{36}$/)
  const page = await browser.newPage({baseURL:'http://127.0.0.1:'+port})
  const press = name => page.getByRole('button',{name,exact:true}).click()
  const title = '한글 예정 비용 '+Date.now()
  const label = '독서 기록 이용료'
  const path = '/environments/'+roomId+'/plans'
  await page.goto(path+'/new')
  assert.equal(await page.evaluate(()=>document.characterSet),'UTF-8')
  await page.getByLabel('계획 이름').fill(title)
  await press('변경 항목 추가')
  await page.getByLabel('가상 역할').fill('한글 메모')
  await page.getByLabel('후보 입력 방식').selectOption('existing')
  await page.getByLabel('재사용할 자산').selectOption({index:1})
  await page.getByText('예정 비용 · 0건',{exact:true}).click()
  await press('비용 추가')
  await page.getByLabel('결제 식별명').fill(label)
  await page.getByLabel('회차 금액').fill('12000')
  await page.getByLabel('실제 또는 확인된 예정 결제일').fill('2027-02-01')
  const saved = page.waitForResponse(r=>r.request().method()==='POST' && r.url().endsWith(path))
  await press('계획 저장')
  const response = await saved
  assert.equal(response.status(),201)
  const plan = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await response.body()))
  assert.equal(plan.name,title)
  assert.equal(String(plan.changes[0].proposedCharges[0].amount),'12000')
  assert.equal(plan.changes[0].proposedCharges[0].currency,'KRW')
  assert.equal(plan.changes[0].proposedCharges[0].paymentKey,label)
  const price = page.getByText(label+' · 12,000원',{exact:false}).first()
  await price.waitFor()
  await page.reload()
  await price.waitFor()
  await page.getByRole('heading',{name:title,exact:true}).waitFor()
  console.log('PASS Chrome UTF-8 plan and existing candidate charge',plan.id)
}

chromium.launch({channel:'chrome'}).then(async browser=>{
  try { await run(browser) } finally { await browser.close() }
})
