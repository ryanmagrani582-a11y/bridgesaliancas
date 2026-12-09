import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const args=process.argv.slice(2).filter(flag=>flag!=='--strictPort').map(flag=>flag==='--host'?'--hostname':flag)
const child=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev',...args],{stdio:'inherit'})
for(const sign of ['SIGINT','SIGTERM'])process.on(sign,()=>child.kill(sign))
child.on('exit',code=>{process.exitCode=code??0})
