const {chromium}=require('../../frontend/node_modules/playwright'),assert=require('node:assert/strict')
const port=Number(process.argv[2]),baseURL='http://127.0.0.1:'+port
assert(Number.isInteger(port) && port>1023 && port<=65535)
// This test writes only to an isolated synthetic test database.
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
const room=await create('environments',{name:'삭제 순서 '+Date.now(),purpose:'후보 연결 확인'})
const path='environments/'+room.id,home='/environments?room='+room.id
const assets=[]
for(let i=0;i<3;i++){
 const a=await create('assets',{name:'반복 항목 검수 '+room.name.slice(-6)+' '+i,type:'physical',version:'2'})
 await create(path+'/assets',{assetId:a.id,role:'작업용 '+i},i)
 assets.push(a)
}
async function save(button,url){
 const done=p.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().endsWith('/'+url))
 await btn(button)
 const r=await done
 assert.equal(r.status(),200,(await r.text()).slice(0,89))
}
await go(home)
await btn('환경 구성 수정')
for(let i=0;i<4;i++){
 await btn('작업 추가')
 await p.getByLabel('작업 이름').last().fill('항목'+i)
 await p.getByLabel('필요 조건').last().fill('기준'+i)
 await p.locator('.entry.configuration input[type=checkbox]').nth(3*i+(i%3)).check()
 await btn('관계 추가')
 await p.getByLabel('출발 자산').last().selectOption({index:1+(i%3)})
 await p.getByLabel('대상 자산').last().selectOption({index:1+((i+1)%3)})
}
const del=async label=>{
 const buttons=p.getByRole('button',{name:new RegExp('^'+label+' · ')})
 await buttons.nth(1).click()
 await buttons.first().click()
}
const keep=await p.getByLabel('출발 자산').evaluateAll(es=>es.slice(2).map(e=>e.value))
await del('작업 제거')
await del('관계 제거')
await save('구성 저장',path)
const current=await get(path)
assert.deepEqual(current.tasks.map(t=>t.name),['항목2','항목3'])
assert.deepEqual(current.relations.map(t=>t.fromAssetId),keep)
console.log('tasks/relations saved')
await go(home)
await btn('현재 환경 분석')
await p.locator('summary').filter({hasText:'판정 근거 입력'}).click()
for(let i=0;i<4;i++){
 await btn('근거 추가')
 const row=p.locator('.input-group').last()
 await row.getByLabel('확인 대상').selectOption({index:i+1})
 await row.getByLabel('필수 요구사항').fill('조건'+i)
 await row.getByLabel('판단 근거').fill('근거'+i)
 await row.getByLabel('규칙 버전').fill('1.1')
 await row.getByLabel('자료 구분').selectOption('fixture')
 await row.getByLabel('확인일').fill('2026-02-01')
 await row.getByLabel('근거 자료 판본').fill('테스트')
 await row.getByLabel('적용 지역').fill('한국')
}
await del('근거 삭제')
await save('근거 저장',path)
const snap=await get(path+'?view=current')
assert.deepEqual(snap.environment.evidence.proofs.map(x=>x.note),['근거2','근거3'])
console.log('proofs saved')
await go('/assets')
await p.getByPlaceholder('자산 이름 검색').fill(assets[0].name)
await btn('상세 보기')
await btn('비용 입력 · 0건')
for(let i=0;i<4;i++){
 await btn('결제 추가')
 const row=p.locator('.input-group').last()
 await row.getByLabel('결제 식별명').fill('영수증'+i)
 await row.getByLabel('회차 금액').fill(String(i))
 await row.getByLabel('자료 구분').first().selectOption('user')
}
await del('결제 삭제')
await save('비용 저장','assets/'+assets[0].id)
assert.deepEqual((await get('assets/'+assets[0].id)).charges.map(c=>c.paymentKey),['영수증2','영수증3'])
console.log('PASS payment,proof,task,edge')
}finally{await b.close()}})()
