import {z} from 'zod'
import {engravingPattern,metals,stages,quoteStages,digits} from './shop'
const text=(n:number)=>z.string().trim().max(n)
const identifier=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(90)
const cash=z.number().int().min(0).max(5_000_000)
const days=z.number().int().min(0).max(365)
const ring=z.number().int().min(1).max(80)
const cep=z.string().regex(/^\d{8}$/)
const https=z.url({protocol:/^https$/})
export const media=z.union([https,z.string().regex(/^\/(?!\/)[a-zA-Z0-9_./-]+$/)]).refine(x=>!x.includes('..'))
const variant=z.object({
  id:identifier,sku:text(80).min(1),metal:z.enum([...metals,'A confirmar']),width:z.number().nonnegative().max(40),
  finish:text(80),color:text(60).optional(),photo:z.number().int().min(0).max(15).optional(),stones:text(80).optional(),pricingHasStone:z.boolean().optional(),price:cash,engraving:cash.optional(),
  aros:z.array(ring).min(1).max(80),days,stock:z.number().int().min(0).max(100000).nullable()
})
export const packageSchema=z.object({weight:z.number().positive().max(30),height:z.number().positive().max(100),width:z.number().positive().max(100),length:z.number().positive().max(100)})
export const productSchema=z.object({
  slug:identifier,name:text(100).min(1),collection:z.enum([...metals,'Material sob consulta']),description:text(3000).min(1),
  images:z.array(media).max(16),sale:z.enum(['pair','unit','quote']),featured:z.boolean(),published:z.boolean(),
  variants:z.array(variant).min(1).max(100),facts:z.record(text(80),text(200)).optional(),styles:z.array(identifier).max(20).optional(),official:z.boolean().optional(),sourceUrl:https.optional(),shippingPackage:packageSchema.optional(),pricingWeightGrams:z.number().positive().max(1000).optional()
}).refine(p=>new Set(p.variants.map(v=>v.id)).size===p.variants.length,{message:'Os identificadores das variantes precisam ser únicos.'})
  .refine(p=>!p.published||p.images.length>0,{message:'Cadastre uma foto para publicar.'})
  .refine(p=>!p.published||(p.sale!=='quote'&&p.variants.every(v=>v.price>0)),{message:'Informe o preço para todas as variantes compráveis.'})
export const pricingSchema=z.object({gram_price:z.number().int().min(1).max(5000000),stone_markup:z.number().min(0).max(100).refine(n=>Math.abs(n*100-Math.round(n*100))<0.00001,'Use até duas casas decimais.')})
export const settingsSchema=z.object({
  zones:z.array(z.object({name:text(100),from:cep,to:cep,price:cash,days}).refine(z=>z.from<=z.to,{message:'A faixa inicial do CEP deve ser menor que a final.'})).max(200),
  pickup:z.boolean(),pickupInfo:text(400).optional(),whatsapp:z.string().regex(/^55\d{10,11}$/),email:z.email(),instagram:https,
  hero:z.union([z.literal(''),media]),heroTitle:text(180).min(1),heroMobile:z.union([z.literal(''),media]).optional(),
  policies:z.partialRecord(z.enum(['privacidade','compra','entrega','trocas','garantia']),text(18000)),
  faq:z.array(z.tuple([text(200),text(2200)])).max(50),aroGuide:z.array(z.object({size:ring,diameter:z.number().min(1).max(80)})).max(80),
  business:text(200),hours:text(160),shippingDefaultPackage:packageSchema.optional(),installments10Confirmed:z.boolean().optional(),shippingAuthorization:text(160).optional().refine(v=>!v||v.length>=5,'Informe uma referência de autorização válida.')
})
export const cartSchema=z.array(z.object({key:z.uuid(),slug:identifier,variant:identifier,sizes:z.array(ring).min(1).max(2),inscriptions:z.array(text(24).regex(engravingPattern)).min(1).max(2),qty:z.number().int().min(1).max(10)})).min(1).max(20)
export const shippingRequestSchema=z.object({cep:text(9).transform(digits).pipe(cep),items:cartSchema})
export const checkoutSchema=z.object({
  request:z.uuid(),customer:z.object({name:text(120).min(2),email:z.email().max(160),cpf:text(14).transform(digits).optional(),phone:text(20).transform(digits).optional()}),shippingQuote:z.uuid().optional(),shippingService:z.number().int().positive().optional(),
  address:z.object({method:z.enum(['entrega','retirada']),cep:text(9).transform(digits),street:text(120),number:text(20),district:text(80),city:text(80),state:text(2),complement:text(100)})
    .refine(a=>a.method==='retirada'||(a.cep.length===8&&a.street&&a.number&&a.district&&a.city&&/^[a-z]{2}$/i.test(a.state)),{message:'Confira o endereço de entrega.'}),
  items:cartSchema
})
export const quoteSchema=z.object({
  nome:text(100).min(2),whatsapp:text(22).transform(digits).refine(s=>s.length>=10&&s.length<=13),cidade:text(100).min(2),
  quantidade:z.string().regex(/^(?:[1-9]|10)$/).optional(),personalizacoes:text(1000).optional(),
  metal:text(30),aro1:text(3),aro2:text(3),data:z.union([z.literal(''),z.iso.date()]),preferencias:text(800),modelo:text(100),variante:text(80),largura:text(10),acabamento:text(80),gravacao1:text(24).regex(engravingPattern),gravacao2:text(24).regex(engravingPattern)
})
export const statusSchema=(kind:string)=>z.object({id:z.uuid(),status:z.string().refine(s=>(kind==='order'?stages:quoteStages).includes(s),'Status inválido.')})
