const assert=require('node:assert/strict')
const key=()=>crypto.randomUUID()
// Run only against a disposable local schema. This creates two linked assets and a room.
const port=Number(process.argv[2])
assert(Number.isInteger(port) && port>0 && port<=65535,'Supply the isolated test server port')
const root='http://127.0.0.1:'+port+'/api/v1/'
async function call(method,route,status,body,rev){
  const headers={'Content-Type':'application/json','Idempotency-Key':key()}
  if(rev!==undefined)headers['If-Match']='"'+rev+'"'
  const reply=await fetch(root+route,{method,headers,body:JSON.stringify(body)})
  const value=await reply.json()
  assert.equal(reply.status,status,JSON.stringify(value).slice(0,180))
  return value
}

async function run(){
  const setup={name:'scope-'+key(),purpose:'compatibility review'}
  let room=await call('POST','environments',201,setup)
  const path='environments/'+room.id
  const add=async(model,version)=>{
    const asset=await call('POST','assets',201,{name:model,model,version,type:'software'})
    room=await call('POST',path+'/assets',201,{assetId:asset.id,role:model},room.revision)
    return asset.id
  }
  const a=await add('Editor-A','3.10.2'),b=await add('Host-B','2.5')
  room=await call('PATCH',path,200,{...setup,relations:[{kind:'uses',fromAssetId:a,toAssetId:b}]},room.revision)
  const basis={[a]:0,[b]:0}
  const proof={target:'R:0',requirement:'host API',outcome:'pass',note:'Synthetic scope review',
    source:{kind:'user',rights:'private test only',checkedOn:'2024-02-01',edition:'Other-C 9.0',region:'KR'},ruleVersion:'1'}
  async function judge(label,proofs,status){
    const evidence={environmentRevision:room.revision,assetRevisions:basis,proofs}
    room=await call('PATCH',path,200,{...setup,evidence},room.revision)
    const [result]=await call('GET',path+'/compatibility',200)
    console.log(label,room.revision,result.status,result.nextCheck?.slice(0,78)||'')
    assert.equal(result.status,status)
  }
  console.log('room',room.id)
  await judge('legacy-mismatched-edition',[proof],'미확인')
  const editor={model:'Editor-A',versions:'[3.9,4)'}
  const host={model:'Host-B',versions:'2.5.0'}
  const scoped=(left,right)=>({...proof,source:{...proof.source,edition:'Compatibility table 2024'},
    coverage:{[a]:left,[b]:right}})
  const valid=scoped(editor,host)
  await judge('normal',[valid],'호환')
  await judge('source-model',[scoped({...editor,model:'Editor-AA'},host)],'미확인')
  await judge('destination-model',[scoped(editor,{...host,model:'Host-A'})],'미확인')
  await judge('missing-destination',[{...valid,coverage:{[a]:editor}}],'미확인')
  await judge('incomplete-source',[scoped({model:editor.model},host)],'미확인')
  await judge('both-ranges',[scoped({...editor,versions:'>=3.10 <3.11'},{...host,versions:'(2.4,2.5]'})],'호환')
  await judge('source-end-exclusive',[scoped({...editor,versions:'[3,3.10.2)'},host)],'미확인')
  await judge('destination-too-old',[scoped(editor,{...host,versions:'>=2.6'})],'미확인')
  await judge('swapped',[scoped(host,editor)],'미확인')
  await judge('unsupported-grammar',[scoped({...editor,versions:'3.x'},host)],'미확인')
  await judge('ambiguous-bound',[scoped(editor,{...host,versions:'2.5-RC1'})],'미확인')
  await judge('verified-conflict',[valid,{...valid,outcome:'fail',note:'Conflicting scope test'}],'미확인')
  await judge('irrelevant-negative',[{...scoped(editor,{...host,model:'Host-C'}),outcome:'fail'}],'미확인')
  await judge('confirmed-failure',[{...valid,outcome:'fail'}],'비호환')
  await judge('conditional',[{...valid,outcome:'conditional',nextCheck:'Enable extension'}],'조건부 호환')
  await judge('final-valid',[valid],'호환')
}
run()
