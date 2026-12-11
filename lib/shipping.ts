import {createHmac} from 'node:crypto'
import {ApiError,catalog,rpc,settings} from './server'
import {evaluate} from './shop'
import type {CartLine,Package,ShippingRate} from './shop'
import {packageSchema} from './schemas'

export async function shippingEdge<T>(body:Record<string,unknown>):Promise<T>{
 const r=await fetch(process.env.SUPABASE_URL+'/functions/v1/bridges-melhor-envio',{method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY??'','Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(40000)})
 const data=await r.json().catch(()=>({error:'Resposta inválida da expedição.'}))
 if(!r.ok)throw new ApiError(typeof data.error==='string'?data.error:'Não foi possível consultar a entrega.',r.status)
 return data
}
export function validCPF(cpf:string){
 if(!/^\d{11}$/.test(cpf)||/^([0-9])\1+$/.test(cpf))return false
 const check=(n:number)=>{let sum=0;for(let i=0;i<n;i++)sum+=Number(cpf[i])*(n+1-i);const r=sum*10%11;return (r===10?0:r)===Number(cpf[n])}
 return check(9)&&check(10)
}
export async function calculateShipping(cep:string,items:CartLine[],client:string){
 const [products,shop]=await Promise.all([catalog(),settings()])
 const approval=shop.shippingAuthorization?.trim()
 if(!approval||approval.length<5)throw new ApiError('Entrega de joias sob consulta. Fale com a Bridges pelo WhatsApp.',409)
 let evaluated;try{evaluated=evaluate(products,items)}catch(e){throw new ApiError(e instanceof Error?e.message:'Revise os itens da sacola.',409)}
 const pack:Package={weight:0,height:0,width:0,length:0}
 for(const line of evaluated){
  const product=products.find(p=>p.slug===line.slug)
  const dims=packageSchema.safeParse(product?.shippingPackage??shop.shippingDefaultPackage)
  if(!dims.success)throw new ApiError('As medidas de expedição ainda não foram cadastradas. Fale com a Bridges pelo WhatsApp.',409)
  pack.weight+=dims.data.weight*line.qty
  pack.height+=dims.data.height*line.qty
  pack.width=Math.max(pack.width,dims.data.width)
  pack.length=Math.max(pack.length,dims.data.length)
 }
 pack.weight=Math.ceil(pack.weight*1000)/1000
 pack.height=Math.ceil(pack.height*100)/100
 if(!packageSchema.safeParse(pack).success)throw new ApiError('Seu pedido precisa de uma cotação personalizada.',409)
 const subtotal=evaluated.reduce((sum,l)=>sum+l.subtotal,0)
 if(!Number.isSafeInteger(subtotal)||subtotal<=0||subtotal>2147483647)throw new ApiError('Total do pedido inválido.',409)
 const hash=createHmac('sha256',process.env.SUPABASE_SECRET_KEY??'').update(client).digest('hex')
 const quoteId=await rpc<string>('bridges_prepare_shipping',{p_cep:cep,p_items:items,p_package:pack,p_subtotal:subtotal,p_authorization:approval,p_client:hash})
 return shippingEdge<{quote_id:string,expires_at:string,rates:ShippingRate[]}>({action:'public_quote',quote_id:quoteId})
}
