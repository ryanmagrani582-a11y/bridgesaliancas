'use client'
import React,{useEffect,useRef,useState} from 'react'
import type {FormEvent,ReactNode} from 'react'
import {availability,bestPrice,delivery,digits,engravingPattern,evaluate,metals,money,norm,paymentLabels,slugify,wa,hasEstimate} from '../lib/shop'
import type {CartLine,Order,Product,Settings,ShippingRate} from '../lib/shop'
import {call,localData,stored} from '../lib/client'
import type {Boot} from '../lib/client'
import {Admin} from './admin'
import {goldColors,styles} from '../lib/bridges-catalog'
import {guides,guidePath,homeTitle} from '../lib/seo-content'
import {activeCategories,categoryFor,categoryProducts,articlePath,defaultCover,localTitle} from '../lib/seo-advanced'
import {Analytics} from './analytics'
import {event,commerce,item,cartItems,purchase} from '../lib/analytics'

const icons:Record<string,ReactNode> = {
  instagram:<><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01" strokeWidth="2.5"/></>,
  search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  bag:<><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></>,
  user:<><circle cx="12" cy="8" r="3.3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
  menu:<path d="M4 6h16M4 12h16M4 18h16"/>,
  shield:<><path d="M12 22s7-4 7-11V5l-7-3-7 3v6c0 7 7 11 7 11Z"/><path d="m9 12 2 2 4-4"/></>,
  diamond:<path d="m3 9 4-5h10l4 5-9 12L3 9Zm0 0h18M8 9l4 12 4-12"/>,
  ruler:<><path d="m3 16 13-13 5 5L8 21 3 16Z"/><path d="m7 12 2 2m2-6 2 2m2-6 2 2"/></>,
  pin:<><path d="M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  chat:<><path d="M20.5 11.5a8.5 8.5 0 0 1-12.7 7.4L4 20l1.2-3.8a8.5 8.5 0 1 1 15.3-4.7Z"/><path d="M9 8c0 3 2 5 5 6l1-1.5-2-.8-.8.8a6 6 0 0 1-2.7-2.7l.7-.9L9.5 7Z"/></>,
}
export function Icon({name}:{name:string}) {return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>}
export function Pic({src,alt,priority=false,cls,width=0}:{src?:string,alt:string,priority?:boolean,cls?:string,width?:number}) {
  let image=src
  if(width&&src?.startsWith('https://cdn.shopify.com/')){
    const url=new URL(src)
    url.searchParams.set('width',String(width))
    image=url.href
  }
  const responsive=width>0&&src?.startsWith('https://cdn.shopify.com/')?[...new Set([240,360,480,width].filter(n=>n<=width))].map(n=>{const url=new URL(src);url.searchParams.set('width',String(n));return url.href+' '+n+'w'}).join(', '):undefined
  return image?<img src={image} srcSet={responsive} sizes={responsive?(width>800?'(max-width: 680px) 94vw, 50vw':width>400?'(max-width: 680px) 46vw, (max-width: 1100px) 30vw, 25vw':width+'px'):undefined} alt={alt} className={cls} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'} decoding="async"/>:<div className={'image-placeholder '+(cls??'')}/>
}

export default function Store({boot,initialPath='/'}:{boot:Boot,initialPath?:string}) {
  const [path,setPath]=useState(initialPath)
  const [products,setProducts]=useState(boot.products)
  const [settings,setSettings]=useState(boot.settings)
  const [cart,setCart]=useState<CartLine[]>([])
  const [ready,setReady]=useState(false)
  const [menu,setMenu]=useState(false)
  const [search,setSearch]=useState(false)
  const [searchText,setSearchText]=useState('')
  const refresh=()=>{if(boot.local){const data=localData();setProducts(data.products.filter(p=>p.published));setSettings(data.settings)}}
  useEffect(()=>{
    const sync=()=>{setPath(boot.local&&location.hash?location.hash.slice(1):location.pathname+location.search);refresh()}
    sync();setCart(stored('bridges-cart-'+(boot.local?'preview':'shop'),[]));setReady(true)
    window.addEventListener('popstate',sync)
    window.addEventListener('hashchange',sync)
    return ()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync)}
  },[boot.local])
  useEffect(()=>{if(ready) localStorage.setItem('bridges-cart-'+(boot.local?'preview':'shop'),JSON.stringify(cart))},[cart,ready,boot.local])
  function go(next:string,scroll=true) {
    if(boot.local) history.pushState(null,'','#'+next)
    else history.pushState(null,'',next)
    setPath(next);setMenu(false);setSearch(false);refresh()
    if(scroll) window.scrollTo(0,0)
  }
  const link=(url:string,children:ReactNode,cls?:string)=><a href={boot.local?'#'+url:url} className={cls} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();if(url.startsWith('/produto/')){const [target,qs]=url.split('?'),p=products.find(p=>target==='/produto/'+p.slug),params=new URLSearchParams(qs),v=p?.variants.find(v=>v.id===params.get('variante'))??p?.variants.find(v=>v.color===params.get('cor')&&v.stock!==0)??p?.variants.find(v=>v.stock!==0);if(p&&v)commerce('select_item',[item(p,v)])}go(url)}}}>{children}</a>
  const pathname=path.split('?')[0]
  const seoCategory=categoryFor(pathname)
  const categoryLinks=activeCategories(products)
  const params=new URLSearchParams(path.split('?')[1])
  const product=products.find(p=>pathname==='/produto/'+p.slug)
  const title=product?.name??seoCategory?.title??boot.articles?.find(a=>articlePath(a)===pathname)?.title??guides.find(g=>guidePath(g.slug)===pathname)?.title??({'/guias':'Guias de alianças','/aliancas':'Alianças','/sob-medida':'Sob Medida','/guia-de-aros':'Guia de Aros','/sobre':'Sobre a Bridges','/sacola':'Sacola','/checkout':'Checkout','/acompanhar':'Acompanhar pedido','/admin':'Painel Bridges'} as Record<string,string>)[pathname]
  useEffect(()=>{if(pathname!==initialPath.split('?')[0])document.title=title?title+' | Bridges Alianças':pathname==='/blog'?'Blog | Bridges Alianças':homeTitle},[title,pathname,initialPath])
  const add=(lines:CartLine[])=>{evaluate(products,[...cart,...lines]);commerce('add_to_cart',cartItems(products,lines));setCart(prev=>[...prev,...lines]);go('/sacola')}
  const curated=styles.filter(style=>products.some(p=>p.styles?.includes(style.id)))
  const hasCatalog=curated.length>0
  const hasPricedProducts=products.some(p=>p.sale!=='quote'||hasEstimate(p))
  const hasMixedSources=products.some(p=>p.official)&&products.some(p=>!p.official)
  const cards=(items:Product[],tone?:string|null)=><div className="cards"><ListMeasurement products={items} tone={tone}/>{items.map(p=>{
    const choice=tone?p.variants.find(v=>v.color===tone):undefined
    const photo=choice?.photo??0
    const detail=p.images.length>p.variants.length?p.variants.length:photo===0?1:0
    const href='/produto/'+p.slug+(choice?.color?'?cor='+encodeURIComponent(choice.color):'')
    const price=bestPrice(p)
    const badge=p.facts?.Material||(p.collection==='Material sob consulta'?p.facts?.Perfil:p.collection)
    return <article className="product-card" key={p.slug}>
      {link(href,<><div className={'card-image '+(p.styles?'catalog-image':'')}><Pic src={p.images[photo]??p.images[0]} alt={p.name} width={550}/>{p.images[detail]&&p.images[detail]!==p.images[photo]&&<Pic src={p.images[detail]} alt="" cls="alt-photo" width={550}/>}</div><div className="card-meta">{badge}<span>{p.facts?.Referência??(p.sale==='pair'?'Por par':p.sale==='unit'?'Por unidade':'Sob medida')}</span></div><h3>{p.name}</h3><div className="card-price">{p.sale==='quote'?(hasEstimate(p)&&Number.isFinite(price)?'Estimativa: '+money(price):'Sob consulta'):Number.isFinite(price)?<InstallmentPrice cents={price} enabled={boot.checkout&&!boot.demo&&settings.installments10Confirmed===true} from={p.variants.some(v=>v.stock!==0&&v.price>price)}/>: 'Indisponível'}</div></>)}
    </article>
  })}</div>
  const genericWhatsapp=wa(settings,'Olá! Gostaria de saber mais sobre as alianças da Bridges.')
  function submitSearch(e:FormEvent) {e.preventDefault();event('search',{search_type:'catalogo'});go('/aliancas?q='+encodeURIComponent(searchText))}
  let content:ReactNode
  if(pathname==='/') content=<>
    <HomeHero settings={settings} hasCatalog={hasCatalog} link={link} whatsapp={genericWhatsapp}/>
    <div className="benefits home-benefits"><div className="wrap benefits-in"><span><Icon name="diamond"/>Personalização sob medida</span><span><Icon name="shield"/>Garantia de fabricação vitalícia</span><span><Icon name="ruler"/>Orientação para escolher os aros</span><span><Icon name="pin"/>Curitiba e região</span></div></div>
    <BridgesHighlights products={products} link={link} installments={boot.checkout&&!boot.demo&&settings.installments10Confirmed===true}/>
    {hasCatalog&&<section className="wrap section profiles"><div className="section-heading"><div><p className="eyebrow">Coleções Bridges</p><h2>Encontre o seu estilo</h2></div>{link('/aliancas','Ver catálogo oficial','text-link')}</div><div className="profiles-grid">{curated.map(style=>{
      const sample=products.find(p=>p.slug===style.sample)??products.find(p=>p.styles?.includes(style.id))
      return <React.Fragment key={style.id}>{link('/aliancas?estilo='+style.id,<><Pic src={sample?.images[0]} alt="" width={420}/><strong>{style.name}</strong></>,'profile-card')}</React.Fragment>
    })}</div></section>}
    {hasCatalog&&<BridgesEditorial link={link}/>}
    <section className="wrap section split"><div className="atelier-photo"><Pic src={hasCatalog?'/img/editorial/detalhes.webp':boot.demo?'/img/atelier.webp':settings.hero} alt="Detalhe de uma aliança"/></div><div><p className="eyebrow">Atendimento personalizado</p><h2>Crie suas alianças sob medida</h2><p>Escolha o modelo, os aros e os detalhes de cada peça com a ajuda da equipe Bridges.</p>{link('/aliancas','Escolher minhas alianças','btn gold home-gold')}</div></section>
    <section className="bridges-care" aria-label="Guia de aros e garantia">
      <div className="wrap bridges-care-grid">
        <article className="bridges-care-card">
          <span className="bridges-care-icon"><Icon name="ruler"/></span>
          <div><h2>Encontre o seu aro</h2><p>Aprenda a medir uma aliança que já serve bem e tenha mais segurança na escolha.</p>
            {link('/guia-de-aros','Ver guia de aros','text-link')}
          </div>
        </article>
        <article className="bridges-care-card">
          <span className="bridges-care-icon"><Icon name="shield"/></span>
          <div><h2>Garantia vitalícia</h2><p>Cobertura para defeitos de fabricação. A equipe Bridges pode orientar sobre polimento, solda e ajustes.</p>
            {settings.policies.garantia?link('/politicas/garantia','Consultar condições','text-link'):<a className="text-link" href={genericWhatsapp}>Consultar condições</a>}
          </div>
        </article>
      </div>
    </section>
    <section className="wrap section seo-guides"><div className="section-heading"><div><p className="eyebrow">Guia Bridges</p><h2>Escolha suas alianças com confiança</h2></div>{link('/guias','Todos os guias','text-link')}</div><div className="seo-guide-grid">{guides.map(g=><article key={g.slug}><h3>{link(guidePath(g.slug),g.title)}</h3><p>{g.description}</p>{link(guidePath(g.slug),'Ler guia','text-link')}</article>)}</div></section>
    <section className="wrap section narrow"><h2>Perguntas frequentes</h2>{settings.faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
  </>
  else if(pathname==='/aliancas'||pathname.startsWith('/aliancas/')||seoCategory) {
    const collection=metals.find(m=>slugify(m)===pathname.split('/')[2])??''
    const q=params.get('q')??''
    const color=seoCategory?.color??params.get('cor')
    const official=params.get('origem')==='oficial'
    const style=curated.find(item=>item.id===params.get('estilo'))
    const matching=(seoCategory?categoryProducts(seoCategory,products):products).filter(p=>{
      if((collection&&p.collection!==collection)||(official&&!p.official)||(style&&!p.styles?.includes(style.id)))return false
      const keywords=[p.name,p.description,...Object.values(p.facts??{}),...p.variants.flatMap(v=>[v.sku,v.color??v.metal,v.finish,String(v.width),v.stones??''])]
      if(q&&!norm(keywords.join(' ')).includes(norm(q)))return false
      return p.variants.some(v=>(!color||v.color===color)&&(!params.get('largura')||v.width===Number(params.get('largura')))&&(!params.get('acabamento')||v.finish===params.get('acabamento'))&&(!params.get('disponibilidade')||availability(v,p)===params.get('disponibilidade'))&&(!params.get('max')||((p.sale!=='quote'||hasEstimate(p))&&v.price<=Math.round(Number(params.get('max'))*100))))
    })
    if(params.get('ordem')==='preco')matching.sort((a,b)=>(a.sale==='quote'&&!hasEstimate(a)?Infinity:bestPrice(a))-(b.sale==='quote'&&!hasEstimate(b)?Infinity:bestPrice(b)))
    if(params.get('ordem')==='nome')matching.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
    const pages=Math.max(1,Math.ceil(matching.length/24))
    const rawPage=Number(params.get('pagina'))
    const page=Number.isSafeInteger(rawPage)?Math.max(1,Math.min(pages,rawPage)):1
    const pageUrl=(n:number)=>{const next=new URLSearchParams(params);if(n>1)next.set('pagina',String(n));else next.delete('pagina');return pathname+(next.size?'?'+next:'')}
    const baseQuery=official?'?origem=oficial':''
    const styleUrl=(id:string)=>'/aliancas'+(official?'?origem=oficial&':'?')+'estilo='+id
    function apply(e:FormEvent<HTMLFormElement>) {
      e.preventDefault()
      const next=new URLSearchParams()
      for(const [k,v] of new FormData(e.currentTarget))if(v)next.set(k,String(v))
      go(pathname+(next.size?'?'+next:''),false)
    }
    const widths=[...new Set(products.flatMap(p=>p.variants.map(v=>v.width)).filter(Boolean))].sort((a,b)=>a-b).map(String)
    const finishes=[...new Set(products.flatMap(p=>p.variants.map(v=>v.finish)).filter(Boolean))].sort()
    const options:[string,string,string[]][]=[['cor','Cor do ouro',goldColors],['largura','Largura (mm)',widths],['acabamento','Acabamento',finishes],['disponibilidade','Disponibilidade',['Pronta entrega','Sob encomenda','Indisponível']]]
    content=<section className="wrap section catalog"><div className="page-heading"><p className="eyebrow">Coleção Bridges</p><p className="crumb">{link('/','Início')} / {link('/aliancas','Alianças')}{seoCategory?' / '+seoCategory.title:''}</p><h1>{seoCategory?.title||style?.name||collection||(official?'Catálogo oficial':'Alianças e anéis')}</h1>{seoCategory&&<p className="lead">{seoCategory.description}</p>}</div>
      <nav className="collection-tabs" aria-label="Coleções">{link('/aliancas','Todos os modelos',(!official||!hasMixedSources)&&!style?'active':'')}{hasMixedSources&&link('/aliancas?origem=oficial','Catálogo oficial',official&&!style?'active':'')}{curated.map(item=><React.Fragment key={item.id}>{link(styleUrl(item.id),item.name,style?.id===item.id?'active':'')}</React.Fragment>)}</nav>
      <nav className="seo-category-links" aria-label="Categorias de alianças">{categoryLinks.map(c=><React.Fragment key={c.path}>{link(c.path,c.title,c.path===pathname?'active':'')}</React.Fragment>)}</nav>
      <details className="filters" open={!!q||!!color||options.some(([id])=>!!params.get(id))||!!params.get('max')||!!params.get('ordem')}><summary>Buscar, filtrar e ordenar</summary><form key={path} onSubmit={apply}>
      {style&&<input type="hidden" name="estilo" value={style.id}/>}
      {official&&<input type="hidden" name="origem" value="oficial"/>}
      <label>Busca<input name="q" defaultValue={q} placeholder="Nome, referência ou detalhe"/></label>
      {options.filter(([, ,values])=>values.length).map(([id,label,values])=><label key={id}>{label}<select name={id} defaultValue={params.get(id)??''}><option value="">Todas</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
      {hasPricedProducts&&<label>Até R$<input type="number" min="0" name="max" defaultValue={params.get('max')??''}/></label>}<label>Ordenar<select name="ordem" defaultValue={params.get('ordem')??''}><option value="">Destaques</option>{hasPricedProducts&&<option value="preco">Menor preço</option>}<option value="nome">Nome</option></select></label><div className="actions"><button className="btn">Aplicar</button>{link(style?styleUrl(style.id):pathname+baseQuery,'Limpar','text-link')}</div>
      </form></details><p className="muted catalog-count">{matching.length} {matching.length===1?'modelo':'modelos'}</p>{matching.length?cards(matching.slice((page-1)*24,page*24),color):<p>Nenhum modelo encontrado.</p>}
      {pages>1&&<nav className="pagination" aria-label="Páginas do catálogo">{page>1&&link(pageUrl(page-1),'Anterior','btn light')}<span>Página {page} de {pages}</span>{page<pages&&link(pageUrl(page+1),'Próxima','btn light')}</nav>}
      {seoCategory&&<div className="seo-category-copy"><h2>Sobre {seoCategory.title.toLowerCase()}</h2><p>{seoCategory.body}</p><h2>Dúvidas frequentes</h2>{seoCategory.faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}<p>{link('/guias','Consulte os guias de escolha e medidas','text-link')}</p></div>}
    </section>
  } else if(product) content=<><Configure key={product.slug+'-'+(params.get('variante')??params.get('cor')??'')} product={product} initialColor={params.get('cor')} initialVariant={params.get('variante')} settings={settings} link={link} go={go} add={add} canBuy={boot.checkout}/><section className="wrap section"><h2>Veja também</h2>{cards(products.filter(p=>p.slug!==product.slug&&p.variants.some(v=>v.stock!==0)).sort((a,b)=>Number(b.facts?.Perfil===product.facts?.Perfil)-Number(a.facts?.Perfil===product.facts?.Perfil)).slice(0,3))}<div className="seo-category-links">{categoryLinks.filter(c=>c.match(product)).map(c=><React.Fragment key={c.path}>{link(c.path,c.title)}</React.Fragment>)}{link('/guias','Guias de alianças')}{link('/joalheria-em-curitiba','Atendimento em Curitiba')}</div></section></>
  else if(pathname==='/blog'||pathname.startsWith('/blog/')) content=<BlogPage boot={boot} path={pathname} link={link}/>
  else if(pathname==='/joalheria-em-curitiba'||pathname==='/contato') content=<section className="wrap section narrow"><p className="crumb">{link('/','Início')} / Atendimento</p><h1>{pathname==='/contato'?'Contato Bridges Alianças':localTitle}</h1><p>Bridges Joias Ltda · CNPJ 27.798.841/0001-42</p><h2>Endereço oficial</h2><address>Alameda Doutor Muricy, 650 — CJ 0032, Cond. Augusta Ed., Centro, Curitiba — PR, CEP 80020-040.</address><p>Confirme com a equipe a disponibilidade de atendimento presencial antes de visitar.</p>{settings.hours&&<p>{settings.hours}</p>}<p><a href={genericWhatsapp}>WhatsApp: {settings.whatsapp}</a> · <a href={'mailto:'+settings.email}>{settings.email}</a></p><div className="actions"><a href="https://www.google.com/maps/search/?api=1&query=Alameda+Doutor+Muricy+650+Curitiba+PR" target="_blank" rel="noopener noreferrer" className="btn light">Como chegar</a><a href={genericWhatsapp} className="btn">Falar com a Bridges</a>{link('/aliancas','Ver catálogo','btn light')}</div></section>
  else if(pathname==='/guias'||pathname.startsWith('/guias/')) content=<GuidesPage path={pathname} link={link}/>
  else if(pathname==='/guia-de-aros') content=<section className="wrap section narrow"><h1>Guia de Aros</h1><AroGuide settings={settings} demo={boot.demo}/></section>
  else if(pathname==='/sob-medida') content=<section className="wrap section narrow"><h1>Escolha suas alianças</h1><p>Selecione o modelo e personalize cada peça diretamente no catálogo.</p>{link('/aliancas','Ver catálogo','btn')}</section>
  else if(pathname==='/sacola') content=<Bag products={products} cart={cart} setCart={setCart} link={link} canBuy={boot.checkout} installments={boot.checkout&&!boot.demo&&settings.installments10Confirmed===true}/>
  else if(pathname==='/checkout') content=<Checkout boot={boot} settings={settings} products={products} cart={cart} done={(token,paymentUrl)=>{setCart([]);try{localStorage.setItem('bridges-cart-'+(boot.local?'preview':'shop'),'[]')}catch{}go('/acompanhar?token='+encodeURIComponent(token));if(paymentUrl)window.location.assign(paymentUrl)}}/>
  else if(pathname==='/acompanhar') content=<Track key={path} boot={boot} token={params.get('token')??''} go={go} refresh={refresh} retry={items=>{setCart(items.map(item=>({key:crypto.randomUUID(),slug:item.slug,variant:item.variant,sizes:item.sizes,inscriptions:item.inscriptions,qty:item.qty})));go('/sacola')}}/>
  else if(pathname==='/admin') content=<Admin boot={boot} refresh={refresh}/>
  else if(pathname==='/sobre') content=<section className="wrap section narrow"><p className="eyebrow">Curitiba e região metropolitana</p><h1>Bridges Alianças em Curitiba</h1><p>A Bridges Alianças desenvolve peças em ouro, prata e metais combinados, com atendimento para escolher o modelo e personalizar cada detalhe.</p><p>Para desenvolver um par sob medida ou consultar a disponibilidade em outra região, converse com a equipe.</p><h2>Onde encontrar a Bridges</h2><p>Alameda Doutor Muricy, 650 — CJ 0032, Cond. Augusta Ed., Centro, Curitiba — PR, CEP 80020-040. Confirme o atendimento com a equipe antes de visitar.</p><p>{link('/guias','Guias de alianças e medidas','text-link')} · {link('/aliancas','Catálogo de alianças','text-link')}</p><a href={genericWhatsapp} className="btn">Falar com uma consultora</a></section>
  else if(pathname.startsWith('/politicas/')&&settings.policies[pathname.split('/')[2]]) content=<section className="wrap section narrow"><h1>{policyNames[pathname.split('/')[2]]??'Informações da loja'}</h1><p className="policy-copy">{settings.policies[pathname.split('/')[2]]}</p></section>
  else content=<section className="wrap section narrow"><h1>Página indisponível</h1>{link('/aliancas','Ver alianças','btn')}</section>
  if(pathname==='/admin') return <>{content}</>
  return <><Frame settings={settings} boot={boot} link={link} menu={menu} setMenu={setMenu} search={search} setSearch={setSearch} searchText={searchText} setSearchText={setSearchText} submitSearch={submitSearch} quantity={cart.reduce((sum,x)=>sum+x.qty*x.sizes.length,0)}>{content}</Frame><Analytics id={boot.analyticsId} path={path}/></>
}
type Link = (url:string,children:ReactNode,cls?:string)=>ReactNode
const heroOffers = [
  {
    id:'sob-medida',title:'Feitas sob medida.',emphasis:'Para vocês.',label:'Personalização',
    copy:'Converse com a Bridges para escolher o aro e os detalhes de cada aliança.',cta:'Escolher alianças',href:'/aliancas',
    image:'/img/campanha/joia-sob-medida.webp',mobile:'/img/campanha/joia-sob-medida-mobile.webp'
  },
  {
    id:'cores',title:'Três tons de ouro.',emphasis:'Qual é o seu?',label:'Três tons de ouro',
    copy:'Compare o brilho do ouro amarelo, branco e rosé.',cta:'Conhecer a coleção',href:'/aliancas',
    image:'/img/campanha/joia-tons.webp',mobile:'/img/campanha/joia-tons-mobile.webp'
  }
]

function HomeHero({settings,hasCatalog,link,whatsapp}:{settings:Settings,hasCatalog:boolean,link:Link,whatsapp:string}) {
  const [slide,setSlide]=useState(0)
  const [playing,setPlaying]=useState(true)
  const [over,setOver]=useState(false)
  const [focused,setFocused]=useState(false)
  const [visible,setVisible]=useState(true)
  const defaultTitle=settings.heroTitle==='Duas alianças. Uma história só de vocês.'
  const first={
    id:'bridges',title:defaultTitle?'Duas alianças.':settings.heroTitle,emphasis:defaultTitle?'Uma história de vocês.':'',
    label:'Alianças em Curitiba',copy:'Alianças em ouro para celebrar o momento de vocês e usar todos os dias.',
    cta:'Ver catálogo',href:'/aliancas',
    image:settings.hero==='/img/hero.webp'?'/img/campanha/joia-compromisso.webp':settings.hero,
    mobile:settings.hero==='/img/hero.webp'&&settings.heroMobile==='/img/hero-mobile.webp'?'/img/campanha/joia-compromisso-mobile.webp':settings.heroMobile
  }
  const slides=hasCatalog?[first,...heroOffers]:[first]
  const current=slide%slides.length
  const rotating=slides.length>1&&playing&&visible&&!focused&&!over

  useEffect(()=>{
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion=()=>setPlaying(!motion.matches)
    const syncVisibility=()=>setVisible(!document.hidden)
    syncMotion()
    syncVisibility()
    motion.addEventListener('change',syncMotion)
    document.addEventListener('visibilitychange',syncVisibility)
    return ()=>{
      motion.removeEventListener('change',syncMotion)
      document.removeEventListener('visibilitychange',syncVisibility)
    }
  },[])

  useEffect(()=>{
    if(!rotating)return
    const timer=window.setTimeout(()=>setSlide((current+1)%slides.length),6500)
    return ()=>window.clearTimeout(timer)
  },[current,rotating,slides.length])

  const step=(delta:number)=>setSlide((current+delta+slides.length)%slides.length)
  return <section className="bridges-hero" aria-label="Destaques da Bridges" aria-roledescription="carrossel"
      onPointerEnter={e=>{if(e.pointerType==='mouse')setOver(true)}} onPointerLeave={()=>setOver(false)}
      onFocusCapture={e=>setFocused(!(e.target instanceof HTMLElement&&e.target.closest('[data-rotation-toggle]')))}
      onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}>
    <h1 className="bridges-sr-only">Alianças personalizadas em Curitiba — {settings.heroTitle}</h1>
    <div className="bridges-hero-scenes">
      {slides.map((item,i)=>{
        const active=current===i
        return <div className={'bridges-hero-scene '+(active?'is-active':'')} key={item.id} data-scene={item.id}
            role="group" aria-roledescription="slide" aria-label={item.label} aria-hidden={!active} inert={!active}>
          {item.image&&<picture aria-hidden="true">{item.mobile&&<source media="(max-width: 680px)" srcSet={item.mobile}/>}<Pic src={item.image} alt="" priority={i===0}/></picture>}
          <div className="wrap bridges-hero-copy"><div className="bridges-hero-panel">
            <p className="eyebrow">{item.label}</p>
            <h2 className="bridges-hero-title">{item.title}{item.emphasis&&<em>{item.emphasis}</em>}</h2>
            <p className="bridges-hero-text">{item.copy}</p>
            <div className="actions">{link(item.href,item.cta,'btn gold home-gold')}<a className="btn ghost" href={whatsapp}>Falar com uma consultora</a></div>
          </div></div>
        </div>
      })}
    </div>
    {slides.length>1&&<div className="wrap bridges-hero-rail" aria-label="Controles do carrossel">
      <button type="button" className="bridges-hero-arrow" aria-label="Banner anterior" onClick={()=>step(-1)}><span aria-hidden="true">‹</span></button>
      <div className="bridges-hero-dots">{slides.map((item,i)=><button key={item.id} type="button" aria-label={'Exibir '+item.label} aria-pressed={current===i} onClick={()=>setSlide(i)}><span/></button>)}</div>
      <button type="button" className="bridges-hero-arrow" aria-label="Próximo banner" onClick={()=>step(1)}><span aria-hidden="true">›</span></button>
      <button type="button" className="bridges-hero-rotation" data-rotation-toggle aria-label={playing?'Pausar rotação automática':'Retomar rotação automática'} onClick={()=>setPlaying(value=>!value)}>{playing?'Pausar':'Reproduzir'}</button>
    </div>}
  </section>
}
const homeSelection=[
  {slug:'catalogo-mc02',title:'Aliança meia cana'},
  {slug:'alianca-rt108',title:'Aliança reta com frisos'},
  {slug:'alianca-cv163',title:'Aliança côncava facetada'},
  {slug:'catalogo-ane03',title:'Anel dourado'}
]
function InstallmentPrice({cents,enabled,from=false}:{cents:number,enabled:boolean,from?:boolean}){
  if(!Number.isFinite(cents)||cents<=0)return <span>Indisponível</span>
  const installment=Math.floor(cents/10)
  return <div className="installment-price">{from&&<span className="installment-from">A partir de</span>}{enabled&&installment>0?<><strong className="installment-main"><span>10x de</span> {money(installment)} <span className="installment-interest">sem juros</span></strong><span className="installment-full">Total: {money(cents)}</span>{cents%10!==0&&<span className="installment-note">Ajuste de centavos na última parcela.</span>}</>:<><strong className="installment-main">{money(cents)}</strong><span className="installment-full">Consulte parcelamento no pagamento</span></>}</div>
}
function ListMeasurement({products,tone}:{products:Product[],tone?:string|null}){const signature=products.map(p=>p.slug).join('|')+'|'+(tone??'');useEffect(()=>{const list=products.flatMap(p=>{const v=p.variants.find(v=>v.stock!==0&&(!tone||v.color===tone));return v?[item(p,v)]:[]});commerce('view_item_list',list,{item_list_name:'Catálogo'})},[signature]);return null}
function BridgesHighlights({products,link,installments}:{products:Product[],link:Link,installments:boolean}) {
  const available=products.filter(p=>p.published&&p.sale!=='quote'&&p.images.length>0&&p.variants.some(v=>v.stock!==0&&v.price>0))
  const preferred=homeSelection.flatMap(item=>{
    const product=available.find(p=>p.slug===item.slug)
    return product?[product]:[]
  })
  const ordered=[...available.filter(p=>p.featured),...preferred,...available]
  const selected=Array.from(new Map(ordered.map(p=>[p.slug,p])).values()).slice(0,12).map(product=>({
    product,title:product.name,image:product.images[0]
  }))
  if(!selected.length)return null
  return <section className="bridges-selection" aria-labelledby="bridges-selection-title">
    <div className="wrap">
      <div className="bridges-selection-heading">
        <div>
          <h2 id="bridges-selection-title">Peças em destaque</h2>
          <p>Descubra nossas alianças e joias disponíveis para compra.</p>
        </div>
        {link('/aliancas','Ver catálogo completo','btn gold home-gold')}
      </div>
      <div className="bridges-selection-grid"><ListMeasurement products={selected.map(s=>s.product)}/>{selected.map(({product,title,image})=><article className="bridges-selection-card" key={product.slug}>
        {link('/produto/'+product.slug,<><div className="bridges-selection-photo"><Pic src={image} alt={product.name} width={550}/></div>
          <div className="bridges-selection-info">
            <p>{product.facts?.Referência??product.variants[0]?.sku}</p>
            <h3>{title}</h3>
            <InstallmentPrice cents={bestPrice(product)} enabled={installments} from={product.variants.some(v=>v.stock!==0&&v.price>bestPrice(product))}/>
            <span className="bridges-selection-detail">Escolher peça</span>
          </div>
        </>,'bridges-selection-link')}
      </article>)}</div>
    </div>
  </section>
}
function BridgesEditorial({link}:{link:Link}) {
  return <section className="bridges-editorial" aria-label="Estilos e tons de ouro">
    <div className="wrap bridges-editorial-grid">
      <article className="bridges-story">
        <Pic src="/img/editorial/noivos.webp" alt="Casal de noivos mostrando uma aliança"/>
        <div className="bridges-story-copy">
          <h2>O começo de um <em>para sempre.</em></h2>
          <p>Escolham juntos as alianças que vão acompanhar a história de vocês.</p>
          {link('/aliancas?estilo=meia-cana','Ver alianças clássicas','btn gold home-gold')}
        </div>
      </article>
      <article className="bridges-tones">
        <h2>Três tons de ouro</h2>
        <p>Escolha uma cor para explorar os modelos disponíveis.</p>
        <ul className="bridges-tone-list">{goldColors.map(color=><li key={color}>{link('/aliancas?cor='+encodeURIComponent(color),<>
          <span className={'bridges-metal-sample '+slugify(color)} aria-hidden="true"/>
          <span>{color}</span><span className="bridges-tone-chevron" aria-hidden="true">›</span>
        </>,'bridges-tone-link')}</li>)}</ul>
      </article>
    </div>
  </section>
}
function GuidesPage({path,link}:{path:string,link:Link}){
 const guide=guides.find(g=>guidePath(g.slug)===path)
 return <section className="wrap section seo-guides"><p className="crumb">{link('/','Início')} / {link('/guias','Guias de alianças')}{guide?' / '+guide.title:''}</p>{guide?<article className="seo-guide-article"><p className="eyebrow">Guia Bridges</p><h1>{guide.title}</h1><p className="lead">{guide.description}</p>{guide.sections.map(([heading,body])=><section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}<div className="actions">{link('/aliancas','Conhecer as alianças','btn')}{link('/guia-de-aros','Consultar guia de aros','btn light')}</div><h2>Continue a leitura</h2><div className="seo-guide-grid">{guides.filter(g=>g.slug!==guide.slug).map(g=><article key={g.slug}><h3>{link(guidePath(g.slug),g.title)}</h3><p>{g.description}</p></article>)}</div></article>:<><h1>Guias de alianças</h1><p className="lead">Informações para escolher suas peças, comparar metais e descobrir o tamanho do aro.</p><div className="seo-guide-grid">{guides.map(g=><article key={g.slug}><h2>{link(guidePath(g.slug),g.title)}</h2><p>{g.description}</p>{link(guidePath(g.slug),'Ler guia','text-link')}</article>)}</div></>}</section>
}
function BlogPage({boot,path,link}:{boot:Boot,path:string,link:Link}){
 const articles=boot.articles??[], article=articles.find(a=>articlePath(a)===path)
 return <section className="wrap section seo-guides"><p className="crumb">{link('/','Início')} / {link('/blog','Blog')}{article?' / '+article.title:''}</p>{article?<article className="seo-guide-article"><p className="eyebrow">{article.category}</p><h1>{article.title}</h1><p className="lead">{article.description}</p><p className="muted">Por {article.author}{article.publishedAt?' · '+new Date(article.publishedAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):''}</p><Pic src={article.cover||defaultCover} alt={article.title} priority/><div className="seo-blog-body">{article.body.split(/\n\n+/).map((block,i)=>block.startsWith('## ')?<h2 key={i}>{block.slice(3)}</h2>:<p key={i}>{block}</p>)}</div><div className="actions">{link('/aliancas','Ver alianças','btn')}{link('/guia-de-aros','Guia de aros','btn light')}</div>{article.related.length>0&&<div className="seo-category-links">{boot.products.filter(p=>article.related.includes(p.slug)).map(p=><React.Fragment key={p.slug}>{link('/produto/'+p.slug,p.name)}</React.Fragment>)}</div>}<h2>Leia também</h2><div className="seo-guide-grid">{articles.filter(a=>a.slug!==article.slug).slice(0,3).map(a=><article key={a.slug}><h3>{link(articlePath(a),a.title)}</h3><p>{a.description}</p></article>)}</div></article>:<><h1>Blog Bridges</h1><p className="lead">Informações sobre joias, medidas, materiais e cuidados.</p><div className="seo-guide-grid">{articles.map(a=><article key={a.slug}><Pic src={a.cover||defaultCover} alt={a.title}/><p className="eyebrow">{a.category}</p><h2>{link(articlePath(a),a.title)}</h2><p>{a.description}</p>{link(articlePath(a),'Ler artigo','text-link')}</article>)}</div>{link('/guias','Explore também nossos guias','text-link')}</>}</section>
}
function Brand(){return <span className="brand-lockup"><Pic src="/img/bridges-mark.webp" alt="" priority/><span>Bridges<small>Alianças</small></span></span>}
const policyNames:Record<string,string>={privacidade:'Privacidade',compra:'Compra',entrega:'Entrega',trocas:'Trocas',garantia:'Garantia'}
function FooterTrust({checkout}:{checkout:boolean}){
  const safeBrowsing='https://transparencyreport.google.com/safe-browsing/search?url=loja.bridgesaliancas.com.br'
  const googleSearch='https://www.google.com/search?q=Bridges+Alian%C3%A7as+Curitiba'
  return <div className="wrap footer-trust">
    {checkout&&<section className="footer-trust-section" aria-label="Meios de pagamento">
      <h3>Meios de pagamento</h3>
      <div className="footer-payment-brands">
        <span className="footer-payment-brand payment-visa" aria-label="Visa">VISA</span>
        <span className="footer-payment-brand payment-mastercard" aria-label="Mastercard"><svg viewBox="0 0 40 25" aria-hidden="true"><circle cx="15" cy="12.5" r="11" fill="#eb001b"/><circle cx="25" cy="12.5" r="11" fill="#f79e1b"/><path d="M20 2.7a11 11 0 0 1 0 19.6 11 11 0 0 1 0-19.6Z" fill="#ff5f00"/></svg><small>mastercard</small></span>
        <span className="footer-payment-brand payment-amex" aria-label="American Express"><span>AMERICAN<br/>EXPRESS</span></span>
        <span className="footer-payment-brand payment-elo" aria-label="Elo"><span>elo<span className="elo-accent">●</span></span></span>
        <span className="footer-payment-brand payment-pix" aria-label="Pix"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7.5 10.5 14 4a2.8 2.8 0 0 1 4 0l6.5 6.5h-3L17 15a1.4 1.4 0 0 1-2 0l-4.5-4.5Zm0 11L14 28a2.8 2.8 0 0 0 4 0l6.5-6.5h-3L17 17a1.4 1.4 0 0 0-2 0l-4.5 4.5ZM5.5 12.5l-2 2a2.1 2.1 0 0 0 0 3l2 2H10l4.5-4.5a2.1 2.1 0 0 1 3 0L22 19.5h4.5l2-2a2.1 2.1 0 0 0 0-3l-2-2H22L17.5 17a2.1 2.1 0 0 1-3 0L10 12.5Z" fill="#32bcad"/></svg><span>pix</span></span>
      </div>
      <small className="footer-trust-caption">Cartões de crédito e Pix · Processamento pela InfinitePay</small>
    </section>}
    <section className="footer-trust-section" aria-label="Segurança e confiança">
      <h3>Segurança e confiança</h3>
      <div className="footer-security-images">
        <a href={safeBrowsing} target="_blank" rel="noopener noreferrer" aria-label="Consultar segurança do site no Google Safe Browsing"><img src="/img/selos/site-seguro.webp" width={220} height={103} loading="lazy" decoding="async" alt="Selo ilustrativo de segurança e Google Safe Browsing"/></a>
        <a href={googleSearch} target="_blank" rel="noopener noreferrer" aria-label="Consultar avaliações atuais da Bridges no Google"><img src="/img/selos/google-avaliacoes.webp" width={180} height={66} loading="lazy" decoding="async" alt="Google — avaliações de consumidores"/></a>
      </div>
    </section>
  </div>
}
function Frame({children,settings,boot,link,menu,setMenu,search,setSearch,searchText,setSearchText,submitSearch,quantity}:{children:ReactNode,settings:Settings,boot:Boot,link:Link,menu:boolean,setMenu:(b:boolean)=>void,search:boolean,setSearch:(b:boolean)=>void,searchText:string,setSearchText:(s:string)=>void,submitSearch:(e:FormEvent)=>void,quantity:number}) {
  return <><a className="skip" href="#conteudo" onClick={e=>{e.preventDefault();document.getElementById('conteudo')?.focus()}}>Ir ao conteúdo</a><div className="top-strip">{boot.demo?'PRÉVIA DEMONSTRATIVA · SEM COBRANÇAS REAIS':'ALIANÇAS PERSONALIZADAS EM CURITIBA E REGIÃO'}</div><header className="site-header">
    <div className="wrap nav"><button className="icon mobile-menu" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Icon name="menu"/></button>{link('/',<Brand/>,'brand')}
    <nav className={menu?'open':''} aria-label="Navegação principal">{link('/aliancas','Alianças')}{link('/guia-de-aros','Guia de Aros')}{link('/guias','Guias')}{link('/blog','Blog')}{link('/sobre','Sobre a Bridges')}</nav>
    <div className="nav-tools"><a className="icon account" href={settings.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram da Bridges" title="Instagram da Bridges"><Icon name="instagram"/></a><button className="icon" aria-label="Buscar" aria-expanded={search} onClick={()=>setSearch(!search)}><Icon name="search"/></button>{link('/acompanhar',<span aria-label="Acompanhar pedido"><Icon name="user"/></span>,'icon account')}{boot.checkout&&link('/sacola',<span aria-label={'Sacola, '+quantity+' itens'}><Icon name="bag"/>{quantity>0&&<b className="counter">{quantity}</b>}</span>,'icon')}</div></div>
    {search&&<form className="wrap searchbar" onSubmit={submitSearch}><label>Buscar alianças<input autoFocus value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="Nome, SKU ou detalhe"/></label><button className="btn">Buscar</button></form>}
  </header>
  <main id="conteudo" tabIndex={-1}>{children}</main>
  <footer><div className="wrap footer-grid"><div>{link('/',<Brand/>,'brand')}<p>{settings.business}</p>{settings.hours&&<p>{settings.hours}</p>}<p><strong>Bridges Joias Ltda</strong></p><p>CNPJ: 27.798.841/0001-42</p><p>Alameda Doutor Muricy, 650 – CJ 0032, Cond. Augusta Ed.<br/>Centro, Curitiba – PR<br/>CEP: 80020-040</p></div><div><strong>Explore</strong>{link('/aliancas','Alianças')}{link('/guia-de-aros','Guia de Aros')}{link('/guias','Guias de alianças')}{link('/blog','Blog')}{link('/sobre','Sobre a Bridges')}{link('/joalheria-em-curitiba','Joalheria em Curitiba')}{link('/contato','Contato')}{link('/acompanhar','Acompanhar pedido')}</div><div><strong>Atendimento</strong><a href={wa(settings,'Olá! Gostaria de falar com a Bridges.')}>WhatsApp</a><a href={'mailto:'+settings.email}>{settings.email}</a><a href={settings.instagram} target="_blank" rel="noopener noreferrer" style={{display:'flex',alignItems:'center',gap:8}}><Icon name="instagram"/><span>Siga a Bridges no Instagram</span></a></div><div><strong>Bridges Alianças</strong>{Object.keys(settings.policies).filter(k=>settings.policies[k]).map(k=><React.Fragment key={k}>{link('/politicas/'+k,policyNames[k]??k)}</React.Fragment>)}{link('/admin','Acesso administrativo')}</div></div><FooterTrust checkout={boot.checkout&&!boot.demo}/><div className="wrap footer-credit"><span>Desenvolvido por <a href="https://www.pushr.com.br" target="_blank" rel="noopener noreferrer">PUSHR</a></span><a className="footer-credit-site" href="https://www.pushr.com.br" target="_blank" rel="noopener noreferrer">www.pushr.com.br</a></div></footer>
  <a className="whatsapp" href={wa(settings,'Olá! Gostaria de saber mais sobre as alianças da Bridges.')} aria-label="Falar com a Bridges no WhatsApp"><Icon name="chat"/></a></>
}
function Configure({product:p,initialColor,initialVariant,settings,link,go,add,canBuy}:{product:Product,initialColor:string|null,initialVariant:string|null,settings:Settings,link:Link,go:(s:string)=>void,add:(lines:CartLine[])=>void,canBuy:boolean}) {
  const [variant,setVariant]=useState(p.variants.find(v=>v.id===initialVariant)?.id??p.variants.find(v=>v.color===initialColor&&v.stock!==0)?.id??p.variants.find(v=>v.stock!==0)?.id??p.variants[0]?.id)
  const v=p.variants.find(v=>v.id===variant)
  useEffect(()=>{if(v)commerce('view_item',[item(p,v)])},[p.slug,variant])
  const quoteOnly=p.sale==='quote'||!canBuy
  const pack=p.sale==='pair'&&!quoteOnly?2:1
  const maxPieces=quoteOnly?10:Math.max(pack,Math.min(10*pack,(v?.stock??10)*pack))
  const initialCount=quoteOnly?Math.min(2,maxPieces):pack
  const [sizes,setSizes]=useState<number[]>(Array(initialCount).fill(0))
  const [texts,setTexts]=useState<string[]>(Array(initialCount).fill(''))
  const count=sizes.length
  function resize(next:number){if(next<pack||next>maxPieces||next%pack!==0)return;setSizes(prev=>Array.from({length:next},(_,i)=>prev[i]??0));setTexts(prev=>Array.from({length:next},(_,i)=>prev[i]??''))}
  const canEngrave=quoteOnly||v?.engraving!==undefined
  const [photo,setPhoto]=useState(v?.photo??0)
  const zoom=useRef<HTMLDialogElement>(null)
  const [contact,setContact]=useState('')
  useEffect(()=>{setContact(location.href.split('?')[0])},[p.slug])
  const [guide,setGuide]=useState(false)
  const [error,setError]=useState('')
  const total=(v?.price??0)*(count/pack)+texts.filter(x=>x.trim()).length*(v?.engraving??0)
  const quoteQuery=new URLSearchParams({modelo:p.name,...(v?{variante:v.sku,metal:v.metal,largura:v.width?String(v.width):'',acabamento:v.finish}:{})})
  quoteQuery.set('quantidade',String(count))
  sizes.forEach((size,i)=>{if(size)quoteQuery.set('aro'+(i+1),String(size))})
  texts.forEach((value,i)=>{if(value.trim())quoteQuery.set('gravacao'+(i+1),value)})
  const spec=v?[v.color??(v.metal==='A confirmar'?'':v.metal),v.width?v.width+' mm':'',v.finish,v.stones].filter(Boolean).join(' · '):''
  function selectVariant(next:Product['variants'][number]) {
    setVariant(next.id)
    const limit=quoteOnly?10:Math.max(pack,Math.min(10*pack,(next.stock??10)*pack))
    const n=Math.min(count,limit)
    setSizes(prev=>prev.slice(0,n).map(size=>next.aros.includes(size)?size:0))
    setTexts(prev=>!quoteOnly&&next.engraving===undefined?Array(n).fill(''):prev.slice(0,n))
    if(next.photo!==undefined)setPhoto(next.photo)
  }
  function buy(e:FormEvent) {
    e.preventDefault();setError('')
    if(!v) return
    if(count%pack!==0)return
    const lines=Array.from({length:count/pack},(_,i)=>({key:crypto.randomUUID(),slug:p.slug,variant:v.id,sizes:sizes.slice(i*pack,(i+1)*pack),inscriptions:texts.slice(i*pack,(i+1)*pack).map(s=>s.trim()),qty:1}))
    try {evaluate([p],lines);add(lines)} catch(err){setError((err as Error).message)}
  }
  return <section className="wrap section product-page"><p className="crumb">{link('/aliancas','Alianças')} <span>/</span> {p.name}</p><div className="product-layout">
    <div><button type="button" className="gallery-main" aria-label="Ampliar foto" disabled={!p.images[photo]} onClick={()=>zoom.current?.showModal()}><Pic src={p.images[photo]} alt={[p.name,v?.color,p.facts?.Largura].filter(Boolean).join(' · ')} priority width={1100}/></button><div className="thumbs">{p.images.map((src,i)=><button key={src} onClick={()=>setPhoto(i)} aria-pressed={photo===i} aria-label={'Ver foto '+(i+1)}><Pic src={src} alt="" width={180}/></button>)}</div></div>
    <div className="product-description"><p className="eyebrow">{p.facts?.Material??p.facts?.Perfil??p.collection}</p><h1>{p.name}</h1><p className="lead">{p.description}</p>{v&&<p className="muted">{availability(v,p)}{v.days>0&&p.sale!=='quote'?' · '+v.days+' dias úteis de produção':''}</p>}
    <div className="product-price">{p.sale==='quote'?'Indisponível':v?<InstallmentPrice cents={total} enabled={canBuy&&settings.installments10Confirmed===true}/>: 'Indisponível'}{p.sale!=='quote'&&<small>{'Total para '+count+' '+(count===1?'aliança':'alianças')}</small>}{v?.sku&&<small className="product-sku">Ref. {v.sku}</small>}</div>
    <form onSubmit={buy}>{p.variants.length>1&&(
      p.variants.every(option=>option.color)?<fieldset className="tone-picker"><legend>Cor do ouro</legend><div className="tone-options">{p.variants.map(option=><label key={option.id} className="tone-option"><input type="radio" name="gold-color" checked={variant===option.id} disabled={option.stock===0} onChange={()=>selectVariant(option)}/><span className={'tone-dot '+slugify(option.color??'')}/>{option.color}</label>)}</div></fieldset>:
      <label>Configuração<select value={variant} onChange={e=>{const next=p.variants.find(opt=>opt.id===e.target.value);if(next)selectVariant(next)}}>{p.variants.map(o=><option key={o.id} value={o.id} disabled={o.stock===0}>{[o.color??o.metal,o.width?o.width+' mm':'',o.finish,o.stones,o.stock===0?'Indisponível':''].filter(Boolean).join(' · ')}</option>)}</select></label>
    )}

    {v&&<div className="ring-configurator"><div className="ring-quantity"><div><strong>Quantidade de alianças</strong><small>{pack===2?'Vendidas em pares · '+count/2+' '+(count===2?'par':'pares'):'Escolha quantas peças deseja'}</small></div><div className="ring-stepper"><button type="button" aria-label="Diminuir quantidade" disabled={count<=pack} onClick={()=>resize(count-pack)}>−</button><output aria-live="polite">{count}</output><button type="button" aria-label="Aumentar quantidade" disabled={count>=maxPieces} onClick={()=>resize(count+pack)}>+</button></div></div>{pack===1&&maxPieces>=2&&<div className="ring-quick"><button type="button" aria-pressed={count===1} onClick={()=>resize(1)}>1 aliança</button><button type="button" aria-pressed={count===2} onClick={()=>resize(2)}>2 alianças (par)</button></div>}
      <div className="inline-label"><strong>Personalize cada aliança</strong><button type="button" className="text-link" onClick={()=>setGuide(!guide)} aria-expanded={guide}>Como descobrir meu aro?</button></div>{guide&&<AroGuide settings={settings}/>}
      <p className="ring-help">Escolha o tamanho e a gravação de cada peça separadamente.</p>
      {sizes.map((size,i)=><fieldset className="ring-piece" key={i}><legend>Aliança {String(i+1).padStart(2,'0')}</legend><label>Tamanho do aro<select required={!quoteOnly} value={size||''} onChange={e=>setSizes(prev=>prev.map((x,j)=>i===j?+e.target.value:x))}><option value="">{quoteOnly?'Selecionar aro (opcional)':'Selecionar aro'}</option>{v.aros.map(n=><option key={n} value={n}>{n}</option>)}</select></label>{canEngrave&&<label>Gravação personalizada <small>{quoteOnly?'Sob confirmação':v.engraving?money(v.engraving)+' por peça':'Incluída'}</small><input value={texts[i]??''} maxLength={24} placeholder={i%2===0?'Ex. Sempre juntos':'Ex. 18.10.2026'} onChange={e=>setTexts(prev=>prev.map((x,j)=>i===j?e.target.value:x))}/><small className="ring-char-count">{(texts[i]??'').length}/24 caracteres</small></label>}</fieldset>)}
      {canEngrave&&<p className="ring-help">Gravação opcional. Letras, números, espaços e sinais . , ' &amp; + / - {quoteOnly?'· Disponibilidade e valor sujeitos à confirmação.':''}</p>}{texts.some(t=>!engravingPattern.test(t))&&<p className="error">Use os caracteres aceitos na gravação.</p>}
    </div>}
    {p.facts&&Object.keys(p.facts).length>0?<dl className="product-spec">{Object.entries(p.facts).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>:spec&&<p className="spec">{spec}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    {p.sale==='quote'||!canBuy?<button type="button" className="btn full" disabled>Compra indisponível no momento</button>:<div className="buy-bar"><button className="btn full" disabled={!v||v.stock===0||texts.some(t=>!engravingPattern.test(t))}>Adicionar {count} {count===1?'aliança':'alianças'} à sacola</button></div>}</form>
    <div className="seo-product-help"><h2>Cuidados e informações de compra</h2><p>Evite impactos e produtos químicos agressivos. Confirme os aros e consulte as opções de entrega no checkout antes de pagar.</p>{link('/guia-de-aros','Como medir seu aro','text-link')}{settings.policies.garantia&&link('/politicas/garantia','Garantia','text-link')}{settings.policies.trocas&&link('/politicas/trocas','Trocas e devoluções','text-link')}</div><a className="text-link product-chat" href={wa(settings,['Olá! Gostaria de saber mais sobre '+p.name+'.',v?.sku?'Referência: '+v.sku:'',contact,spec,'Quantidade: '+count+' '+(count===1?'aliança':'alianças'),...sizes.map((size,i)=>'Aliança '+(i+1)+' · Aro: '+(size||'a definir')+(texts[i]?.trim()?' · Gravação: '+texts[i].trim():''))].filter(Boolean).join('\n'))}>Consultar pelo WhatsApp</a>
    </div></div><dialog ref={zoom} className="zoom" aria-label="Foto ampliada"><button className="btn" onClick={()=>zoom.current?.close()}>Fechar foto</button><Pic src={p.images[photo]} alt={p.name}/></dialog></section>
}
function AroGuide({settings,demo=false}:{settings:Settings,demo?:boolean}) {
  return <div className="aro-guide"><div className="ruler-diagram" aria-hidden="true"><span>diâmetro interno</span></div><ol><li>Escolha uma aliança que já sirva bem no dedo certo.</li><li>Com régua milimetrada, meça o espaço interno de uma borda à outra, passando pelo centro da peça.</li><li>{settings.aroGuide.length?'Compare o diâmetro com a tabela.':'Informe o diâmetro à Bridges para confirmar o tamanho.'}</li></ol><p>A medição em casa é uma estimativa. Largura e perfil da aliança podem influenciar o conforto.</p>{!!settings.aroGuide.length&&<table><caption>{demo?'Exemplo de tabela de aros':'Tabela de aros'}</caption><thead><tr><th>Aro</th><th>Diâmetro interno</th></tr></thead><tbody>{settings.aroGuide.map(x=><tr key={x.size}><td>{x.size}</td><td>{x.diameter.toLocaleString('pt-BR',{minimumFractionDigits:1})} mm</td></tr>)}</tbody></table>}<a href={wa(settings,'Olá! Gostaria de confirmar a medida do meu aro.')} className="text-link">Confirmar com uma consultora</a></div>
}
function QuoteForm({boot,settings,params}:{boot:Boot,settings:Settings,params:URLSearchParams}) {
  const [result,setResult]=useState('')
  const [error,setError]=useState('')
  const [waiting,setWaiting]=useState(false)
  const model=params.get('modelo')??''
  const [quantity,setQuantity]=useState(()=>Math.max(1,Math.min(10,Math.trunc(Number(params.get('quantidade'))||2))))
  const [quotePieces,setQuotePieces]=useState(()=>Array.from({length:10},(_,i)=>({aro:params.get('aro'+(i+1))??'',gravacao:params.get('gravacao'+(i+1))??''})))
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError('')
    if(quotePieces.slice(0,quantity).some(piece=>!engravingPattern.test(piece.gravacao))){setError('Confira os caracteres das gravações.');return}
    setWaiting(true)
    const details=Object.fromEntries(new FormData(e.currentTarget))
    try{const response=await call<{code:string}>(boot,'quote',{...details,modelo:model,variante:params.get('variante')??'',largura:params.get('largura')??'',acabamento:params.get('acabamento')??'',aro1:quotePieces[0]?.aro??'',aro2:quantity>1?quotePieces[1]?.aro??'':'',gravacao1:quotePieces[0]?.gravacao??'',gravacao2:quantity>1?quotePieces[1]?.gravacao??'':'',quantidade:String(quantity),personalizacoes:quotePieces.slice(0,quantity).map((piece,i)=>'Aliança '+(i+1)+' — Aro: '+(piece.aro||'a definir')+'; Gravação: '+(piece.gravacao.trim()||'sem gravação')).join('\n')});setResult(response.code)}
    catch(err){setError((err as Error).message)}finally{setWaiting(false)}
  }
  return <section className="wrap section narrow"><p className="eyebrow">Personalização</p><h1>Alianças sob medida</h1>{result?<div className="panel"><h2>Solicitação recebida</h2><p>Seu protocolo é <strong>{result}</strong>.</p><a className="btn" href={wa(settings,'Olá! Gostaria de continuar o atendimento do orçamento '+result+'.')}>Continuar no WhatsApp</a></div>:<><p>{model?'Modelo de referência: '+model+'.':'Conte como vocês imaginam as alianças. A equipe entra em contato para confirmar os detalhes.'}</p><form className="panel form-grid" onSubmit={submit}>
    <label>Nome<input name="nome" maxLength={100} required autoComplete="name"/></label><label>WhatsApp<input name="whatsapp" required inputMode="tel" minLength={10} maxLength={22} autoComplete="tel"/></label><label>Cidade/UF<input name="cidade" required maxLength={100}/></label><label>Metal de interesse<select name="metal" defaultValue={params.get('metal')??''}><option value="">A definir</option>{metals.map(m=><option key={m}>{m}</option>)}</select></label><div className="span-all ring-configurator"><div className="ring-quantity"><div><strong>Quantidade de alianças</strong><small>Personalize cada peça do orçamento</small></div><div className="ring-stepper"><button type="button" aria-label="Diminuir quantidade" disabled={quantity<=1} onClick={()=>setQuantity(q=>q-1)}>−</button><output>{quantity}</output><button type="button" aria-label="Aumentar quantidade" disabled={quantity>=10} onClick={()=>setQuantity(q=>q+1)}>+</button></div></div>{quotePieces.slice(0,quantity).map((piece,i)=><fieldset className="ring-piece" key={i}><legend>Aliança {i+1}</legend><label>Aro<input type="number" min="1" max="80" value={piece.aro} onChange={e=>setQuotePieces(prev=>prev.map((x,j)=>i===j?{...x,aro:e.target.value}:x))}/></label><label>Gravação opcional<input maxLength={24} value={piece.gravacao} onChange={e=>setQuotePieces(prev=>prev.map((x,j)=>i===j?{...x,gravacao:e.target.value}:x))}/></label></fieldset>)}</div><label>Data desejada<input type="date" name="data"/><small>A equipe confirma a disponibilidade.</small></label><label className="span-all">Preferências<textarea name="preferencias" rows={3} maxLength={800}/></label>{boot.demo&&<p className="span-all muted">Use dados fictícios nesta prévia.</p>}{error&&<p className="error span-all" role="alert">{error}</p>}<button className="btn span-all" disabled={waiting}>{waiting?'Enviando…':'Enviar pedido de orçamento'}</button>
    </form></>}</section>
}
function Bag({products,cart,setCart,link,canBuy,installments}:{products:Product[],cart:CartLine[],setCart:(cart:CartLine[])=>void,link:Link,canBuy:boolean,installments:boolean}) {
  const [edit,setEdit]=useState('')
  let total=0,valid=true
  useEffect(()=>{commerce('view_cart',cartItems(products,cart))},[])
  if(cart.length){try {total=evaluate(products,cart).reduce((sum,line)=>sum+line.subtotal,0)} catch {valid=false}}
  return <section className="wrap section"><div className="page-heading"><h1>Sua sacola</h1></div>{!cart.length?<div className="panel"><p>Sua sacola está vazia.</p>{link('/aliancas','Explorar alianças','btn')}</div>:<div className="checkout-layout"><div>{cart.map(line=>{
    const p=products.find(p=>p.slug===line.slug), v=p?.variants.find(v=>v.id===line.variant)
    return <article className="panel bag-item" key={line.key}><Pic src={p?.images[v?.photo??0]??p?.images[0]} alt={p?.name??''} width={180}/><div><h3>{p?link('/produto/'+p.slug,p.name):'Modelo indisponível'}</h3>{v&&<p className="muted">{[v.color??v.metal,v.width?v.width+' mm':'',v.finish].filter(Boolean).join(' · ')}</p>}{line.sizes.map((size,i)=><p key={i}>Peça {i+1} · Aro {size}{line.inscriptions[i]?' · Gravação: '+line.inscriptions[i]:''}</p>)}<p>{line.qty*line.sizes.length} {line.qty*line.sizes.length===1?'aliança':'alianças'}{v?' · '+money((v.price+(v.engraving??0)*line.inscriptions.filter(s=>s.trim()).length)*line.qty):''}</p><div className="actions">{v&&<button className="text-link" onClick={()=>setEdit(edit===line.key?'':line.key)}>{edit===line.key?'Fechar edição':'Editar seleção'}</button>}<button className="text-link" onClick={()=>{commerce('remove_from_cart',cartItems(products,[line]));setCart(cart.filter(x=>x.key!==line.key))}}>Remover</button></div>
    {edit===line.key&&v&&<form className="form-grid edit-bag" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setCart(cart.map(l=>l.key===line.key?{...l,sizes:l.sizes.map((_,i)=>Number(f.get('aro'+i))),inscriptions:l.inscriptions.map((_,i)=>String(f.get('text'+i)??'').trim()),qty:l.qty}:l));setEdit('')}}>
      {line.sizes.map((size,i)=><label key={i}>Aro {i+1}<select name={'aro'+i} defaultValue={size}>{v.aros.map(x=><option key={x}>{x}</option>)}</select></label>)}{v.engraving!==undefined&&line.inscriptions.map((s,i)=><label key={i}>Gravação {i+1}<input name={'text'+i} defaultValue={s} maxLength={24}/></label>)}<p className="span-all ring-help">Para acrescentar outras alianças com tamanhos ou gravações diferentes, volte à página do produto e faça uma nova seleção.</p><button className="btn">Salvar</button></form>}</div></article>
  })}</div><aside className="panel summary"><h3>Resumo da sacola</h3>{valid?<div className="summary-installment"><span>Subtotal</span><InstallmentPrice cents={total} enabled={installments}/></div>:<p className="error">Revise os aros, as gravações e a disponibilidade da sacola.</p>}<p>Entrega calculada no checkout.</p>{valid&&canBuy&&link('/checkout','Ir para o checkout','btn full')}{!canBuy&&<p>O checkout está indisponível no momento.</p>}</aside></div>}</section>
}
function Checkout({boot,settings,products,cart,done}:{boot:Boot,settings:Settings,products:Product[],cart:CartLine[],done:(token:string,paymentUrl?:string)=>void}) {
  const [step,setStep]=useState(1)
  useEffect(()=>{if(boot.checkout&&!boot.demo&&!boot.local)commerce('begin_checkout',cartItems(products,cart))},[])
  const [customer,setCustomer]=useState({name:'',email:'',cpf:'',phone:''})
  const [address,setAddress]=useState({method:'entrega',cep:'',street:'',number:'',district:'',city:'',state:'',complement:''})
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [request,setRequest]=useState('')
  const [cepError,setCepError]=useState('')
  const [freight,setFreight]=useState<{quote_id:string,expires_at:string,rates:ShippingRate[]}>()
  const [service,setService]=useState(0)
  const [freightError,setFreightError]=useState('')
  const [quoting,setQuoting]=useState(false)
  const [recalculate,setRecalculate]=useState(0)
  const live=!boot.demo&&!boot.local
  const cep=digits(address.cep)
  const cartKey=JSON.stringify(cart)
  useEffect(()=>{
    setFreight(undefined);setService(0);setFreightError('');setQuoting(false)
    if(!live||address.method!=='entrega'||cep.length!==8||step!==2)return
    let active=true
    setQuoting(true)
    const timer=window.setTimeout(()=>{
      call<{quote_id:string,expires_at:string,rates:ShippingRate[]}>(boot,'shipping/quote',{cep,items:cart}).then(q=>{if(!active)return;setFreight(q);if(q.rates.length===1)setService(q.rates[0].id);if(!q.rates.length)setFreightError('Não há serviço com seguro integral disponível para este CEP.')}).catch(e=>{if(active)setFreightError(e.message)}).finally(()=>{if(active)setQuoting(false)})
    },500)
    return ()=>{active=false;window.clearTimeout(timer)}
  },[live,address.method,cep,cartKey,recalculate,step===1])
  const zone=live&&address.method==='entrega'?freight?.rates.find(r=>r.id===service):delivery(settings,address.cep,address.method==='retirada')
  const production=Math.max(0,...cart.map(line=>products.find(p=>p.slug===line.slug)?.variants.find(v=>v.id===line.variant)?.days??0))
  let total=0, valid=true
  try {total=evaluate(products,cart).reduce((sum,x)=>sum+x.subtotal,0)}catch{valid=false}
  const setField=(name:keyof typeof address,value:string)=>setAddress(a=>({...a,[name]:value}))
  async function lookup(cep:string) {
    setCepError('')
    if(digits(cep).length!==8)return
    try {
      const r=await fetch('https://viacep.com.br/ws/'+digits(cep)+'/json/')
      const data=await r.json()
      if(!r.ok || data.erro) throw new Error()
      setAddress(a=>digits(a.cep)===digits(cep)?{...a,street:data.logradouro||a.street,district:data.bairro||a.district,city:data.localidade||a.city,state:data.uf||a.state}:a)
    } catch{setCepError('Não foi possível sugerir o endereço. Preencha os campos manualmente.')}
  }
  async function submit(e:FormEvent){
    e.preventDefault();setError('')
    if(step<3){if(step===2&&zone)commerce('add_shipping_info',cartItems(products,cart),{shipping_tier:address.method==='retirada'?'retirada':'entrega'});setStep(step+1);setRequest('');return}
    if(busy||!zone||!valid||!boot.checkout)return
    setBusy(true)
    const id=request||crypto.randomUUID();setRequest(id)
    try {commerce('add_payment_info',cartItems(products,cart),{payment_type:'InfinitePay'});const order=await call<Order>(boot,'checkout',{request:id,customer,address,items:cart,...(live&&address.method==='entrega'?{shippingQuote:freight?.quote_id,shippingService:service}:{})});if(!order.token) throw new Error('Não foi possível gerar o link do pedido.');done(order.token,order.payment_url)}
    catch(err){setError((err as Error).message)}finally{setBusy(false)}
  }
  return <section className="wrap section"><h1>Checkout</h1>{!valid||!boot.checkout?<p>Retorne à sacola para revisar os itens e a disponibilidade.</p>:<><div className="checkout-layout"><form className="panel form-grid" onSubmit={submit}><p className="eyebrow span-all">Etapa {step} de 3</p><h2 className="span-all">{['Identificação','Entrega','Pagamento'][step-1]}</h2>
    {step===1&&<><label className="span-all">Nome completo<input required value={customer.name} maxLength={120} autoComplete="name" onChange={e=>setCustomer({...customer,name:e.target.value})}/></label><label className="span-all">E-mail<input required type="email" value={customer.email} maxLength={160} autoComplete="email" onChange={e=>setCustomer({...customer,email:e.target.value})}/></label>{live&&<><label>CPF<input required value={customer.cpf} maxLength={14} pattern="[0-9.\\-]{11,14}" inputMode="numeric" onChange={e=>setCustomer({...customer,cpf:e.target.value})}/></label><label>Telefone com DDD<input required value={customer.phone} maxLength={18} inputMode="tel" autoComplete="tel-national" onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label></>}{boot.demo&&<p className="span-all muted">Use dados fictícios. A compra é simulada.</p>}</>}
    {step===2&&<>{settings.pickup&&<label className="span-all">Recebimento<select value={address.method} onChange={e=>setField('method',e.target.value)}><option value="entrega">Entrega</option><option value="retirada">Retirada</option></select></label>}{address.method==='retirada'?<p className="span-all">{settings.pickupInfo}</p>:<><label>CEP<input required value={address.cep} pattern="[0-9]{5}-?[0-9]{3}" placeholder={boot.demo?'80000-000':'00000-000'} maxLength={9} inputMode="numeric" autoComplete="postal-code" onBlur={()=>lookup(address.cep)} onChange={e=>setField('cep',e.target.value)}/></label>{boot.demo&&<button type="button" className="text-link" onClick={()=>setAddress({method:'entrega',cep:'80000-000',street:'Rua de Demonstração',number:'10',district:'Centro',city:'Curitiba',state:'PR',complement:''})}>Usar endereço de teste</button>}{cepError&&<p className="span-all muted">{cepError}</p>}
    {([['street','Rua',120],['number','Número',20],['district','Bairro',80],['city','Cidade',80],['state','UF',2],['complement','Complemento',100]] as [keyof typeof address,string,number][]).map(([name,label,max])=><label key={name}>{label}<input value={address[name]} maxLength={max} required={name!=='complement'} onChange={e=>setField(name,e.target.value)}/></label>)}
    {live&&cep.length===8&&<div className="span-all"><h3>Frete e entrega</h3>{quoting&&<p role="status">Consultando frete com seguro…</p>}{freightError&&<p role="alert" className="error">{freightError}</p>}{freight?.rates.map(r=><label className="check" key={r.id}><input type="radio" name="shipping" checked={service===r.id} onChange={()=>{setService(r.id);setRequest('')}}/>{r.company} · {r.name} · {money(r.price)} · {r.days} dias úteis de transporte</label>)}<button type="button" className="text-link" disabled={quoting} onClick={()=>{setRequest('');setRecalculate(n=>n+1)}}>Recalcular frete</button></div>}
    {digits(address.cep).length===8&&!zone&&!quoting&&<p className="span-all">Consulte a disponibilidade para este CEP pelo <a className="text-link" href={wa(settings,'Olá! Gostaria de consultar a disponibilidade de entrega para minha região.')}>WhatsApp</a>. Sua sacola ficará salva.</p>}</>}</>}
    {step===3&&<><p className="span-all">{boot.demo?'Na próxima tela você poderá simular aprovação, recusa ou expiração.':'Você será direcionado ao ambiente seguro da InfinitePay para pagar por cartão ou Pix, conforme as opções da loja.'}</p><p className="span-all">{address.method==='retirada'?'Retirada na loja':address.street+', '+address.number+' · '+address.city+' / '+address.state}</p>{settings.policies.compra&&<label className="check span-all"><input type="checkbox" required/>Li as condições de compra. <a target="_blank" rel="noreferrer" href="/politicas/compra">Ver condições</a></label>}</>}
    {error&&<p className="error span-all" role="alert">{error}</p>}<div className="span-all actions">{step>1&&<button type="button" className="btn light" disabled={busy} onClick={()=>{setStep(step-1);setRequest('');if(step===3)setRecalculate(n=>n+1)}}>Voltar</button>}<button className="btn" disabled={busy||(step>1&&!zone)}>{busy?'Processando…':step===3?(boot.demo?'Criar pedido':'Ir para pagamento'):'Continuar'}</button></div></form>
    <aside className="panel summary"><h3>Seu pedido</h3>{cart.map(l=><p key={l.key}>{l.qty} × {products.find(p=>p.slug===l.slug)?.name}<br/><small>{l.sizes.map((size,i)=>'Aro '+size+(l.inscriptions[i]?' · '+l.inscriptions[i]:'')).join(' / ')}</small></p>)}<p className="total">Subtotal <strong>{money(total)}</strong></p>{zone&&<><p>Entrega {money(zone.price)}</p><p>Produção {production} dia(s) útil(eis)<br/>Transporte {zone.days} dia(s) útil(eis)<br/><strong>Estimativa total {production+zone.days} dia(s) útil(eis)</strong></p><div className="summary-installment"><span>Total do pedido (com frete)</span><InstallmentPrice cents={total+zone.price} enabled={boot.checkout&&!boot.demo&&settings.installments10Confirmed===true}/></div></>}</aside>
    </div></>}</section>
}
function Track({boot,token,go,refresh,retry}:{boot:Boot,token:string,go:(path:string)=>void,refresh:()=>void,retry:(items:CartLine[])=>void}) {
  const [code,setCode]=useState('')
  const [order,setOrder]=useState<Order>()
  const [error,setError]=useState('')
  const [note,setNote]=useState('')
  useEffect(()=>{if(order&&!boot.demo&&!boot.local)purchase(order)},[order?.id,order?.payment,order?.payment_review])
  useEffect(()=>{
    if(!token)return
    let active=true, running=false
    const params=new URLSearchParams(window.location.search)
    const fields={token,order_nsu:params.get('order_nsu'),transaction_nsu:params.get('transaction_nsu'),slug:params.get('slug')}
    async function update(){
      if(running||!active)return
      running=true
      try{
        const current=await call<Order>(boot,'order?token='+encodeURIComponent(token))
        if(active){setOrder(current);setError('')}
        if(!boot.demo&&!boot.local&&fields.order_nsu&&fields.transaction_nsu&&fields.slug&&current.payment!=='approved'&&!current.payment_review){
          const checked=await call<Order>(boot,'payment/verify',fields)
          if(active)setOrder(checked)
        }
      }catch(e){if(active)setError((e as Error).message)}finally{running=false}
    }
    void update()
    const timer=window.setInterval(()=>{void update()},15000)
    return ()=>{active=false;window.clearInterval(timer)}
  },[token,boot])
  async function simulate(status:string) {
    setError('')
    try {setOrder(await call<Order>(boot,'simulate',{token,status}));refresh()}catch(e){setError((e as Error).message)}
  }
  return <section className="wrap section narrow"><h1>Acompanhar pedido</h1>{error&&<p className="error" role="alert">{error}</p>}
  {!token&&<form className="panel form-grid" onSubmit={e=>{e.preventDefault();go('/acompanhar?token='+encodeURIComponent(code.trim()))}}><label className="span-all">Código de acesso<input required value={code} onChange={e=>setCode(e.target.value)}/></label><button className="btn">Consultar</button></form>}
  {token&&!order&&!error&&<p role="status">Consultando pedido…</p>}
  {order&&<div className="panel"><p className="eyebrow">Pedido {order.code}</p><h2>{order.status}</h2><p>Pagamento <strong>{paymentLabels[order.payment]??order.payment}</strong></p>{order.tracking&&<p>Rastreamento: <strong>{order.tracking}</strong></p>}{order.provider_status&&<p>Status do transporte: {order.provider_status}</p>}{order.payment_review&&<p className="error" role="status">Pagamento recebido para conferência. Aguarde contato da loja antes de realizar outro pagamento.</p>}{!order.payment_review&&order.payment==='pending'&&<p>{boot.demo?'Pagamento demonstrativo aguardando a simulação.':'Se você pagou por Pix, aguarde a confirmação do provedor.'}</p>}{order.payment==='rejected'&&<p>O pagamento foi recusado. {order.payment_url?'Use o link para tentar novamente.':'Você pode reabrir os itens na sacola.'}</p>}{order.payment==='expired'&&<p>O pagamento expirou. Você pode reabrir os itens na sacola.</p>}
  <div>{order.items.map(item=><div className="order-line" key={item.key}><strong>{item.qty} × {item.name}</strong>{item.sizes.map((s,i)=><p key={i}>Peça {i+1} · Aro {s}{item.inscriptions[i]?' · '+item.inscriptions[i]:''}</p>)}</div>)}</div><p className="total">Total <strong>{money(order.total)}</strong></p>
  {boot.checkout&&!order.payment_review&&['rejected','expired'].includes(order.payment)&&<button className="btn light" onClick={()=>retry(order.items)}>Reabrir itens na sacola</button>}
  {!order.payment_review&&order.payment_url&&['pending','rejected'].includes(order.payment)&&<a className="btn" href={order.payment_url}>Abrir pagamento</a>}
  {boot.demo&&order.payment==='pending'&&<div className="actions">{[['approved','Simular aprovação'],['rejected','Simular recusa'],['expired','Simular expiração']].map(([s,label])=><button className="btn light" key={s} onClick={()=>simulate(s)}>{label}</button>)}</div>}
  <p>Guarde o link de acesso para consultar o pedido depois.</p><button className="text-link" onClick={async()=>{try{await navigator.clipboard.writeText(location.href);setNote('Link copiado.')}catch{setNote('Copie o endereço desta página.')}}}>Copiar link de acompanhamento</button><p role="status">{note}</p></div>}</section>
}
