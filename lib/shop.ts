export const metals = ['Ouro','Prata','Metais Combinados'] as const
export const stages = ['Recebido','Em produção','Pronto','Enviado','Disponível para retirada','Entregue','Cancelado']
export const quoteStages = ['Novo','Em atendimento','Proposta enviada','Convertido','Encerrado']
export const paymentLabels: Record<string,string> = {pending:'Pendente',approved:'Aprovado',rejected:'Recusado',expired:'Expirado',refunded:'Estornado'}
export type PricingRule = {gram_price:number,stone_markup:number,updated_at?:string}
export const defaultPricing:PricingRule={gram_price:98000,stone_markup:15}
export type Variant = {id:string, sku:string, metal:string, width:number, finish:string, color?:string, photo?:number, stones?:string, pricingHasStone?:boolean, price:number, engraving?:number, aros:number[], days:number, stock:number|null}
export type Package = {weight:number,height:number,width:number,length:number}
export type ShippingRate = {id:number,name:string,company:string,price:number,days:number,insurance:number}
export type Product = {slug:string, name:string, collection:string, description:string, images:string[], sale:'pair'|'unit'|'quote', featured:boolean, published:boolean, variants:Variant[], styles?:string[], official?:boolean, sourceUrl?:string, facts?:Record<string,string>,shippingPackage?:Package,pricingWeightGrams?:number}
export type Zone = {name:string,from:string,to:string,price:number,days:number}
export type Settings = {zones:Zone[],pickup:boolean, pickupInfo?:string, whatsapp:string,email:string,instagram:string,hero:string,heroTitle:string, heroMobile?:string, policies:Record<string,string>,faq:[string,string][], aroGuide:{size:number,diameter:number}[], business:string,hours:string,shippingAuthorization?:string,shippingDefaultPackage?:Package,installments10Confirmed?:boolean}
export type CartLine = {key:string, slug:string, variant:string, sizes:number[], inscriptions:string[], qty:number}
export type Snapshot = CartLine & {name:string, sku:string, metal:string, width:number, finish:string, stones?:string, unit:number, subtotal:number, days:number, image:string}
export type Order = {id:string, code:string, token?:string, created_at:string, items:Snapshot[], payment:string, status:string, total:number, shipping:number, production:number, transit:number, customer?:{name:string,email:string,cpf?:string,phone?:string}, address?:Record<string,string>, payment_url?:string,payment_review?:string,infinitepay_transaction?:string,shipping_details?:ShippingRate&{package:Package,authorization:string,quote_id:string},tracking?:string,provider_status?:string}
export type Quote = {id:string, code:string, created_at:string, status:string, details:Record<string,string>}

export const hasPricingStone=(p:Product,v:Variant)=>v.pricingHasStone??!['','sem pedra','sem pedras','nenhuma','não','nao','0'].includes((v.stones?.trim()||p.facts?.Pedras||'').trim().toLowerCase())
export const calculatedPrice=(p:Product,v:Variant,rule:PricingRule)=>p.pricingWeightGrams?Math.round(p.pricingWeightGrams*rule.gram_price*(hasPricingStone(p,v)?1+rule.stone_markup/100:1)):v.price
export const hasEstimate=(p:Product)=>!!p.pricingWeightGrams&&p.variants.some(v=>v.price>0&&v.stock!==0)
export const money = (cents:number) => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents / 100)
export const norm = (s:string) => s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim()
export const slugify = (s:string) => norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
export const digits = (s:string) => s.replace(/\D/g,'')
export const engravingPattern = /^[\p{L}\p{N} .,'&+/-]{0,24}$/u
export const sizes = Array.from({length:26},(_,i)=>i+10)
export const wa = (settings:Settings, message:string) => 'https://wa.me/'+digits(settings.whatsapp)+'?text='+encodeURIComponent(message)
export const availability = (v:Variant, p:Product) => p.sale==='quote'?'Sob consulta':v.stock===null?'Sob encomenda':v.stock>0?'Pronta entrega':'Indisponível'
export const bestPrice = (p:Product) => Math.min(...p.variants.filter(v=>v.stock!==0).map(v=>v.price))
export const delivery = (settings:Settings, cep:string, pickup:boolean) => {
  if(pickup) return settings.pickup ? {name:'Retirada',price:0,days:0} : undefined
  const code=digits(cep)
  return code.length===8 ? settings.zones.find(z=>code>=z.from && code<=z.to) : undefined
}
export function evaluate(products:Product[], cart:CartLine[]) {
  if (!cart.length || cart.length>20) throw new Error('Revise os itens da sacola.')
  const quantities=new Map<string,number>()
  return cart.map(line=>{
    const p=products.find(item=>item.slug===line.slug && item.published)
    const v=p?.variants.find(item=>item.id===line.variant)
    if (!p || !v || p.sale==='quote') throw new Error('Uma seleção deixou de estar disponível.')
    const count=p.sale==='pair'?2:1
    if(line.sizes.length!==count || line.sizes.some(size=>!v.aros.includes(size))) throw new Error('Confira os aros selecionados.')
    if(line.inscriptions.length!==count || line.inscriptions.some(s=>!engravingPattern.test(s) || (s.trim() && v.engraving===undefined))) throw new Error('Confira as gravações.')
    const stockKey=p.slug+'::'+v.id
    const requested=(quantities.get(stockKey)??0)+line.qty
    quantities.set(stockKey,requested)
    if (!Number.isInteger(line.qty) || line.qty<1 || line.qty>10 || (v.stock!==null && requested>v.stock)) throw new Error('Quantidade indisponível para '+p.name+'.')
    const unit=v.price+line.inscriptions.filter(s=>s.trim()).length*(v.engraving??0)
    return {...line,name:p.name,sku:v.sku,metal:v.color??v.metal,width:v.width,finish:v.finish,stones:v.stones,unit,subtotal:unit*line.qty,days:v.days,image:p.images[v.photo??0]??p.images[0]??''}
  })
}
export const defaultSettings:Settings = {
  zones:[], pickup:false, whatsapp:'5541999318311',email:'bridgesaliancas@outlook.com',instagram:'https://www.instagram.com/bridgesaliancas/',
  hero:'',heroTitle:'Duas alianças. Uma história só de vocês.',policies:{},aroGuide:[],business:'Curitiba e região metropolitana', hours:'',
  faq:[
    ['Posso personalizar minha aliança?','Sim. A Bridges desenvolve peças sob medida. Converse com a equipe sobre modelo, tamanho, acabamento e gravação.'],
    ['Quais metais a Bridges trabalha?','A Bridges trabalha com ouro, prata e peças que combinam os dois metais.'],
    ['Como funciona a garantia vitalícia?','A garantia cobre defeitos de fabricação. Polimento, solda e ajustes são serviços de manutenção. Consulte a Bridges sobre as condições.'],
    ['Quais são os meios de pagamento?','Consulte os meios disponíveis no checkout ou fale com a equipe pelo WhatsApp.'],
    ['Vocês atendem fora de Curitiba?','O atendimento é voltado para Curitiba e região metropolitana. Para outras localidades, consulte a disponibilidade pelo WhatsApp.'],
  ],
}
export const demoSettings:Settings = {...defaultSettings, hero:'/img/hero.webp',heroMobile:'/img/hero-mobile.webp',zones:[{name:'Curitiba — simulação',from:'80000000',to:'82999999',price:2500,days:2},{name:'Região metropolitana — simulação',from:'83000000',to:'83999999',price:3900,days:4}],aroGuide:[{size:14,diameter:17.2},{size:16,diameter:17.8},{size:18,diameter:18.5},{size:20,diameter:19.1},{size:22,diameter:19.7}]}
const base = (id:string, metal:string, width:number, price:number, days:number, stock:number|null, finish='Polido'): Variant => ({
  id,sku:'BR-'+id.toUpperCase(),metal,width,finish,price,days,stock,aros:sizes,engraving:3500
})
export const demoProducts:Product[] = [
  {slug:'elo-classico',name:'Elo Clássico',collection:'Ouro',description:'Forma arredondada e brilho suave em um par de linhas clássicas. Escolha os aros e grave algo que só faça sentido para vocês.',images:['/img/ouro.webp','/img/ouro-detalhe.webp'],sale:'pair',featured:true,published:true,variants:[base('elo-3','Ouro',3,189000,8,null),base('elo-4','Ouro',4,219000,10,null)],facts:{Perfil:'Meia cana'}},
  {slug:'linha-serena',name:'Linha Serena',collection:'Prata',description:'Linhas retas e luz fria em um perfil delicado.',images:['/img/prata.webp','/img/prata-detalhe.webp'],sale:'pair',featured:true,published:true,variants:[base('serena-4','Prata',4,39800,0,4)],facts:{Perfil:'Reto'}},
  {slug:'dois-tons',name:'Dois Tons',collection:'Metais Combinados',description:'Uma faixa dourada percorre a superfície acetinada deste par.',images:['/img/combinado.webp','/img/combinado-detalhe.webp'],sale:'pair',featured:true,published:true,variants:[base('tons-5','Metais Combinados',5,128900,12,null,'Acetinado')]},
  {slug:'assinatura',name:'Assinatura Sob Medida',collection:'Ouro',description:'Um modelo de referência para desenvolver uma peça com a equipe.',images:['/img/assinatura.webp'],sale:'quote',featured:false,published:true,variants:[{...base('assinatura','Ouro',5,0,0,null),engraving:undefined}]},
  {slug:'elo-individual',name:'Elo Individual',collection:'Ouro',description:'A versão individual do Elo Clássico.',images:['/img/ouro.webp'],sale:'unit',featured:false,published:true,variants:[base('individual-3','Ouro',3,99000,8,null)]}
]
