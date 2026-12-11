'use client'
import React,{useEffect,useState} from 'react'
import {call} from '../lib/client'
import type {Boot} from '../lib/client'
import {money} from '../lib/shop'
import type {Order} from '../lib/shop'

type Rate={id:number,name:string,company:string,price:number,days:number,insurance:number}
type Shipment={stage:string,provider_id?:string,provider_status?:string,tracking?:string,error?:string,quote?:Rate}
type Result={shipment?:Shipment|null,quotes?:Rate[],url?:string,connected?:boolean,environment?:string}
const stages:Record<string,string>={draft:'Rascunho',cart_pending:'Inserção pendente de conferência',cart:'No carrinho',buy_pending:'Compra pendente de conferência',bought:'Comprada',generate_pending:'Geração pendente de conferência',generated:'Gerada',cancel_pending:'Cancelamento em conferência',cancelled:'Cancelada'}
export function ShippingPanel({boot,order}:{boot:Boot,order?:Order}){
 const [shipment,setShipment]=useState<Shipment|null>(null)
 const [quotes,setQuotes]=useState<Rate[]>([])
 const [selected,setSelected]=useState(0)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [note,setNote]=useState('')
 const [ready,setReady]=useState(false)
 const [dimensions,setDimensions]=useState({weight:String(order?.shipping_details?.package.weight??''),height:String(order?.shipping_details?.package.height??''),width:String(order?.shipping_details?.package.width??''),length:String(order?.shipping_details?.package.length??'')})
 const [cpf,setCpf]=useState(order?.customer?.cpf??''),[phone,setPhone]=useState(order?.customer?.phone??''),[invoice,setInvoice]=useState('')
 const [authorization,setAuthorization]=useState(order?.shipping_details?.authorization??''),[authorized,setAuthorized]=useState(false)
 const [reason,setReason]=useState('')
 const [printUrl,setPrintUrl]=useState('')
 const pack=()=>Object.fromEntries(Object.entries(dimensions).map(([k,v])=>[k,Number(v.replace(',','.'))]))
 const request=(action:string,fields:Record<string,unknown>={})=>call<Result>(boot,'admin/shipping',{action,order_id:order?.id,...fields})
 useEffect(()=>{if(!order)return;let live=true;request('state').then(r=>{if(live){setShipment(r.shipment??null);setReady(true)}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[order?.id])
 async function run(action:string,fields:Record<string,unknown>={}){
  setBusy(true);setError('');setNote('')
  try{const r=await request(action,fields);if('shipment' in r){setShipment(r.shipment??null);setReady(true);if(r.shipment?.stage!=='generated')setPrintUrl('')}if(r.quotes){setQuotes(r.quotes);setSelected(r.quotes.length===1?r.quotes[0].id:0);setNote(r.quotes.length?'Cotação atualizada.':'Nenhum serviço Total Express com seguro integral retornado.')}if(r.url)setPrintUrl(r.url);if(r.connected)setNote('Conectado ao Melhor Envio · '+r.environment)}
  catch(e){setError(e instanceof Error?e.message:'Falha na integração.');if(order)try{const r=await request('state');setShipment(r.shipment??null);setReady(true)}catch{}}
  finally{setBusy(false)}
 }
 if(!order)return <section className="panel"><div className="section-heading"><div><h3>Melhor Envio</h3><p>Conexão e expedição de pedidos.</p></div><button type="button" className="btn light" disabled={busy} onClick={()=>run('connection')}>{busy?'Verificando…':'Testar conexão'}</button></div>{note&&<p role="status">{note}</p>}{error&&<p className="error" role="alert">{error}</p>}</section>
 const paid=order.payment==='approved'&&order.status!=='Cancelado'&&!order.payment_review
 const rate=quotes.find(q=>q.id===selected)
 return <section className="panel" style={{marginBlock:16}}><h3>Expedição · Melhor Envio</h3><p>Origem: 80020-040 · Curitiba/PR. Apenas Total Express, mediante autorização prévia e cobertura integral de joias.</p>{order.shipping_details&&<p>Frete pago no checkout: <strong>{money(order.shipping)}</strong> · {order.shipping_details.company} · {order.shipping_details.name}. Confira as medidas reais antes de comprar.</p>}
 {error&&<p className="error" role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
 {!ready&&<button className="btn light" disabled={busy} onClick={()=>run('state')}>Consultar expedição</button>}
 {ready&&!shipment&&<><div className="form-grid">{([['weight','Peso total embalado (kg)'],['height','Altura (cm)'],['width','Largura (cm)'],['length','Comprimento (cm)']] as const).map(([key,label])=><label key={key}>{label}<input inputMode="decimal" value={dimensions[key]} onChange={e=>{setDimensions(d=>({...d,[key]:e.target.value}));setQuotes([]);setSelected(0)}}/></label>)}</div><button className="btn light" disabled={busy||Object.values(dimensions).some(v=>!v||Number(v.replace(',','.'))<=0)} onClick={()=>run('quote',{package:pack()})}>Cotar frete</button>
 {quotes.length>0&&<div className="form-grid"><label className="span-all">Serviço<select value={selected} onChange={e=>setSelected(Number(e.target.value))}><option value={0}>Selecione</option>{quotes.map(q=><option key={q.id} value={q.id}>{q.company} · {q.name} · {money(q.price)} · {q.days} dias</option>)}</select></label></div>}
 {rate&&<><p>Valor segurado solicitado: <strong>{money(Math.round(rate.insurance*100))}</strong>. Confirme a cobertura contratual da mercadoria.</p>{!paid?<p>O pedido precisa estar pago e sem pendências para emitir a etiqueta.</p>:<><div className="form-grid"><label>CPF do destinatário<input value={cpf} onChange={e=>setCpf(e.target.value)} inputMode="numeric" maxLength={14}/></label><label>Telefone<input value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" maxLength={18}/></label><label className="span-all">Chave NF-e (44 dígitos)<input value={invoice} onChange={e=>setInvoice(e.target.value)} inputMode="numeric" maxLength={44}/></label><label className="span-all">Protocolo/referência da autorização Total Express<input value={authorization} onChange={e=>setAuthorization(e.target.value)} maxLength={160}/></label><label className="check span-all"><input type="checkbox" checked={authorized} onChange={e=>setAuthorized(e.target.checked)}/>Confirmo que a Total Express autorizou este envio de joias e sua cobertura integral.</label></div><button className="btn" disabled={busy||!authorized||authorization.trim().length<5||cpf.replace(/\D/g,'').length!==11||phone.replace(/\D/g,'').length<10||invoice.replace(/\D/g,'').length!==44} onClick={()=>{if(window.confirm('Inserir etiqueta no carrinho do Melhor Envio?'))void run('cart',{package:pack(),service:rate.id,price:rate.price,cpf,phone,invoice,authorization_reference:authorization,authorized})}}>Inserir etiqueta no carrinho</button></>}</>}</>}
 {shipment&&<><p><strong>{stages[shipment.stage]??shipment.stage}</strong> {shipment.quote&&'· '+shipment.quote.company+' · '+money(shipment.quote.price)}</p>{shipment.provider_id&&<p>Etiqueta: {shipment.provider_id}</p>}{shipment.provider_status&&<p>Status na transportadora: {shipment.provider_status}</p>}{shipment.tracking&&<p>Rastreamento: <strong>{shipment.tracking}</strong></p>}{shipment.error&&<p className="error">{shipment.error}</p>}<div className="actions">
 {shipment.stage==='cart'&&paid&&<button className="btn" disabled={busy} onClick={()=>{if(window.confirm('Comprar a etiqueta com o saldo do Melhor Envio?'))void run('buy',{confirm:true})}}>Comprar etiqueta</button>}
 {shipment.stage==='bought'&&paid&&<button className="btn" disabled={busy} onClick={()=>run('generate',{confirm:true})}>Gerar etiqueta</button>}
 {shipment.stage==='generated'&&<button className="btn" disabled={busy} onClick={()=>run('print')}>Obter link de impressão</button>}
 {shipment.provider_id&&<button className="btn light" disabled={busy} onClick={()=>run(['buy_pending','generate_pending','cancel_pending'].includes(shipment.stage)?'reconcile':'refresh')}>Atualizar situação</button>}
 {printUrl&&<a className="btn light" href={printUrl} target="_blank" rel="noopener noreferrer">Abrir impressão / PDF</a>}
 </div>{['cart','bought','generated'].includes(shipment.stage)&&<div className="form-grid"><label className="span-all">Motivo do cancelamento<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={250}/></label><button className="btn light" disabled={busy||reason.trim().length<5} onClick={()=>{if(window.confirm('Confirma o cancelamento desta etiqueta? O pedido e o pagamento da joia não serão cancelados.'))void run('cancel',{confirm:true,reason})}}>Cancelar etiqueta</button></div>}{shipment.stage==='cart_pending'&&<p>Confira o carrinho no Melhor Envio. Uma inserção incerta fica bloqueada para impedir duplicação.</p>}</>}
 {busy&&<p role="status">Consultando Melhor Envio…</p>}</section>
}
