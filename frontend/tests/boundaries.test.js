import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

function sources(root, pattern){
  return fs.readdirSync(root,{recursive:true}).filter(f=>pattern.test(f)).map(f=>[
    f.replaceAll('\\','/'), fs.readFileSync(path.join(root,f),'utf8')
  ])
}

test('local imports follow layer order and form a DAG',()=>{
  const layers = ['app','pages','features','shared']
  const modules = new Map(sources('src',/\.jsx?$/))
  const active = new Set(), done = new Set()
  function walk(file){
    if(done.has(file)) return
    assert(!active.has(file),file)
    active.add(file)
    for(const [,specifier] of modules.get(file).matchAll(/from ['"]([.][^'"]+)/g)){
      const base = path.posix.join(path.posix.dirname(file),specifier)
      const target = [base,base+'.jsx',base+'.js'].find(f=>modules.has(f))
      assert(target,base)
      const layer = f => layers.indexOf(f.split('/')[0])
      assert(layer(target)>=layer(file),file+' -> '+target)
      walk(target)
    }
    active.delete(file)
    done.add(file)
  }
  walk('app/main.jsx')
  assert.equal(modules.size,done.size)
})

test('business modules only depend on common and the public asset service',()=>{
  const files = sources('../backend/src/main/java/com/withly',/\.java$/)
  for(const [file,source] of files){
    const owner = file.split('/')[0]
    for(const [,name] of source.matchAll(/import com\.withly\.([^;]+);/g)){
      const target = name.split('.')[0]
      assert(target===owner || target==='common' || (owner==='environment' && name==='asset.AssetService'), file+' -> '+name)
    }
    if(file.endsWith('Controller.java')) assert.doesNotMatch(source,/Repository|ResponseEntity<(Asset|Environment)>/)
  }
})

test('eight shared-asset operations and three catalog reads are executable',()=>{
  const {paths} = JSON.parse(fs.readFileSync('../docs/api/openapi.yaml'))
  const operations = Object.values(paths).flatMap(path=>Object.values(path))
  assert.equal(operations.filter(op=>op['x-phase']==='08').length,8)
  const catalog = operations.filter(op=>op['x-phase']==='09.1')
  assert.deepEqual(catalog.map(op=>op.operationId).sort(),['categories','item','search'])
  assert.equal(operations.filter(op=>op['x-phase']==='09').length,21)
})
