import type {Product,Variant} from './shop'
export const merchantBase='https://loja.bridgesaliancas.com.br'
export const merchantAccount='10804675677'
export const merchantFeedUrl=merchantBase+'/google-merchant.xml'
export const merchantBrand='Bridges Alianças'
export function merchantImage(src:string|undefined){
 if(!src)return undefined
 try{const url=new URL(src,merchantBase);return url.protocol==='https:'?url.href:undefined}catch{return undefined}
}
export const merchantLink=(p:Product,v:Variant)=>merchantBase+'/produto/'+encodeURIComponent(p.slug)+'?variante='+encodeURIComponent(v.id)
export function merchantVariants(p:Product){
 return p.published&&p.sale!=='quote'?p.variants.filter(v=>Number.isSafeInteger(v.price)&&v.price>0&&v.stock!==0&&v.aros.length>0&&!!merchantImage(p.images[v.photo??0]??p.images[0])):[]
}
export const merchantTitle=(p:Product,v:Variant)=>[p.name,v.color??v.metal,p.sale==='pair'?'Par':'Unidade'].filter(Boolean).join(' — ').slice(0,150)
export const merchantDescription=(p:Product,v:Variant)=>[p.description,p.facts?.Material,p.facts?.Peso,v.color,v.stones,p.sale==='pair'?'Venda por par.':'Venda por unidade.',v.stock===null?'Produzida sob encomenda.':''].filter(Boolean).join(' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,5000)
export const merchantAvailability=(v:Variant)=>v.stock===0?'out_of_stock':'in_stock'
