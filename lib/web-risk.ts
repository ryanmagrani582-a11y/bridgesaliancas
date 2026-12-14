import {z} from 'zod'
export const securityUrls=['https://loja.bridgesaliancas.com.br/','https://loja.bridgesaliancas.com.br/aliancas','https://loja.bridgesaliancas.com.br/checkout','https://bridgesaliancas.vercel.app/'] as const
const threatTypes=['MALWARE','SOCIAL_ENGINEERING','UNWANTED_SOFTWARE'] as const
const responseSchema=z.object({threat:z.object({threatTypes:z.array(z.string()).min(1),expireTime:z.string().optional()}).optional()}).strict()
export const securityConfigured=()=>Boolean(process.env.GOOGLE_WEB_RISK_API_KEY?.trim())
export async function checkStoreReputation(){
 const key=process.env.GOOGLE_WEB_RISK_API_KEY?.trim()
 if(!key)return {configured:false,checkedAt:null,results:[]}
 const results=await Promise.all(securityUrls.map(async url=>{
  const request=new URL('https://webrisk.googleapis.com/v1/uris:search')
  request.searchParams.set('uri',url)
  for(const type of threatTypes)request.searchParams.append('threatTypes',type)
  request.searchParams.set('key',key)
  try{
   const r=await fetch(request,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)})
   if(!r.ok)return {url,status:'error',threats:[],message:r.status===401||r.status===403?'Acesso recusado. Verifique a chave, a API e o faturamento.':r.status===429?'Limite de consultas atingido.':'Google Web Risk indisponível.'}
   const parsed=responseSchema.safeParse(await r.json())
   if(!parsed.success)return {url,status:'error',threats:[],message:'Resposta não reconhecida do Google.'}
   return {url,status:parsed.data.threat?'threat':'clear',threats:parsed.data.threat?.threatTypes??[]}
  }catch{return {url,status:'error',threats:[],message:'Falha ao consultar o Google.'}}
 }))
 return {configured:true,checkedAt:new Date().toISOString(),results}
}
