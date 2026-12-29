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
const contract = JSON.parse(fs.readFileSync(path.resolve(frontend,'../docs/api/openapi.yaml')))
const observed = new Set()
function verify(value, schema){
  if(schema.$ref) return verify(value,contract.components.schemas[schema.$ref.split('/').pop()])
  if(schema.type==='array'){
    assert(Array.isArray(value))
    return value.forEach(item => verify(item,schema.items))
  }
  if(schema.type==='object'){
    assert(value && typeof value==='object' && !Array.isArray(value))
    for(const key of schema.required || []) assert(Object.hasOwn(value,key),key)
    for(const [key,item] of Object.entries(value)){
      assert(Object.hasOwn(schema.properties,key) || schema.additionalProperties !== false,key)
      if(Object.hasOwn(schema.properties,key)) verify(item,schema.properties[key])
    }
    return
  }
  if(schema.type==='integer') assert(Number.isInteger(value))
  if(schema.type==='string') assert.equal(typeof value,'string')
  if(schema.enum) assert(schema.enum.includes(value))
  if(schema.pattern) assert(new RegExp(schema.pattern).test(value))
  if(schema.format==='uuid') assert.match(value,/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i)
  if(schema.maxLength !== undefined) assert([...value].length<=schema.maxLength)
  if(schema.minimum !== undefined) assert(value>=schema.minimum)
  if(schema.maximum !== undefined) assert(value<=schema.maximum)
}

function checkInput(operation,template,url,headers,body){
  const segments=url.pathname.slice(7).split('/')
  const parts=template.split('/')
  for(const param of operation.parameters){
    let value
    if(param.in==='header') value=headers[param.name.toLowerCase()]
    if(param.in==='query') value=url.searchParams.get(param.name)
    if(param.in==='path') value=segments[parts.indexOf('{'+param.name+'}')]
    if(value==null){
      assert(!param.required,param.name)
      continue
    }
    verify(param.schema.type==='integer' ? Number(value) : value,param.schema)
  }
  if(operation.requestBody){
    assert.match(headers['content-type'],/^application\/json/)
    verify(body,operation.requestBody.content['application/json'].schema)
  } else assert(body==null)
}

async function inspect(response, explicit){
  const url = new URL(response.url())
  if(!url.pathname.startsWith('/api/v1/')) return
  const req = response.request?.()
  const method = explicit?.method || req?.method().toLowerCase() || 'get'
  const template = Object.keys(contract.paths).find(route =>
    new RegExp('^'+route.replace(/[{][^}]+[}]/g,'[^/]+')+'$').test(url.pathname.slice(7)))
  const operation = contract.paths[template][method]
  assert.equal(operation['x-phase'],template.startsWith('/catalog/') ? '09.1' : '08')
  const status = response.status()
  if(!explicit?.invalid) checkInput(operation,template,url,explicit?.headers || req?.headers() || {},
    explicit ? explicit.body : req?.postDataJSON())
  let result = operation.responses[status]
  assert(result,method+' '+template+' '+status)
  if(result.$ref) result=contract.components.responses[result.$ref.split('/').pop()]
  const headers=response.headers()
  for(const [name,entry] of Object.entries(result.headers || {})){
    const actual=headers[name.toLowerCase()]
    if(entry.required || actual!==undefined) verify(actual,entry.schema)
  }
  if(status===204){
    assert.equal((await response.body()).length,0)
  } else {
    assert.match(headers['content-type'],/^application\/json/)
    const value = await response.json()
    verify(value,result.content['application/json'].schema)
    if(result.headers?.ETag) assert.equal(headers.etag,'"'+value.revision+'"')
    if(headers['next-cursor']) assert.equal(headers['next-cursor'],value.at(-1).id)
    if(response.ok()) observed.add(operation.operationId)
    return value
  }
  observed.add(operation.operationId)
}
async function probeContract(client,tag){
  const uuid = require('node:crypto').randomUUID
  const token = () => ({'idempotency-key':uuid()})
  const match = rev => ({'if-match':'"'+rev+'"'})
  async function send(method,route,status,headers={},body,code){
    if(body) headers={...headers,'content-type':'application/json'}
    const reply=await client.fetch(api+route,{method:method.toUpperCase(),headers,data:body})
    assert.equal(reply.status(),status,method+' '+route+' '+await reply.text())
    const value=await inspect(reply,{method,headers,body,invalid:status===400})
    if(code) assert.equal(value.code,code)
    return value
  }
  for(const collection of ['assets','environments']){
    const firstPage=await client.get(api+collection+'?limit=1&sort=name')
    assert.equal(firstPage.status(),200)
    const page=await inspect(firstPage,{method:'get',headers:{}})
    assert.equal(firstPage.headers()['next-cursor'],page[0].id)
    assert.equal(page.length,1)
    const rest=await send('get',collection+'?cursor='+page[0].id+'&sort=name&limit=100',200)
    assert(rest.length && rest.every(item=>item.id!==page[0].id))
    await send('get',collection+'?sort=unknown',400,{},undefined,'INVALID_INPUT')
    await send('get',collection+'?q='+'a'.repeat(101),400,{},undefined,'INVALID_INPUT')
    await send('get',collection+'?limit=101',400,{},undefined,'INVALID_INPUT')
    await send('get',collection+'?cursor=1-2-3-4-5',400,{},undefined,'INVALID_INPUT')
    await send('get',collection+'?cursor='+uuid(),404,{},undefined,'NOT_FOUND')
    await send('get',collection+'/invalid',400,{},undefined,'INVALID_INPUT')
    await send('get',collection+'/'+uuid(),404,{},undefined,'NOT_FOUND')
  }
  const input={name:'계약 '+tag,type:'physical'}
  const setup={purpose:'읽기',name:input.name}
  for(const [path,data] of [['assets',input],['environments',setup]]){
    await send('post',path,400,{},data,'INVALID_INPUT')
    await send('post',path,400,{'idempotency-key':'x'.repeat(81)},data,'INVALID_INPUT')
    await send('post',path,400,token(),{...data,workspaceId:'other'},'INVALID_INPUT')
  }
  const key={'idempotency-key':tag.padStart(80,'x')}
  const asset=await send('post','assets',201,key,input)
  assert.deepEqual(await send('post','assets',201,key,input),asset)
  await send('post','assets',409,key,{...input,name:tag},'KEY_REUSED')
  const room=await send('post','environments',201,key,setup)
  await send('post','environments',409,token(),setup,'INVALID_STATE')
  const links='environments/'+room.id+'/assets'
  const link={assetId:asset.id,role:'가'.repeat(80)}
  const headers={...token(),...match(0)}
  await send('post',links,400,token(),link,'INVALID_INPUT')
  await send('post',links,400,match(0),link,'INVALID_INPUT')
  await send('post',links,400,headers,{...link,role:link.role+'가'},'INVALID_INPUT')
  await send('post',links,404,headers,{...link,assetId:uuid()},'NOT_FOUND')
  await send('post','environments/'+uuid()+'/assets',404,headers,link,'NOT_FOUND')
  await send('post',links,400,headers,{...link,assetId:'invalid'},'INVALID_INPUT')
  const attached=await send('post',links,201,headers,link)
  assert.deepEqual(await send('post',links,201,headers,link),attached)
  await send('post',links,409,{...headers,...match(1)},link,'KEY_REUSED')
  await send('post',links,409,{...token(),...match(1)},link,'INVALID_STATE')
  const removal=links+'/'+asset.id
  await send('delete',removal,400,{},undefined,'INVALID_INPUT')
  await send('delete',removal,400,{'if-match':'1'},undefined,'INVALID_INPUT')
  const stale=await send('delete',removal,409,match(0),undefined,'STALE_BASE')
  assert.equal(stale.currentRevision,1)
  await send('delete',removal,204,match(1))
  await send('delete',removal,404,match(2),undefined,'NOT_FOUND')
  console.log('PASS API contract failures, cursor, key scope, revision and replay')
}

async function catalogDesktop(page,url){
  await page.goto(url+'/catalog')
  const cards=page.getByRole('article')
  await cards.first().waitFor()
  assert.equal(await cards.count(),3)
  await page.getByRole('searchbox').fill('제출 전')
  await page.getByText('초기화',{exact:true}).click()
  assert.equal(await page.getByRole('searchbox').inputValue(),'')
  await page.route('**/api/v1/catalog/items/*',route=>route.abort(),{times:1})
  await cards.first().getByRole('link').click()
  await page.getByRole('alert').waitFor()
  await page.getByText('다시 조회',{exact:true}).click()
  await page.getByRole('heading',{name:'정보 출처'}).waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log('PASS desktop catalog reset, lost detail request and live retry')
}

async function catalogChecks(page,url){
  const client=page.request
  async function read(route,status=200){
    const result=await client.get(api+'catalog/'+route)
    assert.equal(result.status(),status,route+' '+await result.text())
    return inspect(result,{method:'get',headers:{},invalid:status===400})
  }
  const owned=async()=>Promise.all(['assets','environments'].map(async resource=>{
    const rows=[]
    let cursor=''
    do {
      const response=await client.get(api+resource+'?limit=100'+cursor)
      assert.equal(response.status(),200)
      rows.push(...await response.json())
      const id=response.headers()['next-cursor']
      cursor=id?'&cursor='+id:''
    } while(cursor)
    return rows
  }))
  const before=await owned()
  assert(before[0].length && before[1].some(r=>r.assets.length))
  const categories=await read('categories')
  assert.equal(categories.length,4)
  const entries=await read('items?sort=name')
  assert.equal(entries.length,5)
  for(const {id} of categories){
    const items=await read('items?type='+id)
    assert(items.length)
    for(const item of items){
      assert.equal(item.type,id)
      assert.equal(item.source.kind,'fixture')
      assert.deepEqual(await read('items/'+item.id),item)
    }
  }
  assert.deepEqual(await read('items?q=missing'+Date.now()),[])
  await read('items?limit=101',400)
  await read('categories?sort=unknown',400)
  await read('items/'+require('node:crypto').randomUUID(),404)

  const calls=[]
  page.on('request',request=>{
    if(request.url().includes('/api/v1/')) calls.push([request.method(),request.url()])
  })
  await page.goto(url+'/catalog')
  const articles=page.getByRole('article')
  await articles.first().waitFor()
  assert.equal(await articles.count(),3)
  await page.getByRole('link',{name:'다음 →'}).click()
  await page.getByRole('link',{name:'← 이전'}).waitFor()
  assert.equal(await articles.count(),2)
  await page.getByRole('link',{name:'← 이전'}).click()
  await page.getByRole('link',{name:'다음 →'}).waitFor()
  const search=page.getByRole('searchbox')
  await search.fill('없는 제품')
  await search.press('Enter')
  await page.getByText(/검색 결과가 없습니다/).waitFor()
  await page.getByText('초기화',{exact:true}).click()
  await page.getByRole('link',{name:'다음 →'}).waitFor()
  for(const type of ['physical','software','ai','service']){
    await page.getByLabel('유형',{exact:true}).selectOption(type)
    await articles.first().waitFor()
    const expected=entries.filter(item=>item.type===type)
    assert.equal(await articles.count(),expected.length)
    for(const [index,item] of expected.entries()){
      const row=articles.nth(index)
      await row.getByText(item.name,{exact:true}).waitFor()
      const show=row.getByRole('link')
      await show.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('heading',{name:'정보 출처'}).waitFor()
      assert(page.url().includes('/catalog/'+item.id+'?'))
      await page.getByText(item.source.rights,{exact:true}).waitFor()
      if(item.source.checkedOn) await page.getByText(item.source.checkedOn,{exact:true}).waitFor()
      if(!item.version) await page.getByText(/모델·버전 미확인/).waitFor()
      if(type==='ai') await page.getByText(/확인 후 1년/).waitFor()
      if(!item.conditions.length) await page.getByText('조건 미확인').waitFor()
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.getByText('목록으로',{exact:true}).click()
      await show.waitFor()
      assert.equal(await page.getByLabel('유형',{exact:true}).inputValue(),type)
      assert(await show.evaluate(node=>document.activeElement===node))
    }
  }
  await page.getByLabel('유형',{exact:true}).selectOption('physical')
  await page.waitForURL(url=>url.searchParams.get('type')==='physical')
  await articles.nth(1).waitFor()
  const searchResponse=page.waitForResponse(response=>{
    const url=new URL(response.url())
    return url.pathname==='/api/v1/catalog/items' && url.searchParams.get('q')==='SL-3'
  })
  await search.fill('SL-3')
  await search.press('Enter')
  await page.waitForURL(url=>url.searchParams.get('q')==='SL-3')
  assert.equal((await searchResponse).status(),200)
  await page.getByText('SL-3',{exact:true}).waitFor()
  await articles.nth(1).waitFor({state:'detached'})
  await articles.first().getByText('SL-3',{exact:true}).waitFor()
  assert.equal(await articles.count(),1)
  await page.getByLabel('정렬',{exact:true}).selectOption('id')
  await page.getByText('SL-3',{exact:true}).waitFor()
  assert(calls.every(([method,path])=>method==='GET' && path.includes('/api/v1/catalog/')))
  assert.deepEqual(await owned(),before)
  console.log('PASS catalog: 4 types, 5 details, empty, paging, keyboard, role and original data unchanged')
}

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
  browser = await chromium.launch({channel:process.env.WITHLY_BROWSER === 'bundled' ? undefined : process.env.WITHLY_BROWSER || 'chrome'})
  const page = await browser.newPage(mobile ? {viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true} : {})
  page.on("response",response=>inspect(response).catch(e=>errors.push(e.message)))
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
  await catalogDesktop(page,url)
  await page.route('**/api/v1/assets?*',route => route.abort(),{times:1})
  await page.goto(url)
  await page.locator('.forest h1').waitFor()

  await page.locator('main a[href="/assets"]').click()
  await page.getByRole('alert').waitFor()
  let unblock
  const gate = new Promise(resolve=>{unblock=resolve})
  await page.route('**/api/v1/assets?*', async route=>{
    await gate
    await route.continue()
  }, {times:1})
  await page.getByText('다시 조회').click()
  try {
    await page.getByRole('status').waitFor()
  } finally {
    unblock()
  }
  if(process.env.WITHLY_EXPECT_EMPTY==='1') await page.getByText('등록한 자산이 없습니다.').waitFor()
  // Commit on the real server, then lose the response before React sees it.
  const keys = []
  const pathPattern = '**/api/v1/assets'
  await page.route(pathPattern,async route=>{
    keys.push(route.request().headers()['idempotency-key'])
    if(keys.length===1){
      const saved = await route.fetch({maxRetries:0})
      assert.equal(saved.status(),201)
      await route.abort()
    } else await route.continue()
  })
  const nameInput = page.getByRole('textbox',{name:'자산 이름',exact:true})
  async function submitAsset(name){
    if(await page.getByText('자산 등록',{exact:true}).getAttribute('aria-expanded')==='false') await page.getByText('자산 등록',{exact:true}).click()
    await nameInput.fill(name)
    await page.keyboard.press('Enter')
  }
  await submitAsset(asset)
  await page.getByRole('alert').waitFor()
  assert.equal(await nameInput.inputValue(),asset)
  const other = '별도 자산 '+tag
  await submitAsset(other)
  await page.getByText(other,{exact:true}).waitFor()
  await submitAsset(asset)
  await page.getByRole('status').waitFor({state:'hidden'})
  await page.unroute(pathPattern)
  const stored = await page.request.get(api+'assets?q='+encodeURIComponent(asset))
  assert.equal((await stored.json()).length,1,'lost response created a duplicate')
  assert(keys[0] && keys[0]===keys[2] && keys[1]!==keys[0])
  await page.getByText(asset,{exact:true}).waitFor()
  await page.getByText('내 환경',{exact:true}).click()
  for(const [index,name] of rooms.entries()){
    await page.getByText('환경 만들기',{exact:true}).click()
    await page.getByLabel('목적',{exact:true}).fill('독서')
    await page.getByLabel('환경 이름').fill(name)
    await page.getByRole('button',{name:'저장',exact:true}).click()
    await page.locator('.rail button').filter({hasText:name}).click()
    const room = page.getByRole('article',{name,exact:true})
    await room.getByText('자산 연결',{exact:true}).click()
    await room.locator('select').selectOption(await room.locator('option').filter({hasText:asset}).getAttribute('value'))
    await room.getByLabel('역할').fill(roles[index])
    await room.getByRole('button',{name:'저장',exact:true}).click()
    await room.getByText(roles[index],{exact:true}).waitFor()
  }
  console.log('shared',tag)
  for(const resource of ['assets','environments']){
    const response = await page.request.get(url+'/api/v1/'+resource)
    const row = (await response.json()).find(item=>[asset,...rooms].includes(item.name))
    await inspect(await page.request.get(url+'/api/v1/'+resource+'/'+row.id))
  }
  await stop()
  await start()
  const mobile = await pageFor(true)
  await mobile.goto(url+'/environments')
  const [first,second] = rooms.map(name => mobile.getByRole('article',{name,exact:true}))
  await mobile.getByLabel('환경 선택').selectOption({label:rooms[0]+' (1)'})
  await first.getByText(roles[0]).waitFor()
  await mobile.getByLabel('환경 선택').selectOption({label:rooms[1]+' (1)'})
  await second.getByText(roles[1]).waitFor()
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth <= innerWidth && matchMedia('(prefers-reduced-motion: reduce)').matches),true)
  mobile.once('dialog',dialog => dialog.accept())
  await mobile.getByLabel('환경 선택').selectOption({label:rooms[0]+' (1)'})
  await first.getByText('연결 해제').click()
  await first.getByText('연결한 자산이 없습니다.').waitFor()
  await mobile.getByLabel('환경 선택').selectOption({label:rooms[1]+' (1)'})
  await second.getByText(roles[1]).waitFor()
  await mobile.getByText('내 자산',{exact:true}).click()
  const original = mobile.getByRole('article').filter({hasText:asset})
  await original.getByText(rooms[1]+' · '+roles[1]).waitFor()
  assert.equal(await original.getByText(rooms[0],{exact:false}).count(),0)
  await probeContract(mobile.request,tag)
  await catalogChecks(mobile,url)
  assert.deepEqual(errors,[])
  assert.equal(observed.size,11)
  console.log('PASS restart, persistence, detach, original and sibling preserved',tag)
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{
  await stop()
  await vite?.close()
})
