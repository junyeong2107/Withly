const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const {setTimeout: pause} = require('node:timers/promises')
const frontend = path.resolve(__dirname,'../../frontend')
const fromUI = require('node:module').createRequire(path.join(frontend,'package.json'))
const {chromium} = fromUI('playwright')
const lib = path.resolve(frontend,'../backend/build/libs')
const jar = path.join(lib,fs.readdirSync(lib).find(name => name.endsWith('.jar') && !name.endsWith('-plain.jar')))
const port = '18187'
const api = 'http://127.0.0.1:' + port + '/api/v1/'
process.env.WITHLY_PORT = port
let server, browser, vite
const errors = []
async function start(){
  assert.equal(await fetch(api+'assets').then(()=>true,()=>false),false)
  server = spawn('java',['-jar',jar],{stdio:'inherit'})
  for(let i=0;i<120;i++){
    assert.equal(server.exitCode,null)
    if(await fetch(api+'assets').then(r=>r.ok,()=>false)) return
    await pause(500)
  }
  throw Error('Backend startup failed')
}
async function stop(){
  await browser?.close()
  if(server && server.exitCode === null && !server.signalCode){
    const stopped = once(server,'exit')
    server.kill()
    await stopped
  }
}
async function pageFor(mobile){
  browser = await chromium.launch({channel:process.env.WITHLY_BROWSER || 'chrome'})
  const page = await browser.newPage(mobile ? {viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true} : {})
  page.setDefaultTimeout(7000)
  page.on('pageerror', e => {console.error(e.message);errors.push(e.message)})
  return page
}
async function run(){
  const {createServer} = await import(require('node:url').pathToFileURL(fromUI.resolve('vite')).href)
  vite = await createServer({root:frontend,server:{port:15187}})
  await vite.listen()
  const url = 'http://127.0.0.1:15187'
  await start()
  const tag = Date.now().toString()
  const asset = '독서 의자 '+tag
  const rooms = ['서재 '+tag,'거실 '+tag]
  const roles = ['집중 독서','휴식']
  const page = await pageFor(false)
  await page.route('**/api/v1/assets?*',route => route.abort(),{times:1})
  await page.goto(url)
  await page.locator('.forest h1').waitFor()

  await page.getByText('보유 자산부터').click()
  await page.getByRole('alert').waitFor()
  await page.getByText('다시 조회').click()
  await page.getByLabel('자산 이름').fill(asset)
  await page.keyboard.press('Enter')
  await page.getByText(asset,{exact:true}).waitFor()
  await page.getByText('내 환경',{exact:true}).click()
  for(const [index,name] of rooms.entries()){
    await page.getByLabel('목적',{exact:true}).fill('독서')
    await page.getByLabel('환경 이름').fill(name)
    await page.getByText('환경 만들기',{exact:true}).click()
    const room = page.getByRole('article',{name,exact:true})
    await room.locator('select').selectOption(await room.locator('option').filter({hasText:asset}).getAttribute('value'))
    await room.getByLabel('역할').fill(roles[index])
    await room.getByText('자산 연결').click()
    await room.getByText(roles[index],{exact:true}).waitFor()
  }
  console.log('shared',tag)
  await stop()
  await start()
  const mobile = await pageFor(true)
  await mobile.goto(url+'/environments')
  const [first,second] = rooms.map(name => mobile.getByRole('article',{name,exact:true}))
  await first.getByText(roles[0]).waitFor()
  await second.getByText(roles[1]).waitFor()
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth <= innerWidth && matchMedia('(prefers-reduced-motion: reduce)').matches),true)
  mobile.once('dialog',dialog => dialog.accept())
  await first.getByText('연결 해제').click()
  await first.getByText('연결한 자산이 없습니다.').waitFor()
  await second.getByText(roles[1]).waitFor()
  await mobile.getByText('내 자산',{exact:true}).click()
  const original = mobile.getByRole('article').filter({hasText:asset})
  await original.getByText(rooms[1]+' · '+roles[1]).waitFor()
  assert.equal(await original.getByText(rooms[0],{exact:false}).count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS restart, persistence, detach, original and sibling preserved',tag)
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{
  await stop()
  await vite?.close()
})
