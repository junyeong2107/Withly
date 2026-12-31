const {chromium}=require('../../frontend/node_modules/playwright'),assert=require('node:assert/strict')
const port=Number(process.argv[2]),baseURL='http://127.0.0.1:'+port
assert(Number.isInteger(port)&&port>=1024&&port<=65535)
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

const prefix='단말 · 한글 [abcdef] 2.1'
const name='전자책 단말기',due='2026-03-01'
const paid=(n,ref='가상 이용료')=>({kind:'once',paymentKey:ref,amount:n,currency:'KRW',due,source:{kind:'user',checkedOn:'2026-02-01',rights:'검수 전용'}})
const room=await create('environments',{name:'한글 비용 '+Date.now(),purpose:'기간별 확인'})
const path='environments/'+room.id
let rev=0
async function add(title,charges,model){
 const a=await create('assets',{type:'physical',name:title,model,charges,version:'v2.1'})
 await create(path+'/assets',{assetId:a.id,role:'장치'+rev},rev++)
 return a
}
await add(name,[],'가')
async function check(d){
 await go('/'+path.split('/')[0]+'?room='+room.id)
 await btn('현재 환경 분석')
 await p.locator('[name=start]').fill('2026-'+d+'-01')
 await p.locator('[name=endExclusive]').fill('2026-04-01')
 const req=p.waitForResponse(r=>r.url().includes('/costs?'))
 await btn('기간 비용 조회')
 const c=await(await req).json()
 await p.getByText(/어떤 결제를 더하고 뺐나요/).first().waitFor()
 console.log('cost',c.status,c.missing.length,(await p.locator('form:has([name=start])').evaluate(e=>e.parentElement.innerText.split('기간 비용 조회').pop())).slice(0,127))
}
await check("01")
const first=await p.locator('section.analysis').first().innerText()
assert(first.includes('확인된 비용 없음')&&!first.includes('0원'))
await add('무상 도구',[paid("0","무료")],"플러스")
await check("01")
assert((await p.locator('section.analysis').first().innerText()).includes('0원'))
await add(name,[paid("0","무료")],"나")
await add(prefix,[paid("12000","한글 결제 · [abc123]")],"다")
await add('e718deac-31e0-433a-a31d-5500c5fc0472',[])
await add("하나 더",[paid("12000","한글 결제 · [abc123]")],"라")
await check("01")
await p.getByText(/어떤 결제를 더하고 뺐나요/).first().click()
assert.equal((await p.getByText(/12,000원/).first().innerText()).includes("12,000원"),true)
const ui=await p.locator('section.analysis').first().innerText()
assert(!ui.includes('e718deac'))
assert(!ui.includes('전자책 단말기 · 이름 확인 필요'))
assert(ui.includes('전자책 단말기 · 가 · v2.1 · 비용 미입력'))
assert(ui.includes('확인 가능한 부분 합계'))
assert(ui.includes('단말 · 한글 [abcdef] 2.1'))
assert(ui.includes('가상 이용료')||ui.includes('무료'))
assert(ui.includes('이름 확인 필요'))
console.log('PASS paid, duplicate and fixture labels')
}finally{await b.close()}})()
