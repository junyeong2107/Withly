const fs=require('node:fs')
const assert=require('node:assert/strict')
const api=JSON.parse(fs.readFileSync('docs/api/openapi.yaml'))
const operations = new Set(), table=fs.readFileSync('docs/api/Endpoint-Matrix.md','utf8')
let count=0
function inspect(obj) {
 if(!obj || typeof obj!=='object')return
 if(obj.$ref){
   const ref=obj.$ref.substring(2).split('/').reduce((p,k)=>p[k],api)
   assert(ref,obj.$ref)
   count++
 }
 if(obj.type==='object' && obj.properties)for(const n of obj.required||[])assert(n in obj.properties,n)
 Object.values(obj).forEach(inspect)
}
inspect(api)
for(const name of ['Change','Decision']){
 const base=api.components.schemas[name]
 const check=rule=>{
   for(const f of rule.required||[])assert(f in base.properties,f)
   for(const branch of [rule.not,...(rule.oneOf||[]),...(rule.anyOf||[])])if(branch)check(branch)
 }
 check(base)
}
for(const [path,verbs] of Object.entries(api.paths)){
 for(const [method,o] of Object.entries(verbs)){
  assert(!operations.has(o.operationId))
  operations.add(o.operationId)
  const route=method.toUpperCase()+' '+path
  assert(table.includes('| '+route+' |'),route)
  const vars=[...path.matchAll(/\{(\w+)\}/g)].map(x=>x[1])
  assert.deepEqual(o.parameters.filter(p=>p.in==='path'&&p.required).map(p=>p.name),vars)
  const codes=Object.keys(o.responses)
  assert(codes.some(k=>k.startsWith('2'))&&codes.includes('400')&&codes.includes('404')&&codes.includes('500'),route)
  if(method==='post')assert(o.parameters.some(p=>p.name==='Idempotency-Key'&&p.required))
 }
}
console.log({operations:operations.size,paths:Object.keys(api.paths).length,schemas:Object.keys(api.components.schemas).length,refs:count})
