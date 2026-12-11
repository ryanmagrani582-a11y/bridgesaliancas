'use client'
import React,{useEffect,useState} from 'react'
import './admin.css'
import type {FormEvent} from 'react'
import type {AdminData,Boot} from '../lib/client'
import {call} from '../lib/client'
import {metals,money,norm,paymentLabels,quoteStages,slugify,stages,sizes} from '../lib/shop'
import type {Order,Product,Settings,Variant} from '../lib/shop'
import {productSchema,settingsSchema} from '../lib/schemas'
import {ShippingPanel} from './shipping-panel'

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
  const [editing,setEditing]=useState(false)
  const [catalogStatus,setCatalogStatus]=useState('Todos')
  const [collection,setCollection]=useState('Todas')
  const [page,setPage]=useState(1)
  const [menuOpen,setMenuOpen]=useState(false)
  const [notice,setNotice]=useState('')
  useEffect(()=>setPage(1),[filter,catalogStatus,collection])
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
  if(!data) return <section className="bridges-admin admin-login"><div className="admin-login-brand"><AdminBrand/><span>ACESSO RESTRITO</span></div><h1>Bem-vindo ao Bridges Admin</h1><p>Gerencie sua loja com segurança.</p>{busy?<p role="status">Carregando painel…</p>:<form className="panel form-grid" onSubmit={login}>{boot.local?<p className="span-all">Os dados do painel demonstrativo ficam neste navegador.</p>:<><label className="span-all">E-mail<input name="email" type="email" required autoComplete="username"/></label><label className="span-all">Senha<input name="password" type="password" required autoComplete="current-password"/></label></>}{error&&<p role="alert" className="span-all error">{error}</p>}<button className="btn">{boot.local?'Abrir painel demonstrativo':'Entrar'}</button></form>}</section>
  const master=data.role==='administrador', catalog=master||data.role==='catalogo', service=master||data.role==='atendimento'
  const tabs=['Visão geral',...(catalog?['Catálogo','Importar CSV']:[]),...(service?['Pedidos','Orçamentos']:[]),...(master?['Configurações','Histórico']:[])]
  function exportOrders(){
    const csv=[['Pedido','Cliente','Status','Pagamento','Total'],...data!.orders.map(o=>[o.code,o.customer?.name??'',o.status,paymentLabels[o.payment]??o.payment,money(o.total)])]
    const quote=(s:string)=>'"'+(/^[=+@\-\t\r\n]/.test(s.trimStart())?"'":'')+s.replace(/"/g,'""')+'"'
    const url=URL.createObjectURL(new Blob(['\uFEFF'+csv.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    const a=document.createElement('a');a.href=url;a.download='bridges-pedidos.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const products=data.products
  const published=products.filter(p=>p.published).length
  const low=(p:Product)=>p.variants.some(v=>v.stock!==null&&v.stock<=5)
  const filtered=products.filter(p=>norm([p.name,p.slug,p.collection,...p.variants.map(v=>v.sku)].join(' ')).includes(norm(filter))&&(collection==='Todas'||p.collection===collection)&&(catalogStatus==='Todos'||(catalogStatus==='Publicados'&&p.published)||(catalogStatus==='Rascunhos'&&!p.published)||(catalogStatus==='Estoque baixo'&&low(p))))
  const pages=Math.max(1,Math.ceil(filtered.length/15)), current=Math.min(page,pages)
  const selectTab=(t:string)=>{setTab(t);setFilter('');setError('');setNotice('');setEditing(false);setMenuOpen(false)}
  const descriptions:Record<string,string>={'Visão geral':'Acompanhe os principais indicadores da operação.','Catálogo':'Gerencie produtos, coleções, preços e publicações.','Importar CSV':'Adicione produtos em lote com segurança.','Pedidos':'Acompanhe vendas e fichas de produção.','Orçamentos':'Gerencie solicitações de alianças sob medida.','Configurações':'Personalize as informações e regras da sua loja.','Histórico':'Consulte os registros de atividade administrativa.'}
  return <div className="bridges-admin admin-shell">
    <aside className={'admin-sidebar '+(menuOpen?'is-open':'')}><AdminBrand/><div className="admin-side-label">GESTÃO DA LOJA</div><nav aria-label="Seções administrativas">{tabs.map(t=><button key={t} aria-current={tab===t?'page':undefined} className={tab===t?'active':''} onClick={()=>selectTab(t)}><AdminIcon name={t}/><span>{t==='Visão geral'?'Dashboard':t}</span>{tab===t&&<span className="admin-nav-dot"/>}</button>)}</nav><div className="admin-side-bottom"><a href={boot.local?'#/':'/'} target="_blank" rel="noreferrer"><AdminIcon name="Loja"/> Visualizar loja <span>↗</span></a><small>BRIDGES COMMERCE · ADMIN</small></div></aside>
    <div className="admin-workspace"><header className="admin-top"><button className="admin-mobile" type="button" aria-label="Abrir menu" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}><AdminIcon name="Menu"/></button><div className="admin-breadcrumb">Bridges Admin <span>/</span> {tab}{editing&&tab==='Catálogo'?' / Produto':''}</div><div className="admin-top-right"><span className="admin-live"><i/> {boot.local?'Demonstração':'Área administrativa'}</span><span className="admin-avatar">B</span><div className="admin-account"><strong>Bridges</strong><small>{data.role}</small></div><button className="admin-signout" onClick={logout}>Sair</button></div></header>
    <main className="admin-content"><div className="admin-page-title"><div><p className="admin-kicker">BRIDGES ALIANÇAS / GESTÃO</p><h1>{editing&&tab==='Catálogo'?(product.slug?'Editar produto':'Novo produto'):tab==='Catálogo'?'Catálogo de produtos':tab==='Visão geral'?'Visão geral da loja':tab}</h1><p>{editing&&tab==='Catálogo'?'Configure os detalhes da peça, imagens e variações.':descriptions[tab]}</p></div>{tab==='Catálogo'&&!editing&&<button className="btn" onClick={()=>{setProduct({...blank,variants:[{...emptyVariant,id:'principal'}]});setEditing(true);setNotice('')}}>+ Novo produto</button>}{tab==='Catálogo'&&editing&&<button className="btn light" onClick={()=>{if(window.confirm('Voltar ao catálogo? Alterações não salvas serão descartadas.'))setEditing(false)}}>← Voltar ao catálogo</button>}</div>
    {error&&<p className="error admin-alert" role="alert">{error}</p>}{notice&&<p className="admin-notice" role="status">{notice}</p>}
    {tab==='Visão geral'&&<><div className="admin-board">{[['Produtos publicados',published],['Pedidos',data.orders.length],['Pagamentos aprovados',data.orders.filter(o=>o.payment==='approved').length],['Em produção',data.orders.filter(o=>o.status==='Em produção').length],['Orçamentos pendentes',data.quotes.filter(q=>['Novo','Em atendimento','Proposta enviada'].includes(q.status)).length]].filter((_,i)=>i===0?catalog:service).map(([label,value])=><div className="panel admin-metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="panel admin-welcome"><h2>Central de operações</h2><p>Use o menu lateral para gerenciar a operação da Bridges.</p><div className="actions">{tabs.filter(t=>['Catálogo','Pedidos','Orçamentos'].includes(t)).map(t=><button className="btn light" key={t} onClick={()=>selectTab(t)}>{t} →</button>)}</div></div></>}
    {tab==='Catálogo'&&!editing&&<><div className="admin-board">{[['Total de produtos',products.length],['Publicados',published],['Rascunhos',products.length-published],['Estoque baixo',products.filter(low).length]].map(([label,value],i)=><div key={label} className="panel admin-metric"><span className="admin-metric-icon"><AdminIcon name={['Catálogo','Publicado','Importar CSV','Estoque'][i]}/></span><span>{label}</span><strong>{value}</strong></div>)}</div><section className="panel admin-catalog-card"><div className="admin-catalog-tabs">{['Todos','Publicados','Rascunhos','Estoque baixo'].map(t=><button key={t} aria-pressed={catalogStatus===t} onClick={()=>setCatalogStatus(t)}>{t}</button>)}</div><div className="admin-filters"><label className="admin-search"><AdminIcon name="Buscar"/><input aria-label="Buscar produtos" placeholder="Buscar por nome, SKU ou referência..." value={filter} onChange={e=>setFilter(e.target.value)}/></label><select aria-label="Filtrar coleção" value={collection} onChange={e=>setCollection(e.target.value)}><option>Todas</option>{Array.from(new Set(products.map(p=>p.collection))).map(c=><option key={c}>{c}</option>)}</select><button className="btn light" onClick={()=>{setFilter('');setCatalogStatus('Todos');setCollection('Todas')}}>Limpar filtros</button><button className="btn light" onClick={()=>selectTab('Importar CSV')}>Importar CSV</button></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Produto</th><th>Referência / SKU</th><th>Coleção</th><th>Preço</th><th>Estoque</th><th>Status</th><th>Ações</th></tr></thead><tbody>{filtered.slice((current-1)*15,current*15).map(p=>{const stock=p.variants.map(v=>v.stock),prices=p.variants.map(v=>v.price).filter(v=>v>0);return <tr key={p.slug}><td><button className="admin-product-link" onClick={()=>{setProduct(p);setEditing(true);setNotice('')}}>{p.images[0]?<img src={p.images[0]} alt="" loading="lazy"/>:<span className="admin-thumb-empty"><AdminIcon name="Catálogo"/></span>}<span><strong>{p.name}</strong><small>{p.variants.length} variação(ões)</small></span></button></td><td>{p.variants[0]?.sku||'—'}</td><td><span className="admin-tag">{p.collection}</span></td><td>{p.sale==='quote'?'Sob consulta':prices.length?money(Math.min(...prices)):'—'}</td><td>{stock.length&&stock.every(v=>v===null)?'Sob encomenda':stock.filter(v=>v!==null).reduce<number>((sum,v)=>sum+(v??0),0)}</td><td><span className={'admin-status '+(p.published?'published':'draft')}>{p.published?'Publicado':'Rascunho'}</span></td><td><button className="admin-edit" onClick={()=>{setProduct(p);setEditing(true);setNotice('')}}><AdminIcon name="Editar"/> Editar</button></td></tr>})}</tbody></table>{!filtered.length&&<div className="admin-empty"><AdminIcon name="Catálogo"/><h3>Nenhum produto encontrado</h3><p>Altere os filtros ou cadastre um novo produto.</p></div>}</div><div className="admin-pagination"><span>{filtered.length?((current-1)*15+1)+'–'+Math.min(current*15,filtered.length):0} de {filtered.length} produtos</span><div><button disabled={current===1} onClick={()=>setPage(current-1)}>←</button><strong>{current} / {pages}</strong><button disabled={current===pages} onClick={()=>setPage(current+1)}>→</button></div></div></section></>}
    {tab==='Catálogo'&&editing&&<ProductForm key={product.slug||'new'} product={product} boot={boot} busy={busy} save={async p=>{if(await mutation('product',{product:p})){setProduct(p);setEditing(false);setNotice('Produto salvo com sucesso.')}}}/>}
    {tab==='Importar CSV'&&<ImportCsv boot={boot} busy={busy} save={async products=>mutation('import',{products})}/>}
    {tab==='Pedidos'&&<>{master&&!boot.local&&<ShippingPanel boot={boot}/>}<div className="actions"><label>Buscar pedido<input value={filter} placeholder="Código, nome, status" onChange={e=>setFilter(e.target.value)}/></label>{master&&<button className="btn light" onClick={exportOrders}>Exportar pedidos em CSV</button>}</div>
    {data.orders.filter(o=>norm([o.code,o.status,o.customer?.name].join(' ')).includes(norm(filter))).map(o=><article className="panel" key={o.id}><div className="section-heading"><div><h3>{o.code}</h3><p>{o.customer?.name} · {money(o.total)} · Pagamento {paymentLabels[o.payment]} · {o.status}</p></div><button className="text-link" onClick={()=>setOpened(opened===o.id?'':o.id)}>{opened===o.id?'Fechar':'Abrir ficha de produção'}</button></div>{opened===o.id&&<><Production order={o}/>{master&&!boot.local&&o.address?.method==='entrega'&&<ShippingPanel key={o.id} boot={boot} order={o}/>}{o.payment_review&&<p className="error" role="alert">{o.payment_review}</p>}{o.infinitepay_transaction&&<p>Transação InfinitePay: {o.infinitepay_transaction}</p>}{!o.payment_review&&o.payment_url&&o.payment==='pending'&&<a className="text-link" href={o.payment_url} target="_blank" rel="noreferrer">Abrir link de pagamento</a>}<Status current={o.status} values={stages} busy={busy} update={status=>mutation('order',{id:o.id,status})}/></>}</article>)}{!data.orders.length&&<p>Nenhum pedido registrado.</p>}</>}
    {tab==='Orçamentos'&&<>{data.quotes.map(q=><article className="panel" key={q.id}><h3>{q.code}</h3><p>{q.details.nome} · {q.details.whatsapp} · {q.details.cidade}</p>{Object.entries(q.details).filter(([key,v])=>v&&!['nome','whatsapp','cidade'].includes(key)).map(([k,v])=><p key={k}><strong>{k}</strong> {v}</p>)}<Status current={q.status} values={quoteStages} busy={busy} update={status=>mutation('quote',{id:q.id,status})}/></article>)}{!data.quotes.length&&<p>Nenhum orçamento registrado.</p>}</>}
    {tab==='Configurações'&&<SettingsForm settings={data.settings} busy={busy} save={settings=>mutation('settings',{settings})}/>}
    {tab==='Histórico'&&<div className="panel admin-history">{(data.audit??[]).map(a=><p key={a.id}>{new Date(a.created_at).toLocaleString('pt-BR')} · {a.action} · {a.subject} · {a.actor??'Sistema'}</p>)}{!data.audit?.length&&<p>Nenhum registro de auditoria disponível.</p>}</div>}</main></div></div>
}
function AdminBrand(){return <div className="admin-brand"><img src="/img/bridges-mark.webp" alt=""/><div><strong>Bridges</strong><span>ALIANÇAS · ADMIN</span></div></div>}
function AdminIcon({name}:{name:string}){const paths:Record<string,React.ReactNode>={'Visão geral':<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,'Catálogo':<><path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/></>,'Importar CSV':<><path d="M6 3h8l4 4v14H6zM14 3v5h4M12 17V10m-3 3 3-3 3 3"/></>,'Pedidos':<><path d="M3 4h2l3 12h11l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,'Orçamentos':<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/></>,'Configurações':<><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3m0-14-3 3m-8 8-3 3"/></>,'Histórico':<><path d="M3 12a9 9 0 1 0 3-7L3 8V3m0 5h5M12 7v5l3 2"/></>,'Loja':<><path d="M3 10h18l-2-6H5l-2 6Zm2 0v11h14V10m-9 11v-6h4v6"/></>,'Menu':<path d="M4 6h16M4 12h16M4 18h16"/>,'Buscar':<><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,'Editar':<><path d="m15 5 4 4M4 20l1-5L16 4l4 4L9 19l-5 1Z"/></>,'Publicado':<><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,'Estoque':<><path d="M12 3 2 21h20L12 3Zm0 6v5m0 3v1"/></>};return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]??paths['Catálogo']}</svg>}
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
  const [facts,setFacts]=useState<[string,string][]>(()=>Object.entries(product.facts??{}))
  const [images,setImages]=useState(product.images.join('\n'))
  async function submit(e:FormEvent){e.preventDefault();setError('')
    try{if(facts.some(([k,v])=>!k.trim()||!v.trim())||new Set(facts.map(([k])=>k.trim())).size!==facts.length)throw new Error('Preencha as características com nomes únicos e informações válidas.');await save(productSchema.parse({...p,slug:p.slug||slugify(p.name),images:images.split('\n').map(x=>x.trim()).filter(Boolean),facts:Object.fromEntries(facts.map(([k,v])=>[k.trim(),v.trim()]))}))}
    catch(e){setError(detail(e))}
  }
  async function upload(file?:File){
    if(!file)return
    setUploaded(true);setError('')
    try{const form=new FormData();form.append('image',file);const r=await fetch('/api/admin/media',{method:'POST',body:form});const d=await r.json();if(!r.ok)throw new Error(d.error);setImages(s=>[s,d.url].filter(Boolean).join('\n'))}
    catch(e){setError(detail(e))}finally{setUploaded(false)}
  }
  return <form className="admin-form admin-product-editor" onSubmit={submit}><div className="admin-editor-grid"><div className="admin-editor-main"><section className="panel"><div className="admin-section-title"><h2>Informações do produto</h2><p>Identificação, descrição e configuração de venda.</p></div><div className="form-grid">
    <label>Nome<input required value={p.name} maxLength={100} onChange={e=>set({...p,name:e.target.value})}/></label><label>URL do produto<input value={p.slug} readOnly={!!product.slug} placeholder="Gerada pelo nome" onChange={e=>set({...p,slug:e.target.value})}/></label>
    <label>Coleção<select value={p.collection} onChange={e=>set({...p,collection:e.target.value})}>{[...metals,'Material sob consulta'].map(m=><option key={m}>{m}</option>)}</select></label><label>Venda<select value={p.sale} onChange={e=>set({...p,sale:e.target.value as Product['sale']})}><option value="pair">Por par</option><option value="unit">Unidade</option><option value="quote">Orçamento</option></select></label>
    <label className="span-all">Descrição<textarea required value={p.description} onChange={e=>set({...p,description:e.target.value})}/></label>
    </div></section><section className="panel"><div className="admin-section-title"><h2>Fotos do produto</h2><p>Organize a galeria de imagens da peça.</p></div><div className="admin-gallery">{images.split('\n').map(x=>x.trim()).filter(Boolean).map((url,i)=><figure key={i}><img src={url} alt={'Foto '+(i+1)} loading="lazy"/><figcaption>{i===0?'Foto principal':'Foto '+(i+1)}</figcaption></figure>)}</div><label className="span-all">URLs das imagens (uma por linha)<textarea className="admin-image-urls" value={images} onChange={e=>setImages(e.target.value)}/></label>
    {!boot.local&&<label className="span-all">Enviar foto aprovada<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploaded} onChange={e=>upload(e.target.files?.[0])}/></label>}
    </section><section className="panel"><div className="admin-section-title"><h2>Ficha técnica complementar</h2><p>Características e detalhes adicionais da joia.</p></div><div className="admin-settings-heading"><p>Adicione nome e descrição de cada característica.</p><button type="button" className="btn light" onClick={()=>setFacts(f=>[...f,['','']])}>+ Adicionar característica</button></div>{!facts.length&&<div className="admin-settings-empty">Nenhuma característica complementar cadastrada.</div>}<div className="admin-measure-list">{facts.map(([k,v],i)=><div className="admin-measure-row" key={i}><label>Característica<input required maxLength={80} value={k} placeholder="Ex.: Perfil" onChange={e=>setFacts(f=>f.map((row,j):[string,string]=>j===i?[e.target.value,row[1]]:row))}/></label><label>Informação<input required maxLength={200} value={v} placeholder="Ex.: Meia cana" onChange={e=>setFacts(f=>f.map((row,j):[string,string]=>j===i?[row[0],e.target.value]:row))}/></label><button type="button" className="admin-remove" onClick={()=>setFacts(f=>f.filter((_,j)=>j!==i))}>Remover</button></div>)}</div></section><section className="panel"><div className="admin-section-title"><h2>Logística e embalagem</h2><p>Informe peso e medidas da unidade de venda já embalada (par ou peça). Sem medidas reais, a cotação online fica indisponível.</p></div><div className="form-grid">{([['weight','Peso (kg)'],['height','Altura (cm)'],['width','Largura (cm)'],['length','Comprimento (cm)']] as const).map(([k,label])=><label key={k}>{label}<input type="number" min={0.001} max={k==='weight'?30:100} step="any" value={p.shippingPackage?.[k]||''} onChange={e=>set({...p,shippingPackage:{weight:0,height:0,width:0,length:0,...p.shippingPackage,[k]:Number(e.target.value)}})}/></label>)}</div><button type="button" className="btn light" onClick={()=>set({...p,shippingPackage:undefined})}>Remover medidas</button></section></div><aside className="admin-editor-side"><section className="panel"><div className="admin-section-title"><h2>Publicação</h2><p>Controle a visibilidade da peça na loja.</p></div><label className="check"><input type="checkbox" checked={p.published} onChange={e=>set({...p,published:e.target.checked})}/>Publicado</label><label className="check"><input type="checkbox" checked={p.featured} onChange={e=>set({...p,featured:e.target.checked})}/>Em destaque</label></section><section className="panel admin-editor-summary"><h2>Resumo</h2><p>{p.sale==='quote'?'Venda sob consulta':p.sale==='pair'?'Venda por par':'Venda unitária'}</p><p>{p.variants.length} variação(ões)</p><p>{images.split('\n').filter(x=>x.trim()).length} imagem(ns)</p></section></aside></div>
    <section className="panel admin-variants"><div className="admin-section-title"><h2>Variações, preços e estoque</h2><p>Defina as características, valores e disponibilidade de cada modelo.</p></div><fieldset><legend className="admin-sr-only">Variantes</legend>{p.variants.map((v,i)=>{
      const change=(update:Partial<Variant>)=>set({...p,variants:p.variants.map((old,j)=>i===j?{...old,...update}:old)})
      return <div className="admin-variant panel" key={i}><div className="admin-variant-heading"><h3>Variação {i+1} {v.sku?'· '+v.sku:''}</h3><span className="admin-tag">{v.metal}</span></div><div className="form-grid">
        <label>Identificador<input required value={v.id} onChange={e=>change({id:e.target.value})}/></label><label>SKU<input required value={v.sku} onChange={e=>change({sku:e.target.value})}/></label>
        <label>Metal<select value={v.metal} onChange={e=>change({metal:e.target.value})}>{[...metals,'A confirmar'].map(m=><option key={m}>{m}</option>)}</select></label><label>Acabamento<input value={v.finish} onChange={e=>change({finish:e.target.value})}/></label>
        {([['width','Largura (mm)',.1],['price','Preço (R$)',.01],['days','Produção (dias úteis)',1],['stock','Estoque (vazio = encomenda)',1],['engraving','Gravação (R$, vazio = indisponível)',.01]] as const).map(([key,label,step])=><label key={key}>{label}<input type="number" min={0} step={step} value={v[key]==null?'':key==='price'||key==='engraving'?v[key]!/100:v[key]} onChange={e=>change({[key]:e.target.value===''?(key==='stock'?null:key==='price'?0:undefined):key==='price'||key==='engraving'?Math.round(Number(e.target.value)*100):Number(e.target.value)})}/></label>)}
        <label>Cor do ouro<input value={v.color??''} onChange={e=>change({color:e.target.value||undefined})}/></label>
        <label>Pedras<input value={v.stones??''} onChange={e=>change({stones:e.target.value})}/></label>
        <label>Aros separados por vírgula<input defaultValue={v.aros.join(',')} onChange={e=>change({aros:e.target.value.split(',').filter(x=>x.trim()).map(Number)})}/></label>
        <button type="button" className="text-link" onClick={()=>set({...p,variants:p.variants.filter((_,j)=>j!==i)})}>Remover variante</button></div></div>
    })}<button type="button" className="btn light" onClick={()=>set({...p,variants:[...p.variants,{...emptyVariant,metal:p.collection}]})}>+ Adicionar variante</button></fieldset></section>
    <div className="admin-save-bar">{error&&<p className="error" role="alert">{error}</p>}<span>Revise as informações antes de salvar.</span><button className="btn" disabled={busy||uploaded}>{busy?'Salvando…':uploaded?'Enviando imagem…':'Salvar produto'}</button></div></form>
}
function SettingsForm({settings,busy,save}:{settings:Settings,busy:boolean,save:(s:Settings)=>Promise<boolean>}){
  const [value,setValue]=useState(settings)
  const [error,setError]=useState('')
  const [note,setNote]=useState('')
  const [active,setActive]=useState('geral')
  const sections=[['geral','Dados da loja'],['entrega','Entrega e retirada'],['faq','Perguntas frequentes'],['aros','Tabela de medidas'],['politicas','Políticas da loja']]
  function update<K extends keyof Settings>(key:K,next:Settings[K]){setValue(v=>({...v,[key]:next}));setNote('')}
  function remove<K extends 'zones'|'faq'|'aroGuide'>(key:K,index:number){
    setValue(v=>({...v,[key]:v[key].filter((_,i)=>i!==index)}));setNote('')
  }
  function changeZone(i:number,patch:Partial<Settings['zones'][number]>){update('zones',value.zones.map((z,j)=>i===j?{...z,...patch}:z))}
  function changeFaq(i:number,field:0|1,text:string){update('faq',value.faq.map((f,j):[string,string]=>j===i?(field===0?[text,f[1]]:[f[0],text]):f))}
  function changeAro(i:number,patch:Partial<Settings['aroGuide'][number]>){update('aroGuide',value.aroGuide.map((r,j)=>i===j?{...r,...patch}:r))}
  async function submit(e:FormEvent){
    e.preventDefault();setError('');setNote('')
    try{
      if(value.zones.some(z=>!z.name.trim())){setActive('entrega');throw new Error('Informe o nome de cada faixa de entrega.')}
      if(value.faq.some(([q,a])=>!q.trim()||!a.trim())){setActive('faq');throw new Error('Preencha a pergunta e a resposta de cada item.')}
      if(new Set(value.aroGuide.map(a=>a.size)).size!==value.aroGuide.length){setActive('aros');throw new Error('Não repita o mesmo número de aro.')}
      const result=settingsSchema.safeParse(value)
      if(!result.success){const issue=result.error.issues[0];const field=String(issue.path[0]??'');setActive(field==='zones'||field==='pickup'||field==='pickupInfo'||field==='shippingAuthorization'?'entrega':field==='faq'?'faq':field==='aroGuide'?'aros':field==='policies'?'politicas':'geral');throw new Error('Confira os dados de '+(({zones:'faixas de entrega',faq:'perguntas frequentes',aroGuide:'tabela de medidas',policies:'políticas',shippingAuthorization:'autorização de transporte',whatsapp:'WhatsApp',email:'e-mail',instagram:'Instagram'} as Record<string,string>)[field]??field)+'. '+issue.message)}
      if(await save(result.data))setNote('Configurações salvas com sucesso.')
    }catch(e){setError(detail(e))}
  }
  return <form className="admin-settings" onSubmit={submit} noValidate>
    <nav className="admin-settings-tabs" aria-label="Seções de configurações">{sections.map(([key,label])=><button key={key} type="button" aria-pressed={active===key} onClick={()=>setActive(key)}>{label}</button>)}</nav>
    {active==='geral'&&<section className="panel"><div className="admin-section-title"><h2>Dados e identidade da loja</h2><p>Atualize as informações de contato e as imagens da vitrine.</p></div><div className="form-grid">
      {([['business','Dados empresariais'],['hours','Horário de atendimento'],['whatsapp','WhatsApp com 55 e DDD'],['email','E-mail'],['instagram','Instagram'],['heroTitle','Título da abertura'],['hero','Imagem principal (URL)'],['heroMobile','Imagem mobile (URL)']] as const).map(([k,label])=><label key={k}>{label}<input value={value[k]??''} onChange={e=>update(k,e.target.value)}/></label>)}
    </div></section>}
    {active==='entrega'&&<>
      <section className="panel"><div className="admin-section-title"><h2>Melhor Envio e retirada</h2><p>Configure as regras de entrega e as opções de recebimento.</p></div><div className="form-grid">
      <label className="span-all">Autorização de transporte de joias — Total Express<input value={value.shippingAuthorization??''} maxLength={160} placeholder="Protocolo/contrato de autorização e cobertura" onChange={e=>update('shippingAuthorization',e.target.value)}/><small>Preencha somente após confirmar por escrito o aceite das joias e o seguro integral. Vazio bloqueia a cotação online.</small></label>
      <label className="check span-all"><input type="checkbox" checked={value.pickup} onChange={e=>update('pickup',e.target.checked)}/>Habilitar retirada na loja</label>
      {value.pickup&&<label className="span-all">Instruções para retirada<textarea maxLength={400} value={value.pickupInfo??''} onChange={e=>update('pickupInfo',e.target.value)} placeholder="Endereço, horário e instruções para o cliente"/></label>}
      </div></section>
      <section className="panel"><div className="admin-settings-heading"><div className="admin-section-title"><h2>Faixas de entrega manual</h2><p>Regras de CEP armazenadas para modalidades manuais. O checkout integrado usa as cotações reais do Melhor Envio.</p></div><button type="button" className="btn light" disabled={value.zones.length>=200} onClick={()=>update('zones',[...value.zones,{name:'',from:'',to:'',price:0,days:0}])}>+ Adicionar faixa</button></div>
      {!value.zones.length&&<div className="admin-settings-empty">Nenhuma faixa de entrega manual cadastrada.</div>}
      {value.zones.map((z,i)=><div className="admin-settings-item" key={i}><div className="admin-settings-item-head"><strong>{z.name||'Nova faixa '+(i+1)}</strong><button type="button" className="admin-remove" onClick={()=>remove('zones',i)}>Remover</button></div><div className="form-grid"><label className="span-all">Nome da região<input maxLength={100} value={z.name} placeholder="Ex.: Curitiba e região" onChange={e=>changeZone(i,{name:e.target.value})}/></label><label>CEP inicial<input inputMode="numeric" maxLength={9} value={z.from} placeholder="80000000" onChange={e=>changeZone(i,{from:e.target.value.replace(/[^0-9]/g,'').slice(0,8)})}/></label><label>CEP final<input inputMode="numeric" maxLength={9} value={z.to} placeholder="82999999" onChange={e=>changeZone(i,{to:e.target.value.replace(/[^0-9]/g,'').slice(0,8)})}/></label><label>Valor do frete (R$)<input type="number" min="0" max="50000" step="0.01" value={z.price/100} onChange={e=>changeZone(i,{price:Math.round(Number(e.target.value)*100)})}/></label><label>Prazo (dias úteis)<input type="number" min="0" max="365" step="1" value={z.days} onChange={e=>changeZone(i,{days:Number(e.target.value)})}/></label></div></div>)}
      </section></>}
    {active==='faq'&&<section className="panel"><div className="admin-settings-heading"><div className="admin-section-title"><h2>Perguntas frequentes</h2><p>Edite as dúvidas e respostas exibidas aos clientes.</p></div><button type="button" className="btn light" disabled={value.faq.length>=50} onClick={()=>update('faq',[...value.faq,['','']])}>+ Adicionar pergunta</button></div>
      {!value.faq.length&&<div className="admin-settings-empty">Nenhuma pergunta cadastrada.</div>}
      {value.faq.map(([q,a],i)=><div key={i} className="admin-settings-item"><div className="admin-settings-item-head"><strong>Pergunta {i+1}</strong><button type="button" className="admin-remove" onClick={()=>remove('faq',i)}>Remover</button></div><div className="form-grid"><label className="span-all">Pergunta<input maxLength={200} value={q} placeholder="Digite a pergunta" onChange={e=>changeFaq(i,0,e.target.value)}/></label><label className="span-all">Resposta<textarea maxLength={2200} value={a} placeholder="Digite a resposta" onChange={e=>changeFaq(i,1,e.target.value)}/></label></div></div>)}
    </section>}
    {active==='aros'&&<section className="panel"><div className="admin-settings-heading"><div className="admin-section-title"><h2>Tabela de medidas</h2><p>Cadastre os números de aro e seus diâmetros internos em milímetros.</p></div><button type="button" className="btn light" disabled={value.aroGuide.length>=80} onClick={()=>{const next=Array.from({length:80},(_,i)=>i+1).find(n=>!value.aroGuide.some(a=>a.size===n));if(next)update('aroGuide',[...value.aroGuide,{size:next,diameter:0}])}}>+ Adicionar medida</button></div>
      {!value.aroGuide.length?<div className="admin-settings-empty">Nenhuma medida cadastrada.</div>:<div className="admin-measure-list">{value.aroGuide.map((r,i)=><div className="admin-measure-row" key={i}><label>Número do aro<input type="number" min={1} max={80} step={1} value={r.size||''} onChange={e=>changeAro(i,{size:Number(e.target.value)})}/></label><label>Diâmetro interno (mm)<input type="number" min={1} max={80} step="0.01" value={r.diameter||''} onChange={e=>changeAro(i,{diameter:Number(e.target.value)})}/></label><button type="button" className="admin-remove" onClick={()=>remove('aroGuide',i)}>Remover</button></div>)}</div>}
    </section>}
    {active==='politicas'&&<section className="panel"><div className="admin-section-title"><h2>Políticas da loja</h2><p>Edite cada texto separadamente. Apenas políticas com conteúdo ficam visíveis no rodapé.</p></div>
      {([['privacidade','Política de privacidade'],['compra','Condições de compra'],['entrega','Política de entrega'],['trocas','Trocas e devoluções'],['garantia','Política de garantia']] as const).map(([k,label])=><details className="admin-policy-editor" key={k}><summary><strong>{label}</strong><span className={'admin-status '+(value.policies[k]?.trim()?'published':'draft')}>{value.policies[k]?.trim()?'Preenchida':'Não cadastrada'}</span></summary><label>Texto da política<textarea rows={10} maxLength={18000} value={value.policies[k]??''} placeholder="Digite ou cole o texto aprovado da política." onChange={e=>update('policies',{...value.policies,[k]:e.target.value})}/></label><small>{(value.policies[k]??'').length.toLocaleString('pt-BR')} / 18.000 caracteres</small></details>)}
    </section>}
    <div className="admin-save-bar">{error&&<p className="error" role="alert">{error}</p>}{note&&<p className="admin-settings-success" role="status">{note}</p>}<span>As alterações de todas as seções são salvas juntas.</span><button className="btn" disabled={busy}>{busy?'Salvando…':'Salvar configurações'}</button></div>
  </form>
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
