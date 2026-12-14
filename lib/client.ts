import {defaultSettings,demoSettings,delivery,evaluate,paymentLabels,quoteStages,stages} from './shop'
import {bridgesCatalog} from './bridges-catalog'
import type {CartLine,Order,Product,Quote,Settings,PricingRule} from './shop'

import type {Article,SeoOverride} from './seo-advanced'
export type Boot = {products:Product[],settings:Settings,demo:boolean,local:boolean,checkout:boolean,articles?:Article[],seoOverrides?:SeoOverride[],analyticsId?:string}
export const previewBoot:Boot = {products:bridgesCatalog,settings:demoSettings,demo:true,local:true,checkout:false}
export type AdminData = {products:Product[],settings:Settings,orders:Order[],quotes:Quote[],role:string,pricing?:PricingRule}
type DemoState = Omit<AdminData,'role'> & {requests:Record<string,string>}
export function stored<T>(key:string, fallback:T):T {
  try {return JSON.parse(localStorage.getItem(key)??'null')??fallback} catch {return fallback}
}
const demoKey='bridges-demo-v5'
export function localData():DemoState {
  const current=stored<DemoState|null>(demoKey,null)
  if(current)return current
  const defaults:DemoState={products:bridgesCatalog,settings:demoSettings,orders:[],quotes:[],requests:{}}
  const legacy=stored<DemoState|null>('bridges-demo-v4',null)
    ??stored<DemoState|null>('bridges-demo-v3',null)
    ??stored<DemoState>('bridges-demo-v2',defaults)
  return {...legacy,products:bridgesCatalog}
}
function persist(data:DemoState) {localStorage.setItem(demoKey,JSON.stringify(data))}
const newId=()=>crypto.randomUUID()
const publicOrder = (order:Order) => {
  const {customer,address,...publicData}=order
  return publicData
}
export async function call<T>(boot:Boot,path:string,body?:Record<string,unknown>):Promise<T> {
  if (!boot.local) {
    const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'})
    const data=await r.json()
    if(!r.ok) throw new Error(data.error??'Não foi possível concluir.')
    return data
  }
  const d=localData()
  let result:unknown
  const route=path.split('?')[0]
  if(route==='order') {
    const token=new URLSearchParams(path.split('?')[1]).get('token')
    const order=d.orders.find(o=>o.token===token)
    if(!order) throw new Error('Pedido não encontrado.')
    result=publicOrder(order)
  } else if(route==='checkout') {
    const request=String(body?.request)
    const existing=d.orders.find(o=>o.id===d.requests[request])
    if(existing) return publicOrder(existing) as T
    const address=body?.address as Record<string,string>
    const zone=delivery(d.settings,address.cep,address.method==='retirada')
    if(!zone) throw new Error('Consulte a entrega para este CEP.')
    const items=evaluate(d.products,body?.items as CartLine[])
    const id=newId()
    const order:Order={id,code:'BR-'+id.slice(0,8).toUpperCase(),token:newId(),items,created_at:new Date().toISOString(),payment:'pending',status:'Recebido',total:items.reduce((n,i)=>n+i.subtotal,zone.price),shipping:zone.price,production:Math.max(...items.map(i=>i.days)),transit:zone.days,customer:body?.customer as Order['customer'],address}
    d.requests[request]=id
    d.orders.unshift(order)
    result=publicOrder(order)
  } else if(route==='simulate') {
    const order=d.orders.find(o=>o.token===body?.token)
    const value=String(body?.status)
    if(!order || !paymentLabels[value] || value==='refunded') throw new Error('Simulação indisponível.')
    if (order.payment==='pending') {
      if(value==='approved') {
        evaluate(d.products,order.items)
        for(const item of order.items) {
          const variant=d.products.find(p=>p.slug===item.slug)?.variants.find(v=>v.id===item.variant)
          if(variant && variant.stock!==null) variant.stock-=item.qty
        }
      }
      order.payment=value
    }
    result=publicOrder(order)
  } else if(route==='quote') {
    const id=newId()
    const quote={id,code:'OR-'+id.slice(0,8).toUpperCase(),created_at:new Date().toISOString(),status:'Novo',details:body as Record<string,string>}
    d.quotes.unshift(quote)
    result={code:quote.code}
  } else if(route==='admin/login' || route==='admin/logout') {
    if(route.endsWith('login')) localStorage.setItem('bridges-demo-admin','1')
    else localStorage.removeItem('bridges-demo-admin')
    result={ok:true}
  } else if(route.startsWith('admin')) {
    if(localStorage.getItem('bridges-demo-admin')!=='1') throw new Error('Entre no painel para continuar.')
    if(route==='admin') result={...d,role:'administrador'}
    if(route==='admin/product') {
      const p=body?.product as Product
      d.products=[...d.products.filter(item=>item.slug!==p.slug),p]
    }
    if(route==='admin/settings') d.settings={...defaultSettings,...body?.settings as Settings}
    if(route==='admin/order' || route==='admin/quote') {
      const quote=route.endsWith('quote')
      const record=(quote?d.quotes:d.orders).find(item=>item.id===body?.id)
      if(!record || !(quote?quoteStages:stages).includes(String(body?.status))) throw new Error('Status inválido.')
      record.status=String(body?.status)
    }
    result??={ok:true}
  } else throw new Error('Ação indisponível.')
  if(body) persist(d)
  return result as T
}
