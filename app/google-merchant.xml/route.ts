import {createHash} from 'node:crypto'
import {catalog,infinitepayMode} from '../../lib/server'
import {merchantBase,merchantBrand,merchantVariants,merchantLink,merchantTitle,merchantDescription,merchantAvailability,merchantImage} from '../../lib/merchant'
export const dynamic='force-dynamic'
const xml=(value:unknown)=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]??c))
const tag=(k:string,v:unknown)=>'<g:'+k+'>'+xml(v)+'</g:'+k+'>'
const id=(value:string)=>'br-'+createHash('sha256').update(value).digest('hex').slice(0,32)
export async function GET(){
 if(!infinitepayMode())return new Response('Catálogo indisponível',{status:503,headers:{'Cache-Control':'no-store'}})
 try{
  const products=await catalog()
  const items=products.flatMap(p=>merchantVariants(p).map(v=>{
   const image=merchantImage(p.images[v.photo??0]??p.images[0])!
   const additional=[...new Set(p.images.map(merchantImage).filter((x):x is string=>!!x&&x!==image))].slice(0,10)
   return '<item>'+[
    tag('id',id(p.slug+'::'+v.id)),tag('title',merchantTitle(p,v)),tag('description',merchantDescription(p,v)),tag('link',merchantLink(p,v)),tag('image_link',image),
    tag('availability',merchantAvailability(v)),tag('price',(v.price/100).toFixed(2)+' BRL'),tag('condition','new'),tag('brand',merchantBrand),
    tag('google_product_category','Apparel & Accessories > Jewelry > Rings'),tag('product_type','Joias > Alianças'),tag('item_group_id',id(p.slug)),
    ...(v.color?[tag('color',v.color)]:[]),...(p.facts?.Material?[tag('material',p.facts.Material)]:[]),
    ...additional.map(src=>tag('additional_image_link',src))
   ].join('')+'</item>'
  }))
  const body='<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>'+xml(merchantBrand)+'</title><link>'+merchantBase+'</link><description>Catálogo de alianças da Bridges</description>'+items.join('\n')+'</channel></rss>'
  return new Response(body,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=60, must-revalidate','X-Content-Type-Options':'nosniff'}})
 }catch{return new Response('Catálogo temporariamente indisponível',{status:503,headers:{'Cache-Control':'no-store'}})}
}
