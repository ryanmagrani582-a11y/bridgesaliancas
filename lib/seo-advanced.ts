import type {Product,Variant} from './shop'
import {norm} from './shop'
import {siteBase,concise} from './seo-content'
export type SeoCategory={path:string,title:string,description:string,body:string,faq:[string,string][],keyword:string,color?:string,match:(p:Product)=>boolean}
const material=(p:Product)=>norm(p.facts?.Material??'')
const profile=(p:Product)=>norm(p.facts?.Perfil??'')
const gold=(p:Product)=>/ouro.*18/.test(material(p))
const ring=(p:Product)=>norm(p.name).includes('alianca')
const colorMatch=(v:Variant,c:string)=>norm(v.color??'')===norm(c)
export const categories:SeoCategory[]=[
 {path:'/aliancas-de-ouro-18k',title:'Alianças de ouro 18k',keyword:'alianças de ouro 18k',description:'Compare modelos de alianças em ouro 18k, pesos aproximados, larguras e valores da Bridges.',body:'O ouro 18k contém 75% de ouro em massa. Compare o perfil, a largura e o peso aproximado na ficha de cada aliança; a cor e o acabamento também influenciam a aparência.',faq:[['O que significa ouro 18k?','Significa uma liga com 75% de ouro em massa.'],['O preço é por unidade ou par?','A página de cada modelo informa a unidade de venda e permite conferir a quantidade selecionada.']],match:p=>gold(p)&&ring(p)},
 ...[['branco','Ouro branco','O tom claro do ouro branco combina com diferentes acabamentos. Confira o material e a fotografia da variação escolhida.'],['amarelo','Ouro amarelo','O ouro amarelo preserva a tonalidade tradicional do metal. Compare perfis, largura e peso antes de escolher.'],['rose','Ouro rosé','A tonalidade rosada resulta da composição da liga. Confira a aparência da variação e o acabamento na ficha do modelo.']].map(([slug,c,body])=>({path:'/aliancas-de-ouro-'+slug,title:'Alianças de '+c.toLowerCase(),keyword:'alianças de '+c.toLowerCase(),description:'Explore modelos de alianças na cor '+c.toLowerCase()+', compare preços e escolha os aros.',body,color:c,faq:[['Posso escolher o aro de cada peça?','Sim. Confira os tamanhos disponíveis no configurador do modelo.']] as [string,string][],match:(p:Product)=>ring(p)&&p.variants.some(v=>colorMatch(v,c)&&v.stock!==0)})),
 {path:'/aliancas-com-brilhantes',title:'Alianças com brilhantes',keyword:'alianças com brilhantes',description:'Conheça modelos cuja ficha técnica identifica brilhantes. Compare o desenho, as características e o valor de cada peça.',body:'A presença de brilhantes modifica o desenho da joia. Confira as especificações de pedras de cada modelo; quantidade, lapidação e demais características não devem ser presumidas.',faq:[['Como conferir as pedras de um modelo?','Consulte a ficha de especificações e confirme detalhes adicionais com a Bridges.']],match:p=>ring(p)&&norm(p.facts?.Pedras??'').includes('brilhante')},
 {path:'/aliancas-retas',title:'Alianças retas',keyword:'alianças retas',description:'Explore alianças de perfil reto, com diferentes larguras e detalhes de acabamento.',body:'O perfil reto oferece uma aparência de linhas definidas. Compare a largura e a parte interna da peça, pois o conforto depende também do aro e do formato.',faq:[['O perfil reto é igual ao côncavo?','Não. São geometrias distintas; compare as fotografias e a ficha técnica.']],match:p=>ring(p)&&profile(p).includes('reto')},
 {path:'/aliancas-concavas',title:'Alianças côncavas',keyword:'alianças côncavas',description:'Conheça alianças de perfil côncavo e compare as opções de largura, cor e peso.',body:'O perfil côncavo se distingue pelo desenho curvado. Observe as imagens de detalhe para comparar o formato da superfície e a aparência no conjunto.',faq:[['Como escolher a largura?','Compare as medidas dos modelos e confirme o conforto do aro com a equipe.']],match:p=>ring(p)&&profile(p).includes('concavo')},
 {path:'/aliancas-personalizadas',title:'Alianças personalizadas',keyword:'alianças personalizadas',description:'Escolha modelo, cor, quantidade e aros das alianças disponíveis para personalização na Bridges.',body:'Personalize sua seleção diretamente na página do produto. Os recursos de cada modelo podem variar: gravação e outras alterações dependem das opções efetivamente disponíveis.',faq:[['Posso escolher aros diferentes para duas peças?','Sim. Configure individualmente as peças e confira o total antes de adicionar à sacola.']],match:p=>ring(p)&&p.variants.some(v=>v.aros.length>0&&v.stock!==0)}
]
export const categoryFor=(path:string)=>categories.find(c=>c.path===path)
export const categoryProducts=(c:SeoCategory,products:Product[])=>products.filter(p=>p.published&&p.sale!=='quote'&&c.match(p)&&p.variants.some(v=>v.price>0&&v.stock!==0))
export const activeCategories=(products:Product[])=>categories.filter(c=>categoryProducts(c,products).length>0)
export const productTitle=(p:Product)=>{const ref=p.facts?.['Referência']?.trim();return concise(p.name+(ref&&!norm(p.name).includes(norm(ref))?' '+ref:''),68)}
export const productDescription=(p:Product)=>concise([p.name,p.facts?.Material,p.facts?.Largura,p.facts?.Peso,p.facts?.Pedras,p.facts?.['Referência']?'Ref. '+p.facts['Referência']:'',p.sale==='pair'?'Venda por par.':'Venda por unidade.','Confira preço e aros.'].filter(Boolean).join(' · '),158)
export type Article={slug:string,title:string,description:string,body:string,cover:string,author:string,category:string,published:boolean,publishedAt?:string,updatedAt?:string,related:string[]}
export type SeoOverride={path:string,title:string,description:string,keyword:string,image:string,index:boolean}
export type GeoObservation={question:string,platform:string,model:string,observedAt:string,presence:'sim'|'não'|'incerto',competitors:string,citedUrl:string,evidence:string,notes:string}
export type AuditResult={checkedAt:string,checks:{name:string,ok:boolean,detail:string}[]}
export type SeoDocument={kind:'article'|'override'|'geo'|'audit',id:string,data:Article|SeoOverride|GeoObservation|AuditResult,created_at:string,updated_at:string}
export const publicArticle=(a:Article)=>a.published&&!!a.publishedAt&&Date.parse(a.publishedAt)<=Date.now()
export const articlePath=(a:Article)=>'/blog/'+a.slug
export const defaultCover='/img/campanha/joia-compromisso.webp'
export const localTitle='Joalheria em Curitiba: atendimento Bridges Alianças'
export const localDescription='Conheça o endereço oficial da Bridges Alianças no Centro de Curitiba, canais de atendimento e catálogo de alianças em ouro 18k.'
export const sourceUrls={searchConsole:'https://search.google.com/search-console',merchant:'https://merchants.google.com/',analytics:'https://analytics.google.com/',bing:'https://www.bing.com/webmasters/',performance:'https://pagespeed.web.dev/',schema:'https://validator.schema.org/',rich:'https://search.google.com/test/rich-results'}
export function buildCatalogAudit(products:Product[]):AuditResult{
 const published=products.filter(p=>p.published), names=new Map<string,number>(), descriptions=new Map<string,number>()
 for(const p of published){const t=norm(productTitle(p)),d=norm(productDescription(p));names.set(t,(names.get(t)??0)+1);descriptions.set(d,(descriptions.get(d)??0)+1)}
 const missing=published.filter(p=>!p.description.trim()||!p.images.length||!p.variants.length).length
 const price=published.filter(p=>p.sale!=='quote'&&!p.variants.some(v=>v.price>0)).length
 const duplicate=[...names.values()].filter(n=>n>1).length,desc=[...descriptions.values()].filter(n=>n>1).length
 return {checkedAt:new Date().toISOString(),checks:[{name:'Produtos publicados',ok:published.length>0,detail:String(published.length)},{name:'Dados essenciais',ok:missing===0,detail:missing+' produtos incompletos'},{name:'Preço cadastrado',ok:price===0,detail:price+' produtos sem preço válido'},{name:'Títulos SEO duplicados',ok:duplicate===0,detail:duplicate+' grupos'},{name:'Descrições SEO duplicadas',ok:desc===0,detail:desc+' grupos'},{name:'Categorias com catálogo',ok:activeCategories(products).length>0,detail:String(activeCategories(products).length)}]}
}
