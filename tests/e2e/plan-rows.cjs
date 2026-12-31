const {chromium}=require('../../frontend/node_modules/playwright'),assert=require('node:assert/strict')
const port=Number(process.argv[2]),baseURL='http://127.0.0.1:'+port
assert(Number.isInteger(port)&&port>=1024&&port<=65535)
// Creates synthetic records in the isolated local test workspace.
;(async()=>{const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({baseURL})
p.setDefaultTimeout(4500)
p.on('pageerror',e=>console.log('error',e.message.slice(0,75)))
const go=path=>p.goto(path,{waitUntil:'networkidle'})
const btn=(name,parent=p)=>parent.getByRole('button',{name,exact:true}).first().click()
const get=async u=>{const r=await p.request.get('/api/v1/'+u);assert.equal(r.status(),200);return r.json()}

const api='/api/v1/'
async function create(s,data,rev){
 const headers={'Idempotency-Key':crypto.randomUUID()}
 if(rev!=null)headers['If-Match']='"'+rev+'"'
 const res=await p.request.post(api+s,{headers,data})
 assert.equal(res.status(),201,(await res.text()).slice(0,108))
 return res.json()
}
const make=(name,type='physical')=>create('assets',{type,name,version:'4.2'})
const connected=await make('기존 기기')
const owned=await make('음악 도구','software')
const room=await create('environments',{name:'행의 독립성 '+Date.now(),purpose:'공유'})
await create('environments/'+room.id+'/assets',{role:'재생',assetId:connected.id},0)
const path='/environments/'+room.id+'/plans'
await go(path+'/new')
const rows=p.locator('fieldset.proposal-fields')
async function append(method,role){
 await btn('변경 항목 추가')
 const line=rows.last()
 await line.getByLabel('후보 입력 방식').selectOption(method)
 await line.getByLabel('가상 역할').fill(role)
 if(method==='manual'){
 await line.getByLabel('후보 이름').fill(role+' · 기기')
 await line.getByLabel('모델명',{exact:true}).fill('제조본')
 await line.locator('summary').filter({hasText:'추가 정보'}).first().click()
 await line.getByLabel('버전',{exact:true}).fill('5.0')
 }
 if(method==='existing')await line.getByLabel('재사용할 자산').selectOption(owned.id)
 if(method==='catalog'){
 await line.getByLabel('항목 검색').fill('고사리')
 await btn('카탈로그 검색',line)
 await line.getByLabel('공개 항목').selectOption({index:1})}
 await line.getByLabel('확인할 조건').fill(role+' 조건 확인')
 await line.getByText(/예정 비용/).first().click()
 for(let i=0;i<3;i++){
 await btn('비용 추가',line)
 await line.getByLabel('결제 식별명').nth(i).fill(role+' 결제 '+i)
 await line.getByLabel('회차 금액').nth(i).fill(String(i+10))
 }
 await line.getByRole('button',{name:'비용 삭제 · 1번째'}).click()
 const due=await line.getByLabel('결제 식별명').all()
 assert.deepEqual(await Promise.all(due.map(el=>el.inputValue())),[role+' 결제 1',role+' 결제 2'])
}
await append('manual','기본')
await append('catalog','후보')
await append('manual','중간')
await append('existing','보유')
await append('manual','수동')
const modes=()=>p.getByLabel('후보 입력 방식').evaluateAll(els=>els.map(e=>e.value))
await rows.nth(2).getByRole('button',{name:/^이 변경 빼기 · /}).click()
assert.deepEqual(await modes(),['manual','catalog','existing','manual'])
await rows.first().getByRole('button',{name:/^이 변경 빼기 · /}).click()
assert.deepEqual(await modes(),['catalog','existing','manual'])
assert.equal(await rows.first().getByLabel('항목 검색').inputValue(),'고사리')
assert.equal(await rows.nth(1).getByLabel('재사용할 자산').inputValue(),owned.id)
assert.equal(await rows.last().getByLabel('버전',{exact:true}).inputValue(),'5.0')
await btn('변경 항목 추가')
await rows.last().getByLabel('후보 입력 방식').selectOption('catalog')
await rows.last().getByLabel('후보 입력 방식').selectOption('manual')
await rows.last().getByRole('button',{name:/^이 변경 빼기 · /}).click()
const last=rows.last()
await last.getByText('직접 입력 자료의 출처').click()
await last.locator('details').filter({hasText:'직접 입력 자료의 출처'}).getByLabel('자료 이용 범위').fill('검수용 원본')
for(const method of ['existing','catalog','manual']) await last.getByLabel('후보 입력 방식').selectOption(method)
for(const kind of ['replace','remove','update','add']){
 await last.getByLabel('변경 유형').selectOption(kind)
 if(kind!=='add') await last.getByLabel('기준 자산').selectOption(connected.id)
}
assert.equal(await last.getByLabel('버전',{exact:true}).inputValue(),'5.0')
assert.equal(await last.getByLabel('모델명',{exact:true}).inputValue(),'제조본')
const res=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/plans'))
await btn('계획 저장')
const r=await res
if(r.status()!==201)console.log((await r.text()).slice(0,188))
assert.equal(r.status(),201)
const saved=await r.json()
const sent=r.request().postDataJSON()
const plan=await get('plans/'+saved.id)
assert.equal(plan.changes.length,3)
assert.equal(plan.changes[1].existingId,owned.id)
assert(plan.changes[0].candidate.itemId)
for(const [i,role] of ['후보','보유','수동'].entries()){
 const row=plan.changes[i]
 assert.equal(row.role,role)
 assert.deepEqual(row.conditions,[role+' 조건 확인'])
 assert.deepEqual((row.proposedCharges||row.candidate.charges).map(x=>x.paymentKey),[role+' 결제 1',role+' 결제 2'])
 assert(!Object.hasOwn(sent.changes[i],'key'))
}
assert.equal(sent.changes[2].source.rights,'검수용 원본')
assert.equal(plan.changes[2].source.rights,'검수용 원본')
assert.equal(plan.changes[2].candidate.model,'제조본')
assert.equal(plan.changes[2].candidate.version,'5.0')
await p.reload()
await btn('계획 수정')
assert.deepEqual(await modes(),['catalog','existing','manual'])
console.log('PASS front/middle deletion, source selection, charges and API reload',plan.id)
}finally{await b.close()}})()
