import {z} from 'zod'
import {ApiError,db,infinitepayMode,rpc,settings} from './server'
import type {Order} from './shop'

type StoredOrder=Order&{expires_at:string}
const handle=()=>process.env.INFINITEPAY_HANDLE?.trim().replace(/^\$/,'')??''
const apiKey=()=>process.env.INFINITEPAY_API_KEY
const site=()=>new URL(process.env.BRIDGES_URL||'https://bridgesaliancas.vercel.app').origin
const providerId=z.string().min(1).max(180).regex(/^[a-zA-Z0-9_.:-]+$/)
export const callbackSchema=z.object({order_nsu:z.uuid(),transaction_nsu:providerId,slug:providerId})
async function request(path:'links'|'payment_check',body:object){
  if(!infinitepayMode()||!handle())throw new ApiError('Pagamento indisponível no momento.',503)
  const key=apiKey()
  const response=await fetch('https://api.checkout.infinitepay.io/'+path,{
    method:'POST',headers:{'Content-Type':'application/json',...(key?{'X-Api-Key':key}:{})},
    body:JSON.stringify({handle:handle(),...body}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)
  }).catch(()=>{throw new ApiError('Não foi possível conectar à InfinitePay. Tente novamente.',503)})
  if(!response.ok)throw new ApiError('A InfinitePay não concluiu a operação. Tente novamente ou contate a loja.',503)
  return response.json()
}
function validLink(value:unknown):string{
  if(typeof value!=='string')throw new ApiError('A InfinitePay não retornou o link de pagamento.',503)
  const parsed=new URL(value)
  if(parsed.protocol!=='https:'||!['buy.infinitepay.io','checkout.infinitepay.io','pay.infinitepay.io'].includes(parsed.hostname)||parsed.username||parsed.password||parsed.port)
    throw new ApiError('Link de pagamento inválido.',503)
  return parsed.href
}
export async function createPayment(order:StoredOrder):Promise<StoredOrder>{
  if(order.payment!=='pending'||order.status==='Cancelado'||Date.parse(order.expires_at)<=Date.now()||order.payment_review)
    throw new ApiError('Pedido não disponível para pagamento. Consulte a loja.',409)
  if(order.payment_url){validLink(order.payment_url);return order}
  if(!order.token||!Number.isSafeInteger(order.total)||order.total<=0)throw new ApiError('Pedido inválido.',409)
  const items=order.items.map(i=>({quantity:i.qty,price:i.unit,description:i.name+' – '+i.sku}))
  if(order.shipping>0)items.push({quantity:1,price:order.shipping,description:'Frete'})
  if(items.reduce((sum,i)=>sum+i.price*i.quantity,0)!==order.total)throw new ApiError('Total do pedido divergente.',409)
  const redirect=new URL('/acompanhar',site());redirect.searchParams.set('token',order.token)
  const a=order.address
  const paymentSettings=await settings()
  const result=await request('links',{items,order_nsu:order.id,redirect_url:redirect.toString(),
    webhook_url:site()+'/api/webhook/infinitepay',
    ...(order.customer?{customer:{name:order.customer.name,email:order.customer.email,...(order.customer.phone?{phone_number:'+55'+order.customer.phone}:{})}}:{}),
    ...(a?.method==='entrega'?{address:{cep:a.cep,street:a.street,number:a.number,neighborhood:a.district,city:a.city,state:a.state,complement:a.complement}}:{}),
    ...(apiKey()?{options:{single_payment:true,valid_until:new Date(order.expires_at).toISOString(),...(paymentSettings.installments10Confirmed?{assured_installments:10}: {})}}:{})
  })
  const url=validLink(result.url)
  const [saved]=await db<StoredOrder[]>('bridges_orders?id=eq.'+order.id+'&payment_url=is.null&payment=eq.pending',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({payment_url:url})})
  if(saved)return saved
  const [current]=await db<StoredOrder[]>('bridges_orders?select=*&id=eq.'+order.id)
  if(!current?.payment_url)throw new ApiError('Não foi possível salvar o link. Tente novamente.',503)
  validLink(current.payment_url)
  return current
}
export async function verifyPayment(input:z.infer<typeof callbackSchema>,expectedOrder?:Order){
  const fields=callbackSchema.parse(input)
  if(expectedOrder&&expectedOrder.id!==fields.order_nsu)throw new ApiError('Pedido divergente.',400)
  const [order]=await db<StoredOrder[]>('bridges_orders?select=*&id=eq.'+fields.order_nsu)
  if(!order?.payment_url)throw new ApiError('Pedido não encontrado.',404)
  const result=await request('payment_check',fields)
  if(result.success!==true||result.paid!==true)return {order,verified:false}
  if(!Number.isSafeInteger(result.amount)||result.amount!==order.total)throw new ApiError('Valor de pagamento divergente.',409)
  const updated=await rpc<StoredOrder>('bridges_infinitepay_confirm',{p_order:order.id,p_transaction:fields.transaction_nsu,p_amount:result.amount})
  return {order:updated,verified:true}
}
