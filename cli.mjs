import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {solve} from './engine.mjs'
import {star,steps} from './examples.mjs'
import {guide} from './guide.mjs'

export function verify(report) {
  return isDeepStrictEqual(solve(report.input,report.rank),report)
}

if(import.meta.main) {
  try {
    const [arg,file,...extra]=process.argv.slice(2)
    const read=path=>JSON.parse(readFileSync(path,'utf8'))
    if(extra.length || (file && !['--verify','--svg'].includes(arg)) || (['--verify','--svg'].includes(arg) && !file))
      throw Error('Usage: node cli.mjs [input.json | --steps | --svg report.json | --batch | --verify report.json]')
    if(arg==='--svg') {
      const report=read(file)
      if(!verify(report)) throw Error('Report differs from replay')
      console.log(guide(report))
    } else if(arg==='--verify') {
      if(!verify(read(file))) throw Error('Report differs from replay')
      console.log('Verified')
    } else if(arg==='--batch') console.log(JSON.stringify(read(0).map(x=>solve(x))))
    else console.log(JSON.stringify(solve(arg==="--steps"?steps:arg?read(arg):star),null,2))
  } catch(error) {
    console.error(error.message)
    process.exitCode=1
  }
}
