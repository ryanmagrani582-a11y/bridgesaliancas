'use client'
import type {Product,Variant,CartLine,Snapshot,Order} from './shop'
type AnalyticsItem={item_id:string,item_name:string,item_category:string,item_variant:string,price:number,quantity:number}
type Gtag=(...args:unknown[])=>void
declare global {interface Window {dataLayer?:unknown[];gtag?:Gtag;bridgesAnalyticsId?:string}}
const consentKey='bridges-analytics-consent-v1'
export const consentState=()=>{try{return localStorage.getItem(consentKey)}catch{return null}}
export function setConsent(value:'granted'|'denied'){
 try{localStorage.setItem(consentKey,value)}catch{}
 if(value==='denied'){
  window.gtag?.('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
  if(window.bridgesAnalyticsId)(window as unknown as Record<string,unknown>)['ga-disable-'+window.bridgesAnalyticsId]=true
  for(const cookie of document.cookie.split(';')){const name=cookie.split('=')[0].trim();if(/^_ga(?:_|$)|^_gid$/.test(name))for(const domain of ['',location.hostname,'.bridgesaliancas.com.br'])document.cookie=name+'=; Max-Age=0; path=/; SameSite=Lax'+(domain?'; domain='+domain:'')}
 }
}
export function analyticsLocation(){
 return location.origin+location.pathname
}
export function initAnalytics(id:string){
 if(consentState()!=='granted'||!/^G-[A-Z0-9]{4,20}$/.test(id)||location.pathname==='/admin')return
 if(window.bridgesAnalyticsId===id){(window as unknown as Record<string,unknown>)['ga-disable-'+id]=false;window.gtag?.('consent','update',{analytics_storage:'granted'});return}
 window.bridgesAnalyticsId=id
 window.dataLayer=window.dataLayer??[]
 window.gtag=function(){window.dataLayer!.push(arguments)}
 window.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
 window.gtag('js',new Date())
 window.gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:analyticsLocation(),page_referrer:''})
 const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);document.head.appendChild(script)
}
export function event(name:string,params:Record<string,unknown>={}){
 if(typeof window==='undefined'||consentState()!=='granted'||!window.bridgesAnalyticsId||location.pathname==='/admin')return
 window.gtag?.('event',name,{...params,send_to:window.bridgesAnalyticsId,page_location:analyticsLocation(),page_referrer:''})
}
export const item=(p:Product,v:Variant,quantity=1):AnalyticsItem=>({item_id:v.sku,item_name:p.name,item_category:p.collection,item_variant:v.color??v.metal,price:v.price/100,quantity})
export function cartItems(products:Product[],lines:CartLine[]){return lines.flatMap(l=>{const p=products.find(p=>p.slug===l.slug),v=p?.variants.find(v=>v.id===l.variant);return p&&v?[{...item(p,v,l.qty),price:(v.price+(v.engraving??0)*l.inscriptions.filter(t=>t.trim()).length)/100}]:[]})}
export const snapshotItems=(items:Snapshot[]):AnalyticsItem[]=>items.map(l=>({item_id:l.sku,item_name:l.name,item_category:'Alianças',item_variant:l.metal,price:l.unit/100,quantity:l.qty}))
export function commerce(name:string,items:AnalyticsItem[],extra:Record<string,unknown>={}){if(items.length)event(name,{currency:'BRL',value:items.reduce((n,i)=>n+i.price*i.quantity,0),items,...extra})}
export function purchase(order:Order){
 if(order.payment!=='approved'||order.payment_review||consentState()!=='granted'||!window.bridgesAnalyticsId)return
 const key='bridges-ga4-purchase-'+order.id
 try{if(localStorage.getItem(key))return;localStorage.setItem(key,'1')}catch{}
 commerce('purchase',snapshotItems(order.items),{transaction_id:order.id,shipping:order.shipping/100,value:(order.total-order.shipping)/100})
}
