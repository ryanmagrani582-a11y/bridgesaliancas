import {build} from 'esbuild'
const out=await build({entryPoints:['lib/shop.ts'],bundle:true,format:'esm',write:false,platform:'node'})
export const shop=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'))
