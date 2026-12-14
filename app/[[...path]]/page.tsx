import type {Metadata} from 'next'
import {cache} from 'react'
import {notFound} from 'next/navigation'
import Store from '../store'
import {loadBoot} from '../../lib/server'
import {metals,slugify} from '../../lib/shop'
import {merchantImage,merchantLink,merchantBrand,merchantTitle,merchantDescription} from '../../lib/merchant'
import {siteBase,siteName,homeTitle,homeDescription,seoPages,policyTitles,guides,guidePath,concise} from '../../lib/seo-content'
import {categoryFor,categoryProducts,productTitle,productDescription,articlePath,localTitle,localDescription,defaultCover} from '../../lib/seo-advanced'
export const dynamic='force-dynamic'
type PageProps={params:Promise<{path?:string[]}>,searchParams:Promise<Record<string,string|string[]|undefined>>}
const bootForRequest=cache(loadBoot)
function valid(parts:string[],boot:Awaited<ReturnType<typeof loadBoot>>){
 const path='/'+parts.join('/')
 const cat=categoryFor(path)
 if(cat)return categoryProducts(cat,boot.products).length>0
 if(path==='/blog'||path==='/joalheria-em-curitiba'||path==='/contato')return true
 if(parts[0]==='blog'&&parts.length===2)return !!boot.articles?.some(a=>a.slug===parts[1])
 return parts.length===0||Object.prototype.hasOwnProperty.call(seoPages,path)||parts.length===2&&(parts[0]==='produto'&&boot.products.some(p=>p.slug===parts[1])||parts[0]==='aliancas'&&metals.some(m=>slugify(m)===parts[1])||parts[0]==='politicas'&&!!boot.settings.policies[parts[1]]||parts[0]==='guias'&&guides.some(g=>g.slug===parts[1]))
}
function queryFrom(values:Record<string,string|string[]|undefined>){const q=new URLSearchParams();for(const [k,v] of Object.entries(values))if(typeof v==='string')q.set(k,v);return q}
export async function generateMetadata({params,searchParams}:PageProps):Promise<Metadata> {
 const parts=(await params).path??[],path='/'+parts.join('/'),q=queryFrom(await searchParams),boot=await bootForRequest()
 if(!valid(parts,boot))return {title:'Página não encontrada',robots:{index:false,follow:false}}
 const product=parts[0]==='produto'?boot.products.find(p=>p.slug===parts[1]):undefined
 const collection=parts[0]==='aliancas'&&parts[1]?metals.find(m=>slugify(m)===parts[1]):undefined
 const guide=parts[0]==='guias'?guides.find(g=>g.slug===parts[1]):undefined
 const [title,description]=seoPages[path]??[homeTitle,homeDescription]
 const category=categoryFor(path),article=boot.articles?.find(a=>articlePath(a)===path),override=boot.seoOverrides?.find(o=>o.path===path)
 const pageTitle=override?.title|| (product?productTitle(product):category?category.title:article?article.title:path==='/blog'?'Blog Bridges — alianças e joias':path==='/joalheria-em-curitiba'?localTitle:path==='/contato'?'Contato Bridges Alianças':collection?'Alianças de '+collection:guide?guide.title:parts[0]==='politicas'?(policyTitles[parts[1]]??'Informações da loja'):title)
 const desc=concise(override?.description||(product?productDescription(product):category?category.description:article?article.description:path==='/blog'?'Artigos e orientações sobre ouro 18k, cuidados, medidas e escolha de alianças.':path==='/joalheria-em-curitiba'||path==='/contato'?localDescription:collection?'Conheça os modelos de alianças de '+collection.toLowerCase()+' da Bridges. Confira os preços e escolha os detalhes da sua peça em Curitiba.':guide?guide.description:parts[0]==='politicas'?boot.settings.policies[parts[1]]:description))
 let canonical=siteBase+path
 let index=process.env.BRIDGES_MODE==='production'&&!boot.demo&&!boot.local&&!['admin','checkout','acompanhar','sacola','sob-medida'].includes(parts[0])
 if(override?.index===false)index=false
 if(parts[0]==='aliancas'||category){
  const total=category?categoryProducts(category,boot.products).length:boot.products.filter(p=>!collection||p.collection===collection).length
  const page=Number(q.get('pagina')??1)
  if(Number.isSafeInteger(page)&&page>1&&page<=Math.ceil(total/24))canonical+='?pagina='+page
  if(total===0||!Number.isSafeInteger(page)||page<1||page>Math.max(1,Math.ceil(total/24))||['q','cor','estilo','largura','acabamento','disponibilidade','max','ordem','origem'].some(k=>q.has(k)))index=false
 }
 const image=merchantImage(override?.image||article?.cover||product?.images[0]||boot.settings.hero)??siteBase+'/img/campanha/joia-compromisso.webp'
 return {title:path==='/'?{absolute:override?.title||homeTitle}:pageTitle,description:desc,alternates:{canonical},robots:{index,follow:!boot.demo&&!boot.local,googleBot:{index,follow:!boot.demo&&!boot.local,'max-image-preview':'large','max-snippet':-1,'max-video-preview':-1}},openGraph:{type:guide||article?'article':'website',locale:'pt_BR',siteName,title:pageTitle,description:desc,url:canonical,images:[{url:image,alt:pageTitle}]},twitter:{card:'summary_large_image',title:pageTitle,description:desc,images:[image]}}
}
export default async function Page({params,searchParams}:PageProps) {
 const parts=(await params).path??[],path='/'+parts.join('/'),query=queryFrom(await searchParams),boot=await bootForRequest()
 if(!valid(parts,boot))notFound()
 const product=parts[0]==='produto'?boot.products.find(p=>p.slug===parts[1]):undefined
 const guide=parts[0]==='guias'?guides.find(g=>g.slug===parts[1]):undefined
 const selected=product?.variants.find(v=>v.id===query.get('variante'))??product?.variants.find(v=>v.color===query.get('cor')&&v.stock!==0)??product?.variants.find(v=>v.stock!==0)??product?.variants[0]
 const category=categoryFor(path),article=boot.articles?.find(a=>articlePath(a)===path)
 const graph:Record<string,unknown>[]=[]
 if(process.env.BRIDGES_MODE==='production'&&!boot.demo&&!boot.local&&!['admin','checkout','sacola','acompanhar'].includes(parts[0])){
  const orgId=siteBase+'/#organization',webId=siteBase+'/#website'
  graph.push({'@type':['JewelryStore','Organization'],'@id':orgId,name:siteName,legalName:'Bridges Joias Ltda',url:siteBase,logo:siteBase+'/img/bridges-mark.webp',image:merchantImage(boot.settings.hero)??siteBase+'/img/campanha/joia-compromisso.webp',telephone:'+'+boot.settings.whatsapp.replace(/\D/g,''),email:boot.settings.email,taxID:'27.798.841/0001-42',address:{'@type':'PostalAddress',streetAddress:'Alameda Doutor Muricy, 650, CJ 0032, Cond. Augusta Ed.',addressLocality:'Curitiba',addressRegion:'PR',postalCode:'80020-040',addressCountry:'BR'},sameAs:[boot.settings.instagram].filter(Boolean)})
  graph.push({'@type':'WebSite','@id':webId,url:siteBase,name:siteName,inLanguage:'pt-BR',publisher:{'@id':orgId}})
  graph.push({'@type':path==='/sobre'?'AboutPage':path==='/contato'?'ContactPage':category||path==='/aliancas'||path==='/blog'?'CollectionPage':'WebPage','@id':siteBase+path+'#webpage',url:siteBase+path,name:category?.title??article?.title??product?.name??seoPages[path]?.[0]??(path==='/'?siteName:path==='/joalheria-em-curitiba'?localTitle:path==='/contato'?'Contato':path==='/blog'?'Blog Bridges':guide?.title??'Bridges Alianças'),isPartOf:{'@id':webId},about:{'@id':orgId},inLanguage:'pt-BR'})
  if(parts.length){
   const crumb=[{'@type':'ListItem',position:1,name:'Início',item:siteBase+'/'}]
   if(product)crumb.push({'@type':'ListItem',position:2,name:'Alianças',item:siteBase+'/aliancas'})
   if(article)crumb.push({'@type':'ListItem',position:2,name:'Blog',item:siteBase+'/blog'})
   if(guide)crumb.push({'@type':'ListItem',position:2,name:'Guias',item:siteBase+'/guias'})
   if(parts[0]==='aliancas'&&parts.length===2)crumb.push({'@type':'ListItem',position:2,name:'Alianças',item:siteBase+'/aliancas'})
   crumb.push({'@type':'ListItem',position:crumb.length+1,name:product?.name??category?.title??article?.title??guide?.title??seoPages[path]?.[0]??policyTitles[parts[1]]??metals.find(m=>slugify(m)===parts[1])??'Informações da loja',item:siteBase+path})
   graph.push({'@type':'BreadcrumbList',itemListElement:crumb})
  }
  if(product&&selected){
   const variants=product.variants.filter(v=>v.price>0).map(v=>({'@type':'Product','@id':merchantLink(product,v)+'#product',name:merchantTitle(product,v),description:merchantDescription(product,v),sku:v.sku,color:v.color??v.metal,material:product.facts?.Material??v.metal,image:[merchantImage(product.images[v.photo??0]??product.images[0]),...product.images.map(merchantImage)].filter(Boolean),url:merchantLink(product,v),...(boot.checkout&&product.sale!=='quote'?{offers:{'@type':'Offer',url:merchantLink(product,v),priceCurrency:'BRL',price:v.price/100,itemCondition:'https://schema.org/NewCondition',availability:'https://schema.org/'+(v.stock===0?'OutOfStock':'InStock'),seller:{'@id':orgId}}}:{})}))
   if(variants.length)graph.push({'@type':'ProductGroup','@id':siteBase+path+'#group',name:product.name,description:product.description,image:product.images.map(merchantImage).filter(Boolean),brand:{'@type':'Brand',name:merchantBrand},productGroupID:product.slug,variesBy:['https://schema.org/color'],hasVariant:variants})
  }
  if(category){const all=categoryProducts(category,boot.products),n=Math.max(1,Number(query.get('pagina'))||1),items=all.slice((n-1)*24,n*24);graph.push({'@type':'ItemList',itemListElement:items.map((p,i)=>({'@type':'ListItem',position:(n-1)*24+i+1,url:siteBase+'/produto/'+p.slug,name:p.name}))});graph.push({'@type':'FAQPage',mainEntity:category.faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))})}
  if(article)graph.push({'@type':'BlogPosting',headline:article.title,description:article.description,mainEntityOfPage:siteBase+articlePath(article),author:article.author==='Bridges Alianças'?{'@id':orgId}:{'@type':'Person',name:article.author},publisher:{'@id':orgId},datePublished:article.publishedAt,dateModified:article.updatedAt,image:merchantImage(article.cover||defaultCover),inLanguage:'pt-BR'})
  if(guide)graph.push({'@type':'Article',headline:guide.title,description:guide.description,mainEntityOfPage:siteBase+guidePath(guide.slug),inLanguage:'pt-BR',author:{'@id':orgId},publisher:{'@id':orgId},image:siteBase+'/img/campanha/joia-compromisso.webp'})
 }
 return <>{graph.length>0&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c')}}/>}<Store boot={boot} initialPath={path+(query.size?'?'+query:'')}/></>
}
