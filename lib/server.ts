import {defaultSettings,defaultPricing} from './shop'
import {previewBoot} from './client'
import type {Order,Product,Quote,Settings,PricingRule} from './shop'
import type {Boot} from './client'

export const databaseConfigured=()=>!!(process.env.SUPABASE_URL&&process.env.SUPABASE_SECRET_KEY&&process.env.SUPABASE_PUBLISHABLE_KEY)
export const previewMode=()=>process.env.BRIDGES_MODE==='demo'
export const sandboxMode=()=>process.env.BRIDGES_MODE==='sandbox'&&databaseConfigured()
export const infinitepayMode=()=>process.env.BRIDGES_MODE==='production'&&databaseConfigured()&&!!process.env.INFINITEPAY_HANDLE
export class ApiError extends Error {constructor(message:string,public status=400){super(message)}}
function endpoint(path:string) {return (process.env.SUPABASE_URL??'').replace(/\/$/,'')+'/'+path}
async function response<T>(r:Response):Promise<T> {
  if(!r.ok) {
    const payload=await r.json().catch(()=>({}))
    const safe=r.status<500 && typeof payload.message==='string' && payload.code==='P0001'
    throw new ApiError(safe?payload.message:'Não foi possível concluir a operação.',r.status===401?401:r.status===409?409:r.status>=500?503:400)
  }
  if(r.status===204)return undefined as T
  return r.json()
}
function secretHeaders():Record<string,string>{
  const key=process.env.SUPABASE_SECRET_KEY
  if(!databaseConfigured()||!key)throw new ApiError('Banco de dados ainda não configurado.',503)
  return {apikey:key, 'Content-Type':'application/json',...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{})}
}
export async function db<T>(path:string, options:RequestInit={}):Promise<T> {
  return response(await fetch(endpoint('rest/v1/'+path),{...options,headers:{...secretHeaders(),...options.headers},cache:'no-store',signal:AbortSignal.timeout(12000)}))
}
export async function auth<T>(path:string, method:'GET'|'POST',body?:unknown,token?:string):Promise<T> {
  const api=process.env.SUPABASE_PUBLISHABLE_KEY
  if(!api||!process.env.SUPABASE_URL)throw new ApiError('Banco de dados ainda não configurado.',503)
  return response(await fetch(endpoint('auth/v1/'+path),{method,headers:{apikey:api,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)}))
}
export const rpc=<T>(name:string,body:unknown)=>db<T>('rpc/'+name,{method:'POST',body:JSON.stringify(body)})
export async function mediaUpload(file:File) {
  const extensions:Record<string,string>={'image/webp':'webp','image/png':'png','image/jpeg':'jpg','image/avif':'avif'}
  if(!extensions[file.type]||file.size>5*1024*1024||file.size<12)throw new ApiError('Envie JPEG, PNG, WebP ou AVIF de até 5 MB.')
  const data=new Uint8Array(await file.arrayBuffer())
  const signature=(from:number,to:number)=>String.fromCharCode(...data.subarray(from,to))
  const valid=({ 'image/jpeg':data[0]===255&&data[1]===216&&data[2]===255,'image/png':data[0]===137&&signature(1,4)==='PNG','image/webp':signature(0,4)==='RIFF'&&signature(8,12)==='WEBP','image/avif':signature(4,12)==='ftypavif'||signature(4,12)==='ftypavis' })[file.type]
  if(!valid)throw new ApiError('O conteúdo do arquivo não confere com o formato informado.')
  const name=crypto.randomUUID()+'.'+extensions[file.type]
  await response(await fetch(endpoint('storage/v1/object/bridges-public/'+name),{method:'POST',headers:{...secretHeaders(),'Content-Type':file.type},body:data,signal:AbortSignal.timeout(12000)}))
  return endpoint('storage/v1/object/public/bridges-public/'+name)
}
export const settings=async()=> {
  if(!databaseConfigured()) return defaultSettings
  const [row]=await db<{data:Settings}[]>('bridges_settings?select=data&id=eq.true')
  return {...defaultSettings,...row?.data}
}
export const catalog=async (all=false)=>{
  if(!databaseConfigured())return []
  const rows=await db<{data:Product}[]>('bridges_products?select=data&order=slug'+(all?'':'&published=eq.true'))
  return rows.map(r=>r.data)
}
export async function loadBoot():Promise<Boot> {
  if(previewMode())return previewBoot
  const [products,data,seo]=await Promise.all([catalog(),settings(),import('./seo-server').then(m=>m.publicSeo()).catch(()=>({articles:[],seoOverrides:[]}))])
  const {shippingAuthorization,...publicSettings}=data
  return {demo:sandboxMode(),local:false,checkout:sandboxMode()||infinitepayMode(),products,settings:publicSettings,...seo,...(infinitepayMode()&&/^G-[A-Z0-9]{4,20}$/.test(process.env.GA4_MEASUREMENT_ID??'')?{analyticsId:process.env.GA4_MEASUREMENT_ID}:{})}
}
export async function orderByToken(token:string) {
  const [order]=await db<(Order&{expires_at:string})[]>('bridges_orders?select=*&token=eq.'+encodeURIComponent(token))
  if(!order)throw new ApiError('Pedido não encontrado.',404)
  return order
}
export const selectOrder=(o:Order&{expires_at?:string},includeToken=false)=>{
  const {id,code,items,payment,status,total,shipping,production,transit,created_at,payment_url,payment_review}=o
  const expired=['pending','rejected'].includes(payment)&&o.expires_at&&Date.parse(o.expires_at)<=Date.now()
  return {id,code,items,payment:expired?'expired':payment,status,total,shipping,production,transit,created_at,payment_url,payment_review,...(includeToken?{token:o.token}:{})}
}
export async function adminState(role:string){
  const manage=role==='administrador',service=manage||role==='atendimento'
  const [products,data,orders,quotes,audit,pricing]=await Promise.all([
    role!=='atendimento'?catalog(true):Promise.resolve([]),manage?settings():Promise.resolve(defaultSettings),
    service?db<Order[]>('bridges_orders?select=id,code,created_at,status,payment,total,shipping,production,transit,items,customer,address,payment_url,payment_review,infinitepay_transaction,shipping_details&order=created_at.desc&limit=250'):Promise.resolve([]),
    service?db<Quote[]>('bridges_quotes?select=*&order=created_at.desc&limit=250'):Promise.resolve([]),
    manage?db('bridges_audit?select=id,actor,action,subject,created_at&order=id.desc&limit=200'):Promise.resolve([]),
    role!=='atendimento'?db<PricingRule[]>('bridges_pricing?select=gram_price,stone_markup,updated_at&id=eq.true').then(rows=>rows[0]??defaultPricing):Promise.resolve(defaultPricing)
  ])
  return {products,settings:data,orders,quotes,audit,role,pricing}
}
