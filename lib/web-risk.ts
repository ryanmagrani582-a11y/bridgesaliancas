import {z} from 'zod'
export const securityUrls=['https://loja.bridgesaliancas.com.br/','https://loja.bridgesaliancas.com.br/aliancas','https://loja.bridgesaliancas.com.br/checkout','https://bridgesaliancas.vercel.app/'] as const
const threatTypes=['MALWARE','SOCIAL_ENGINEERING','UNWANTED_SOFTWARE'] as const
const responseSchema=z.object({threat:z.object({threatTypes:z.array(z.string()).min(1),expireTime:z.string().optional()}).optional()}).strict()
export const securityConfigured=()=>Boolean(process.env.GOOGLE_WEB_RISK_API_KEY?.trim())
const denialReasons:Record<string,string>={
 SERVICE_DISABLED:'A Web Risk API está desativada no projeto Google Cloud da chave. Ative webrisk.googleapis.com.',
 API_KEY_SERVICE_BLOCKED:'A restrição da chave não permite a Web Risk API. Em Credenciais, autorize Web Risk API.',
 API_KEY_HTTP_REFERRER_BLOCKED:'A chave está restrita a sites (referenciadores HTTP). A consulta parte do servidor Vercel; use uma chave de servidor restrita à Web Risk API.',
 API_KEY_IP_ADDRESS_BLOCKED:'O endereço IP de saída da Vercel não é permitido pela chave. Confira as restrições de IP do servidor.',
 API_KEY_ANDROID_APP_BLOCKED:'A chave está restrita a aplicativos Android. Use uma chave de servidor.',
 API_KEY_IOS_APP_BLOCKED:'A chave está restrita a aplicativos iOS. Use uma chave de servidor.',
 BILLING_DISABLED:'O faturamento do projeto Google Cloud está desativado. Vincule uma conta de faturamento ativa.',
 BILLING_NOT_FOUND:'O projeto não tem conta de faturamento vinculada.',
 API_KEY_INVALID:'A chave de API é inválida. Gere uma chave válida no projeto que possui a Web Risk API.',
 API_KEY_EXPIRED:'A chave de API expirou. Substitua a chave na Vercel.',
 CONSUMER_INVALID:'O projeto associado à chave não está válido. Confira o projeto no Google Cloud.',
 RATE_LIMIT_EXCEEDED:'Limite de consultas do Google atingido.',
 RESOURCE_QUOTA_EXCEEDED:'Cota de consultas do Google atingida.'
}
async function googleError(r:Response){
 const body=await r.json().catch(()=>null)
 const details=Array.isArray(body?.error?.details)?body.error.details:[]
 const reason=details.find((d:unknown)=>d&&typeof d==='object'&&'reason' in d&&'domain' in d&&d.domain==='googleapis.com')?.reason
 if(typeof reason==='string'&&Object.prototype.hasOwnProperty.call(denialReasons,reason))return denialReasons[reason]+' (HTTP '+r.status+' · '+reason+')'
 return (r.status===400?'Solicitação recusada pelo Google. Confira a validade da chave e a configuração da API.':r.status===401||r.status===403?'Acesso recusado pelo Google. Confira API, faturamento e restrições da chave.':r.status===429?'Limite de consultas atingido.':'Google Web Risk indisponível.')+' (HTTP '+r.status+')'
}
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
   if(!r.ok)return {url,status:'error',threats:[],message:await googleError(r)}
   const parsed=responseSchema.safeParse(await r.json())
   if(!parsed.success)return {url,status:'error',threats:[],message:'Resposta não reconhecida do Google.'}
   return {url,status:parsed.data.threat?'threat':'clear',threats:parsed.data.threat?.threatTypes??[]}
  }catch{return {url,status:'error',threats:[],message:'Falha ao consultar o Google.'}}
 }))
 return {configured:true,checkedAt:new Date().toISOString(),results}
}
