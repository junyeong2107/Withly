const fs = require('node:fs')
const {execFileSync} = require('node:child_process')
const staged = process.argv.includes('--staged')
const git = (...args) => execFileSync('git',args,{maxBuffer:32*1024*1024})
const paths = git('ls-files','-z','--cached',...(staged?[]:['--others','--exclude-standard']))
  .toString().split('\0').filter(Boolean)
const decoder = new TextDecoder('utf-8',{fatal:true})
let checked = 0
for (const file of paths) {
  if (/\.(png|jpe?g|webp|webm|jar|woff2?|gif|ico)$/i.test(file)) continue
  const bytes = staged ? git('show',':'+file) : fs.readFileSync(file)
  const data = decoder.decode(bytes)
  const code = /\.[cm]?[jt]sx?$/.test(file)
  const suspicious = code ? /\?{3,}|\uFFFD/ : /\?{2,}|\uFFFD/
  data.split('\n').forEach((line,i)=>{
    if(suspicious.test(line)){
      console.error(file,i+1,'review encoding')
      process.exitCode=1
    }
  })
  checked++
}
console.log(staged?'index':'workspace',checked,'text files')
