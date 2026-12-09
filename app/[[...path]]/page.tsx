import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import Store from '../store'
import {loadBoot} from '../../lib/server'
import {bestPrice,metals,slugify} from '../../lib/shop'
export const dynamic='force-dynamic'
type PageProps={params:Promise<{path?:string[]}>,searchParams:Promise<Record<string,string|string[]|undefined>>}
const text:Record<string,[string,string]>={
  aliancas:['Alianças','Escolha alianças em ouro, prata e metais combinados.'],
  'guia-de-aros':['Guia de Aros','Aprenda a medir o diâmetro interno da sua aliança.'],
  'sob-medida':['Alianças sob medida','Solicite à Bridges um orçamento para alianças personalizadas.'],
  sobre:['Sobre a Bridges','Joalheria especializada em alianças personalizadas em Curitiba.'],
  sacola:['Sacola','Confira os detalhes selecionados.'],checkout:['Checkout','Confirme sua compra.'],
  acompanhar:['Acompanhar pedido','Consulte o status do pedido Bridges.'],admin:['Painel Bridges','Administração da loja Bridges.'],
  politicas:['Políticas','Consulte as condições publicadas pela Bridges.']
}
export async function generateMetadata({params}:PageProps):Promise<Metadata> {
  const parts=(await params).path??[], url='/'+parts.join('/')
  const boot=await loadBoot()
  const product=parts[0]==='produto'?boot.products.find(p=>p.slug===parts[1]):undefined
  const collection=parts[0]==='aliancas'&&parts[1]?metals.find(m=>slugify(m)===parts[1]):undefined
  const [title,description]=text[parts[0]]??['Bridges Alianças','Alianças personalizadas em ouro e prata em Curitiba e região metropolitana.']
  const pageTitle=product?.name??collection??title
  const desc=product?.description??description
  return {title:parts.length?pageTitle:{absolute:'Bridges Alianças | Alianças personalizadas em Curitiba'},description:desc,alternates:{canonical:url},robots:{index:!boot.demo&&!['admin','checkout','acompanhar','sacola'].includes(parts[0]),follow:!boot.demo},
    openGraph:{title:pageTitle,description:desc,url,images:(product?.images??(boot.settings.hero?[boot.settings.hero]:[])).slice(0,1)}}
}
export default async function Page({params,searchParams}:PageProps) {
  const parts=(await params).path??[], query=new URLSearchParams()
  const boot=await loadBoot()
  const product=parts[0]==='produto'?boot.products.find(p=>p.slug===parts[1]):undefined
  if(parts.length&&!(parts.length===1&&parts[0] in text&&parts[0]!=='politicas')&&
    !(parts.length===2&&(product||parts[0]==='aliancas'&&metals.some(m=>slugify(m)===parts[1])||parts[0]==='politicas'&&boot.settings.policies[parts[1]]))) notFound()
  for(const [key,value] of Object.entries(await searchParams)){if(typeof value==='string')query.set(key,value)}
  const item=product&&!boot.demo?{'@context':'https://schema.org','@type':'Product',name:product.name,description:product.description,
    image:product.images,brand:{'@type':'Brand',name:'Bridges Alianças'},
    ...(boot.checkout&&product.sale!=='quote'&&Number.isFinite(bestPrice(product))?{offers:{'@type':'Offer',priceCurrency:'BRL',price:bestPrice(product)/100,availability:'https://schema.org/'+(product.variants.some(v=>(v.stock??0)>0)?'InStock':'PreOrder')}}:{})}:null
  return <>{item&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(item).replace(/</g,'\\u003c')}}/>}<Store boot={boot} initialPath={'/'+parts.join('/')+(query.size?'?'+query:'')}/></>
}
