// Serve only a dedicated synthetic workspace. Never forward cookies or authorization.
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const assert=require('node:assert/strict')
const [folder,port,backend]=process.argv.slice(2)
assert(folder && [port,backend].every(x=>/^[1-9]\d{3,4}$/.test(x)&&Number(x)<=65535))
const dist=path.resolve(folder)
const local='http://127.0.0.1:'+backend
const uuid='[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const screens=new RegExp('^/(?:assets|environments(?:/'+uuid+'/plans(?:/(?:new|'+uuid+'))?)?|catalog(?:/'+uuid+')?)?/?$')
const data=new RegExp('^/api/v1/(?:catalog/(?:categories|items(?:/'+uuid+')?)|assets(?:/'+uuid+')?|environments(?:/'+uuid+'(?:/(?:compatibility|costs|fulfillment|plans))?)?|plans/'+uuid+')$')

const types={'.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.woff2':'font/woff2'}
const files=new Map()
for(const file of fs.readdirSync(path.join(dist,'assets'))){
  const kind=types[path.extname(file)]
  if(kind && /^[a-zA-Z0-9_.-]+$/.test(file))
    files.set('/assets/'+file,[kind,fs.readFileSync(path.join(dist,'assets',file))])
}
const app=['text/html; charset=utf-8',fs.readFileSync(path.join(dist,'index.html'))]
for(const [,src] of app[1].toString().matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g))assert(files.has(src))
const service=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store, max-age=0')
  res.setHeader('X-Withly-Review','read-only')
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Permissions-Policy','camera=(),microphone=(),geolocation=()')
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; object-src 'none'; frame-ancestors 'none'")
  const send=(status,content,mime='application/json; charset=utf-8')=>{
    res.writeHead(status,{'content-type':mime})
    res.end(req.method==='HEAD'?undefined:content)
  }
  const fail=(code,name,message)=>send(code,JSON.stringify({code:name,message}))
  if(!['GET','HEAD'].includes(req.method)){
    res.setHeader('Allow','GET, HEAD')
    req.resume()
    return fail(405,'READ_ONLY','검수용 읽기 전용 화면입니다. 변경은 저장되지 않습니다.')
  }
  if(!req.url.startsWith('/') || req.url.length>2048 || req.headers['transfer-encoding'] ||
     Number(req.headers['content-length']||0)!==0 || Object.keys(req.headers).some(k=>k.includes('method-override')||k==='x-http-method'||k==='x-method')){
    return fail(400,'INVALID_REQUEST','검수용 조회 형식을 확인하세요.')
  }
  const raw=req.url.split('?')[0]
  if(screens.test(raw))return send(200,app[1],app[0])
  if(files.has(raw)){const [mime,bytes]=files.get(raw);return send(200,bytes,mime)}
  if(!data.test(raw)) return fail(404,'NOT_FOUND','공개된 검수 경로가 아닙니다.')
  try{
    const url=new URL(req.url,local)
    if(url.origin!==local || url.pathname!==raw || [...url.searchParams.keys()].some(k=>!['q','sort','cursor','limit','type','kind','purpose','view','from','to','start','endExclusive','category','subtype'].includes(k)))return fail(400,'INVALID_REQUEST','조회 형식을 확인하세요.')
    const result=await fetch(url,{method:'GET',signal:AbortSignal.timeout(8500),redirect:'error',headers:{accept:'application/json'}})
    if(!result.headers.get('content-type')?.startsWith('application/json') || ![200,400,404,409].includes(result.status))throw Error('unexpected')
    const body=Buffer.from(await result.arrayBuffer())
    JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body))
    for(const key of ['analysis-base','next-cursor','etag','x-request-id']){
      const val=result.headers.get(key)
      if(val)res.setHeader(key,val)
    }
    send(result.status,body)
  }catch{fail(502,'REVIEW_UNAVAILABLE','검수 서버에 연결할 수 없습니다.')}
})
service.on('upgrade',(_,s)=>s.destroy())
service.on('connect',(_,s)=>s.destroy())
service.listen(Number(port),'127.0.0.1',()=>console.log('ready',files.size))
