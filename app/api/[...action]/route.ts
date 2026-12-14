import {createHmac,timingSafeEqual} from 'node:crypto'
import {NextRequest,NextResponse} from 'next/server'
import {z} from 'zod'
import {ApiError,adminState,auth,db,mediaUpload,orderByToken,rpc,sandboxMode,infinitepayMode,selectOrder} from '../../../lib/server'
import {checkoutSchema,productSchema,quoteSchema,settingsSchema,statusSchema,shippingRequestSchema,pricingSchema} from '../../../lib/schemas'
import type {Order} from '../../../lib/shop'
import {callbackSchema,createPayment,verifyPayment} from '../../../lib/infinitepay'
import {calculateShipping,shippingEdge,validCPF} from '../../../lib/shipping'

import {securityConfigured,securityUrls,checkStoreReputation} from '../../../lib/web-risk'

import {adminSeo,saveSeo,auditSeo} from '../../../lib/seo-server'
export const dynamic='force-dynamic'
const cookie='bridges-session'
const sandboxEvent=z.object({event:z.string().regex(/^[a-zA-Z0-9_.:-]{1,120}$/),order:z.uuid(),status:z.enum(['pending','approved','rejected','expired','refunded']),amount:z.number().int().nonnegative()})
type Route={params:Promise<{action:string[]}>}
function payload(data:unknown,status=200) {return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}
function failure(error:unknown) {
  if(error instanceof ApiError)return payload({error:error.message},error.status)
  if(error instanceof z.ZodError)return payload({error:'Confira os dados informados. '+(error.issues[0]?.path.join('.')||'')},400)
  return payload({error:'Serviço temporariamente indisponível.'},503)
}
function guardOrigin(req:NextRequest) {
  const actual=req.headers.get('origin')
  const configured=new URL(process.env.BRIDGES_URL||req.nextUrl.origin).origin
  const allowed=new Set([configured])
  if(process.env.BRIDGES_MODE==='production'){
    // Both explicitly assigned production domains belong to this storefront.
    allowed.add('https://loja.bridgesaliancas.com.br')
    allowed.add('https://bridgesaliancas.vercel.app')
  }
  if(!actual||!allowed.has(actual))throw new ApiError('Origem da solicitação inválida.',403)
}
async function staff(req:NextRequest) {
  const token=req.cookies.get(cookie)?.value
  if(!token)throw new ApiError('Entre no painel para continuar.',401)
  const session=await auth<{id:string}>('user','GET',undefined,token)
  const [person]=await db<{role:string}[]>('bridges_staff?select=role&user_id=eq.'+z.uuid().parse(session.id))
  if(!person)throw new ApiError('Conta sem acesso ao painel.',403)
  return {id:session.id,role:person.role}
}
function safeEvent(req:NextRequest,text:string) {
  const key=process.env.BRIDGES_WEBHOOK_SECRET
  if(!sandboxMode()||!key||key.length<32)throw new ApiError('Evento indisponível.',404)
  const ts=req.headers.get('x-bridges-timestamp')??'', sig=req.headers.get('x-bridges-signature')??''
  if(!/^\d{10}$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300||!/^[a-f0-9]{64}$/.test(sig))
    throw new ApiError('Assinatura inválida.',401)
  const expected=createHmac('sha256',key).update(ts+'.'+text).digest()
  if(!timingSafeEqual(expected,Buffer.from(sig,'hex')))throw new ApiError('Assinatura inválida.',401)
}
async function json(req:NextRequest) {
  const raw=await req.text()
  if(raw.length>750000)throw new ApiError('Solicitação excede o limite de tamanho.',413)
  try{return JSON.parse(raw)}catch{throw new ApiError('Solicitação inválida.')}
}
export async function GET(req:NextRequest,ctx:Route){
  try{
    const path=(await ctx.params).action.join('/')
    if(path==='order'){
      const token=z.uuid().parse(req.nextUrl.searchParams.get('token'))
      const order=await orderByToken(token)
      let shipping={}
      if(infinitepayMode()&&order.address?.method==='entrega'){
        try{shipping=await shippingEdge<{tracking?:string,provider_status?:string}>({action:'public_tracking',order_token:token})}catch{}
      }
      return payload({...selectOrder(order),...shipping})
    }
    if(path==='admin/security'){const actor=await staff(req);if(actor.role!=='administrador')throw new ApiError('Acesso restrito.',403);return payload({configured:securityConfigured(),urls:securityUrls})}
    if(path==='admin/seo'){const actor=await staff(req);if(actor.role!=='administrador')throw new ApiError('Acesso restrito.',403);return payload(await adminSeo())}
    if(path==='admin')return payload(await adminState((await staff(req)).role))
    throw new ApiError('Página indisponível.',404)
  }catch(error){return failure(error)}
}
export async function POST(req:NextRequest,ctx:Route){
  try{
    const path=(await ctx.params).action.join('/')
    if(path==='webhook/sandbox'){
      const raw=await req.text()
      if(raw.length>10000)throw new ApiError('Evento inválido.',400)
      safeEvent(req,raw)
      const event=sandboxEvent.parse(JSON.parse(raw))
      await rpc('bridges_payment',{p_event:event.event,p_order:event.order,p_status:event.status,p_amount:event.amount})
      return payload({received:true})
    }
    if(path==='webhook/infinitepay'){
      if(!infinitepayMode())throw new ApiError('Evento indisponível.',404)
      const raw=await req.text()
      if(raw.length>50000)throw new ApiError('Evento inválido.',400)
      let event;try{event=JSON.parse(raw)}catch{throw new ApiError('Evento inválido.',400)}
      const fields=callbackSchema.parse({order_nsu:event?.order_nsu,transaction_nsu:event?.transaction_nsu,slug:event?.invoice_slug??event?.slug})
      const result=await verifyPayment(fields)
      if(!result.verified)throw new ApiError('Pagamento ainda não confirmado.',400)
      return payload({received:true})
    }
    guardOrigin(req)
    if(path==='admin/media'){
      const actor=await staff(req)
      if(!['administrador','catalogo'].includes(actor.role))throw new ApiError('Acesso restrito.',403)
      const data=await req.formData(), file=data.get('image')
      if(!(file instanceof File))throw new ApiError('Selecione uma imagem.')
      return payload({url:await mediaUpload(file)})
    }
    const body=await json(req)
    if(path==='admin/login'){
      const fields=z.object({email:z.email(),password:z.string().min(1).max(200)}).parse(body)
      let session:{access_token:string,expires_in:number,user:{id:string}}
      try{session=await auth('token?grant_type=password','POST',fields)}catch{throw new ApiError('E-mail ou senha inválidos, ou autenticação indisponível.',401)}
      const [person]=await db<{role:string}[]>('bridges_staff?select=role&user_id=eq.'+z.uuid().parse(session.user.id))
      if(!person)throw new ApiError('Conta sem acesso ao painel.',403)
      const r=payload({ok:true})
      r.cookies.set(cookie,session.access_token,{httpOnly:true,secure:req.nextUrl.protocol==='https:'||new URL(process.env.BRIDGES_URL||req.nextUrl.origin).protocol==='https:',sameSite:'strict',path:'/api',maxAge:Math.min(session.expires_in,3600)})
      return r
    }
    if(path==='admin/logout'){
      const token=req.cookies.get(cookie)?.value
      if(token)await auth('logout?scope=local','POST',undefined,token).catch(()=>{})
      const r=payload({ok:true});r.cookies.set(cookie,'',{path:'/api',maxAge:0,httpOnly:true,sameSite:'strict'});return r
    }
    if(path==='admin/shipping'){
      const actor=await staff(req)
      if(actor.role!=='administrador')throw new ApiError('Acesso restrito.',403)
      const session=req.cookies.get(cookie)?.value
      const response=await fetch(process.env.SUPABASE_URL+'/functions/v1/bridges-melhor-envio',{method:'POST',headers:{Authorization:'Bearer '+session,apikey:process.env.SUPABASE_PUBLISHABLE_KEY??'','Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(55000)})
      const data=await response.json().catch(()=>({error:'Resposta inválida da expedição.'}))
      return payload(data,response.status)
    }
    if(path==='admin/security'){const actor=await staff(req);if(actor.role!=='administrador')throw new ApiError('Acesso restrito.',403);return payload(await checkStoreReputation())}
    if(path==='admin/seo'||path==='admin/seo-audit'){const actor=await staff(req);if(actor.role!=='administrador')throw new ApiError('Acesso restrito.',403);return payload(path==='admin/seo-audit'?await auditSeo():await saveSeo(body))}
    if(path==='admin/pricing'){
      const actor=await staff(req)
      if(actor.role!=='administrador')throw new ApiError('Acesso restrito.',403)
      const rule=pricingSchema.parse(body)
      const updated=await rpc<number>('bridges_set_pricing',{p_actor:actor.id,p_gram_price:rule.gram_price,p_stone_markup:rule.stone_markup})
      return payload({ok:true,updated})
    }
    if(path.startsWith('admin/')){
      const actor=await staff(req), kind=path.split('/')[1]
      const data=kind==='product'?productSchema.parse(body?.product):kind==='settings'?settingsSchema.parse(body?.settings):
        kind==='order'||kind==='quote'?statusSchema(kind).parse(body):
        kind==='import'?{products:z.array(productSchema).min(1).max(50).parse(body?.products).map(p=>({...p,featured:false,published:false}))}:null
      if(!data)throw new ApiError('Ação indisponível.',404)
      await rpc('bridges_admin_write',{p_actor:actor.id,p_kind:kind,p_data:data});return payload({ok:true})
    }
    if(path==='quote'){
      const details=quoteSchema.parse(body)
      const [quote]=await db<{code:string}[]>('bridges_quotes?select=code',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({details})})
      return payload(quote,201)
    }
    if(path==='payment/verify'){
      if(!infinitepayMode())throw new ApiError('Pagamento indisponível.',404)
      const fields=callbackSchema.extend({token:z.uuid()}).parse(body)
      const order=await orderByToken(fields.token)
      const result=await verifyPayment({order_nsu:fields.order_nsu,transaction_nsu:fields.transaction_nsu,slug:fields.slug},order)
      return payload(selectOrder(result.order))
    }
    if(path==='shipping/quote'){
      if(!infinitepayMode())throw new ApiError('Cotação indisponível.',503)
      const fields=shippingRequestSchema.parse(body)
      const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim().slice(0,100)
      return payload(await calculateShipping(fields.cep,fields.items,ip))
    }
    if(path==='checkout'){
      if(!sandboxMode()&&!infinitepayMode())throw new ApiError('Checkout ainda não habilitado.',503)
      const fields=checkoutSchema.parse(body)
      if(infinitepayMode()&&(!fields.customer.cpf||!validCPF(fields.customer.cpf)||!fields.customer.phone||!/^\d{10,11}$/.test(fields.customer.phone)))throw new ApiError('Informe CPF e telefone válidos.',400)
      const base={p_request:fields.request,p_customer:fields.customer,p_address:fields.address,p_items:fields.items}
      let order:Order&{expires_at:string}
      if(infinitepayMode()&&fields.address.method==='entrega'){
        if(!fields.shippingQuote||!fields.shippingService)throw new ApiError('Selecione uma cotação de frete válida.',400)
        order=await rpc('bridges_checkout_shipping',{...base,p_quote:fields.shippingQuote,p_service:fields.shippingService})
      }else order=await rpc('bridges_checkout',base)
      return payload(selectOrder(infinitepayMode()?await createPayment(order):order,true),201)
    }
    if(path==='simulate'){
      if(!sandboxMode())throw new ApiError('Ação indisponível.',404)
      const {token,status}=z.object({token:z.uuid(),status:z.enum(['approved','rejected','expired'])}).parse(body)
      const order=await orderByToken(token)
      const updated=await rpc<Order>('bridges_payment',{p_event:'test:'+order.id+':'+status,p_order:order.id,p_status:status,p_amount:order.total})
      return payload(selectOrder(updated))
    }
    throw new ApiError('Ação indisponível.',404)
  }catch(error){return failure(error)}
}
