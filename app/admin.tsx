'use client'
import React,{useEffect,useState} from 'react'
import type {FormEvent} from 'react'
import type {AdminData,Boot} from '../lib/client'
import {call} from '../lib/client'
import {metals,money,norm,paymentLabels,quoteStages,slugify,stages,sizes} from '../lib/shop'
import type {Order,Product,Settings,Variant} from '../lib/shop'
import {productSchema,settingsSchema} from '../lib/schemas'

type Audit = {id:number,created_at:string,actor:string|null,action:string,subject:string}
const blank:Product={slug:'',name:'',collection:'Ouro',description:'',images:[],published:false,featured:false,sale:'pair',variants:[]}
const emptyVariant:Variant={id:'',sku:'',metal:'Ouro',width:3,finish:'Polido',price:0,days:0,stock:null,aros:sizes}
type Loaded = AdminData & {audit?:Audit[]}
const detail=(e:unknown)=>e instanceof Error?e.message:'Não foi possível concluir.'
export function Admin({boot,refresh}:{boot:Boot,refresh:()=>void}) {
  const [data,setData]=useState<Loaded>()
  const [tab,setTab]=useState('Visão geral')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(true)
  const [filter,setFilter]=useState('')
  const [opened,setOpened]=useState('')
  const [product,setProduct]=useState<Product>(blank)
  async function load() {setData(await call<Loaded>(boot,'admin'))}
  useEffect(()=>{load().catch(()=>{}).finally(()=>setBusy(false))},[boot])
  async function mutation(path:string,body:Record<string,unknown>){
    setError('');setBusy(true)
    try{await call(boot,'admin/'+path,body);await load();refresh();return true}
    catch(e){setError(detail(e));return false}finally{setBusy(false)}
  }
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const f=new FormData(e.currentTarget)
    await mutation('login',{email:f.get('email'),password:f.get('password')})
  }
  async function logout(){setError('');try{await call(boot,'admin/logout',{});setData(undefined);setTab('Visão geral')}catch(e){setError(detail(e))}}
  if(!data) return <section className="wrap section narrow"><h1>Painel Bridges</h1>{busy?<p role="status">Carregando painel…</p>:<form className="panel form-grid" onSubmit={login}>{boot.local?<p className="span-all">Os dados do painel demonstrativo ficam neste navegador.</p>:<><label className="span-all">E-mail<input name="email" type="email" required autoComplete="username"/></label><label className="span-all">Senha<input name="password" type="password" required autoComplete="current-password"/></label></>}{error&&<p role="alert" className="span-all error">{error}</p>}<button className="btn">{boot.local?'Abrir painel demonstrativo':'Entrar'}</button></form>}</section>
  const master=data.role==='administrador', catalog=master||data.role==='catalogo', service=master||data.role==='atendimento'
  const tabs=['Visão geral',...(catalog?['Catálogo','Importar CSV']:[]),...(service?['Pedidos','Orçamentos']:[]),...(master?['Configurações','Histórico']:[])]
  function exportOrders(){
    const csv=[['Pedido','Cliente','Status','Pagamento','Total'],...data!.orders.map(o=>[o.code,o.customer?.name??'',o.status,paymentLabels[o.payment]??o.payment,money(o.total)])]
    const quote=(s:string)=>'"'+(/^[=+@\-\t\r\n]/.test(s.trimStart())?"'":'')+s.replace(/"/g,'""')+'"'
    const url=URL.createObjectURL(new Blob(['\uFEFF'+csv.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    const a=document.createElement('a');a.href=url;a.download='bridges-pedidos.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return <section className="wrap section"><div className="section-heading"><h1>Painel Bridges</h1><button className="text-link" onClick={logout}>Sair</button></div>
    <nav className="actions admin-tabs" aria-label="Seções administrativas">{tabs.map(t=><button key={t} className={'btn '+(tab===t?'':'light')} onClick={()=>{setTab(t);setFilter('');setError('')}}>{t}</button>)}</nav>
    {error&&<p className="error" role="alert">{error}</p>}
    {tab==='Visão geral'&&<div className="admin-board">{[['Produtos publicados',data.products.filter(p=>p.published).length],['Pedidos',data.orders.length],['Pagamentos aprovados',data.orders.filter(o=>o.payment==='approved').length],['Em produção',data.orders.filter(o=>o.status==='Em produção').length],['Orçamentos pendentes',data.quotes.filter(q=>['Novo','Em atendimento','Proposta enviada'].includes(q.status)).length]].filter((_,i)=>i===0?catalog:service).map(([label,value])=><div className="panel" key={label}>{label}<strong>{value}</strong></div>)}</div>}
    {tab==='Catálogo'&&<div className="checkout-layout"><div className="panel"><div className="actions"><button className="btn" onClick={()=>setProduct({...blank,variants:[]})}>Novo produto</button></div><label>Filtrar produtos<input value={filter} onChange={e=>setFilter(e.target.value)}/></label><div className="admin-list">{data.products.filter(p=>norm(p.name+' '+p.variants.map(v=>v.sku).join(' ')).includes(norm(filter))).map(p=><button key={p.slug} onClick={()=>setProduct(p)}>{p.name} · {p.published?'Publicado':'Rascunho'}</button>)}</div></div>
    <ProductForm key={product.slug||'new'} product={product} boot={boot} busy={busy} save={async p=>{if(await mutation('product',{product:p}))setProduct(p)}}/></div>}
    {tab==='Importar CSV'&&<ImportCsv boot={boot} busy={busy} save={async products=>mutation('import',{products})}/>}
    {tab==='Pedidos'&&<><div className="actions"><label>Buscar pedido<input value={filter} placeholder="Código, nome, status" onChange={e=>setFilter(e.target.value)}/></label>{master&&<button className="btn light" onClick={exportOrders}>Exportar pedidos em CSV</button>}</div>
    {data.orders.filter(o=>norm([o.code,o.status,o.customer?.name].join(' ')).includes(norm(filter))).map(o=><article className="panel" key={o.id}><div className="section-heading"><div><h3>{o.code}</h3><p>{o.customer?.name} · {money(o.total)} · Pagamento {paymentLabels[o.payment]} · {o.status}</p></div><button className="text-link" onClick={()=>setOpened(opened===o.id?'':o.id)}>{opened===o.id?'Fechar':'Abrir ficha de produção'}</button></div>{opened===o.id&&<><Production order={o}/><Status current={o.status} values={stages} busy={busy} update={status=>mutation('order',{id:o.id,status})}/></>}</article>)}{!data.orders.length&&<p>Nenhum pedido registrado.</p>}</>}
    {tab==='Orçamentos'&&<>{data.quotes.map(q=><article className="panel" key={q.id}><h3>{q.code}</h3><p>{q.details.nome} · {q.details.whatsapp} · {q.details.cidade}</p>{Object.entries(q.details).filter(([key,v])=>v&&!['nome','whatsapp','cidade'].includes(key)).map(([k,v])=><p key={k}><strong>{k}</strong> {v}</p>)}<Status current={q.status} values={quoteStages} busy={busy} update={status=>mutation('quote',{id:q.id,status})}/></article>)}{!data.quotes.length&&<p>Nenhum orçamento registrado.</p>}</>}
    {tab==='Configurações'&&<SettingsForm settings={data.settings} busy={busy} save={settings=>mutation('settings',{settings})}/>}
    {tab==='Histórico'&&<div className="panel admin-history">{(data.audit??[]).map(a=><p key={a.id}>{new Date(a.created_at).toLocaleString('pt-BR')} · {a.action} · {a.subject} · {a.actor??'Sistema'}</p>)}{!data.audit?.length&&<p>Nenhum registro de auditoria disponível.</p>}</div>}</section>
}
function Production({order:o}:{order:Order}){
  return <div><h3>Ficha de produção</h3>{o.items.map(item=><div className="order-line" key={item.key}><strong>{item.qty} × {item.name} · {item.sku}</strong><p>{[item.metal,item.width?item.width+' mm':'',item.finish,item.stones].filter(Boolean).join(' · ')}</p>{item.sizes.map((size,i)=><p key={i}>Peça {i+1} · Aro {size} · {item.inscriptions[i]?'Gravação “'+item.inscriptions[i]+'”':'Sem gravação'}</p>)}</div>)}<p>{o.customer?.email}</p>{o.address&&<p>{o.address.method==='retirada'?'Retirada':Object.entries(o.address).filter(([k,v])=>v&&k!=='method').map(([,v])=>v).join(' · ')}</p>}</div>
}
function Status({current,values,busy,update}:{current:string,values:string[],busy:boolean,update:(s:string)=>Promise<boolean>}){
  return <form className="actions" key={current} onSubmit={e=>{e.preventDefault();update(String(new FormData(e.currentTarget).get('status')))}}><label>Status<select name="status" defaultValue={current}>{values.map(s=><option key={s}>{s}</option>)}</select></label><button className="btn light" disabled={busy}>Atualizar status</button></form>
}
function ProductForm({product,boot,busy,save}:{product:Product,boot:Boot,busy:boolean,save:(p:Product)=>Promise<void>}){
  const [p,set]=useState(product)
  useEffect(()=>set(product),[product])
  const [error,setError]=useState('')
  const [uploaded,setUploaded]=useState(false)
  const [facts,setFacts]=useState(JSON.stringify(product.facts??{},null,2))
  const [images,setImages]=useState(product.images.join('\n'))
  async function submit(e:FormEvent){e.preventDefault();setError('')
    try{await save(productSchema.parse({...p,slug:p.slug||slugify(p.name),images:images.split('\n').map(x=>x.trim()).filter(Boolean),facts:JSON.parse(facts)}))}
    catch(e){setError(detail(e))}
  }
  async function upload(file?:File){
    if(!file)return
    setUploaded(true);setError('')
    try{const form=new FormData();form.append('image',file);const r=await fetch('/api/admin/media',{method:'POST',body:form});const d=await r.json();if(!r.ok)throw new Error(d.error);setImages(s=>[s,d.url].filter(Boolean).join('\n'))}
    catch(e){setError(detail(e))}finally{setUploaded(false)}
  }
  return <form className="panel admin-form" onSubmit={submit}><h3>{product.slug?'Editar produto':'Novo produto'}</h3><div className="form-grid">
    <label>Nome<input required value={p.name} maxLength={100} onChange={e=>set({...p,name:e.target.value})}/></label><label>URL do produto<input value={p.slug} readOnly={!!product.slug} placeholder="Gerada pelo nome" onChange={e=>set({...p,slug:e.target.value})}/></label>
    <label>Coleção<select value={p.collection} onChange={e=>set({...p,collection:e.target.value})}>{[...metals,'Material sob consulta'].map(m=><option key={m}>{m}</option>)}</select></label><label>Venda<select value={p.sale} onChange={e=>set({...p,sale:e.target.value as Product['sale']})}><option value="pair">Por par</option><option value="unit">Unidade</option><option value="quote">Orçamento</option></select></label>
    <label className="span-all">Descrição<textarea required value={p.description} onChange={e=>set({...p,description:e.target.value})}/></label>
    <label className="span-all">Fotos aprovadas, uma URL por linha<textarea value={images} onChange={e=>setImages(e.target.value)}/></label>
    {!boot.local&&<label className="span-all">Enviar foto aprovada<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploaded} onChange={e=>upload(e.target.files?.[0])}/></label>}
    <label className="span-all">Ficha complementar em JSON<textarea value={facts} onChange={e=>setFacts(e.target.value)}/></label>
    <label className="check"><input type="checkbox" checked={p.published} onChange={e=>set({...p,published:e.target.checked})}/>Publicado</label><label className="check"><input type="checkbox" checked={p.featured} onChange={e=>set({...p,featured:e.target.checked})}/>Em destaque</label></div>
    <fieldset><legend>Variantes</legend>{p.variants.map((v,i)=>{
      const change=(update:Partial<Variant>)=>set({...p,variants:p.variants.map((old,j)=>i===j?{...old,...update}:old)})
      return <div className="form-grid admin-variant panel" key={i}>
        <label>Identificador<input required value={v.id} onChange={e=>change({id:e.target.value})}/></label><label>SKU<input required value={v.sku} onChange={e=>change({sku:e.target.value})}/></label>
        <label>Metal<select value={v.metal} onChange={e=>change({metal:e.target.value})}>{[...metals,'A confirmar'].map(m=><option key={m}>{m}</option>)}</select></label><label>Acabamento<input value={v.finish} onChange={e=>change({finish:e.target.value})}/></label>
        {([['width','Largura (mm)',.1],['price','Preço (centavos)',1],['days','Produção (dias úteis)',1],['stock','Estoque (vazio = encomenda)',1],['engraving','Gravação (centavos, vazio = indisponível)',1]] as const).map(([key,label,step])=><label key={key}>{label}<input type="number" min={0} step={step} value={v[key]??''} onChange={e=>change({[key]:e.target.value===''?(key==='stock'?null:undefined):Number(e.target.value)})}/></label>)}
        <label>Cor do ouro<input value={v.color??''} onChange={e=>change({color:e.target.value||undefined})}/></label>
        <label>Pedras<input value={v.stones??''} onChange={e=>change({stones:e.target.value})}/></label>
        <label>Aros separados por vírgula<input defaultValue={v.aros.join(',')} onChange={e=>change({aros:e.target.value.split(',').filter(x=>x.trim()).map(Number)})}/></label>
        <button type="button" className="text-link" onClick={()=>set({...p,variants:p.variants.filter((_,j)=>j!==i)})}>Remover variante</button></div>
    })}<button type="button" className="btn light" onClick={()=>set({...p,variants:[...p.variants,{...emptyVariant,metal:p.collection}]})}>Adicionar variante</button></fieldset>
    {error&&<p className="error" role="alert">{error}</p>}<button className="btn full" disabled={busy||uploaded}>Salvar produto</button></form>
}
function SettingsForm({settings,busy,save}:{settings:Settings,busy:boolean,save:(s:Settings)=>Promise<boolean>}){
  const [value,setValue]=useState(settings)
  const [raw,setRaw]=useState(()=>Object.fromEntries((['zones','faq','aroGuide','policies'] as const).map(k=>[k,JSON.stringify(settings[k],null,2)])))
  const [error,setError]=useState('')
  const [note,setNote]=useState('')
  async function submit(e:FormEvent){e.preventDefault();setError('');setNote('');try{const patch=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,JSON.parse(v)]));if(await save(settingsSchema.parse({...value,...patch})))setNote('Configurações salvas.')}catch(e){setError(detail(e))}}
  return <form className="panel form-grid" onSubmit={submit}>
    {([['heroTitle','Título da abertura'],['hero','Imagem principal'],['heroMobile','Imagem mobile'],['business','Dados empresariais'],['hours','Horário'],['whatsapp','WhatsApp com 55 e DDD'],['email','E-mail'],['instagram','Instagram'],['pickupInfo','Instruções para retirada']] as const).map(([k,label])=><label key={k}>{label}<input value={value[k]??''} onChange={e=>setValue({...value,[k]:e.target.value})}/></label>)}
    <label className="check"><input type="checkbox" checked={value.pickup} onChange={e=>setValue({...value,pickup:e.target.checked})}/>Habilitar retirada</label>
    {([['zones','Faixas de entrega'],['faq','Perguntas frequentes'],['aroGuide','Tabela de medidas'],['policies','Políticas aprovadas']] as const).map(([k,l])=><label key={k}>{l} (JSON)<textarea className="admin-raw" value={raw[k]} onChange={e=>setRaw({...raw,[k]:e.target.value})}/></label>)}
    {error&&<p className="span-all error" role="alert">{error}</p>}{note&&<p className="span-all" role="status">{note}</p>}<button className="btn span-all" disabled={busy}>Salvar configurações</button></form>
}
function ImportCsv({boot,busy,save}:{boot:Boot,busy:boolean,save:(products:Product[])=>Promise<boolean>}){
  const [products,setProducts]=useState<Product[]>([])
  const [errors,setErrors]=useState<string[]>([])
  const [note,setNote]=useState('')
  function split(source:string){
    const rows:string[][]=[]; let row:string[]=[],field='',quoted=false
    for(let i=0;i<source.length;i++){const c=source[i];if(c==='"'){if(quoted&&source[i+1]==='"'){field+='"';i++}else quoted=!quoted}
      else if(!quoted&&c===';'){row.push(field);field=''}
      else if(!quoted&&c==='\n'){row.push(field.replace(/\r$/,''));if(row.some(Boolean))rows.push(row);row=[];field=''}else field+=c
    } if(quoted)throw new Error('Há uma aspa sem fechamento.');row.push(field.replace(/\r$/,''));if(row.some(Boolean))rows.push(row);return rows
  }
  async function read(file?:File){
    setProducts([]);setErrors([]);setNote('')
    if(!file)return
    try {
      if(file.size>500000)throw new Error('O CSV deve ter até 500 KB.')
      const [header,...rows]=split((await file.text()).replace(/^\uFEFF/,''))
      if(header?.map(s=>s.trim()).join(';')!=='slug;nome;colecao;descricao;venda;imagens;variantes')throw new Error('Cabeçalhos do CSV incompatíveis.')
      if(!rows.length||rows.length>50)throw new Error('Envie de 1 a 50 produtos de cada vez.')
      const valid:Product[]=[],bad:string[]=[]
      rows.forEach(([slug,name,collection,description,sale,images,variants],i)=>{
        try{const p=productSchema.parse({slug,name,collection,description,sale,images:images.split('|').filter(Boolean),variants:JSON.parse(variants),featured:false,published:false})
          if(valid.some(x=>x.slug===p.slug))throw new Error('URL de produto repetida.')
          valid.push(p)
        }catch(e){bad.push('Linha '+(i+2)+' · '+detail(e))}
      });setProducts(valid);setErrors(bad)
    }catch(e){setErrors([detail(e)])}
  }
  return <div className="panel"><h3>Importar catálogo</h3><p>Envie um CSV separado por ponto e vírgula, com os cabeçalhos slug, nome, colecao, descricao, venda, imagens e variantes. Separe as URLs de imagem por |. Use JSON na coluna variantes. Os produtos entram como rascunho.</p><label>Arquivo CSV<input type="file" accept=".csv,text/csv" onChange={e=>read(e.target.files?.[0])}/></label>
    {!!products.length&&<ul>{products.map(p=><li key={p.slug}>{p.name} · {p.variants.length} variante(s)</li>)}</ul>}{!!errors.length&&<ul className="error">{errors.map(x=><li key={x}>{x}</li>)}</ul>}{note&&<p role="status">{note}</p>}
    <button className="btn" disabled={!products.length||!!errors.length||busy} onClick={async()=>{if(boot.local){for(const product of products)await call(boot,'admin/product',{product});setNote('Rascunhos importados.');setProducts([])}else if(await save(products)){setNote('Rascunhos importados.');setProducts([])}}}>Importar rascunhos</button></div>
}
