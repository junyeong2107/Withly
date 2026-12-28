// Dedicated local MySQL instance only. Never overwrite an existing schema.
const {spawnSync} = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const root = fs.realpathSync('.tmp/phase08')
const bin = path.join(root,'mysql-8.4.10-winx64/bin')
const target = 'withly_restore_' + Date.now()
const dump = path.join(root,target+'.sql')
function run(program,args,input){
  const result = spawnSync(path.join(bin,program+'.exe'),['--defaults-file='+path.join(root,'client.cnf'),...args],{input,maxBuffer:64*1024*1024})
  if(result.status!==0) throw Error(result.stderr.toString())
  return result.stdout
}
function sql(statement){
  return run('mysql',['-BN','-e',statement]).toString().trim()
}
assert.equal(fs.realpathSync(sql('SELECT @@datadir')),fs.realpathSync(path.join(root,'data')))
const tables = ['workspace','purpose','asset','environment','membership','request_receipt','flyway_schema_history']
function snapshot(schema){
  return tables.map(table=>sql('SELECT * FROM '+schema+'.'+table+' ORDER BY '+(table==='request_receipt'?'1,2,3':'1')))
}
const source = snapshot('withly_dev')
assert(source[2] && source[4])
run('mysqldump',['--single-transaction','--no-tablespaces','--set-gtid-purged=OFF','--result-file='+dump,'withly_dev'])
sql('CREATE DATABASE '+target+' CHARACTER SET utf8mb4')
run('mysql',[target],fs.readFileSync(dump))
assert.deepEqual(snapshot(target),source)
console.log(target, tables.map((name,i)=>name+'='+source[i].split('\n').length).join(' '))
