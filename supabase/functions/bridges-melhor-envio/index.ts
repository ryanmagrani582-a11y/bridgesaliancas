import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const url=Deno.env.get("SUPABASE_URL")!;
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const token=(Deno.env.get("MELHOR_ENVIO_TOKEN")??"").trim().replace(/^Bearer\s+/i,"").trim();
const env=(Deno.env.get("MELHOR_ENVIO_ENV")||"production").trim().toLowerCase();
const base=env==="sandbox"?"https://sandbox.melhorenvio.com.br":"https://melhorenvio.com.br";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digits=(x:unknown)=>String(x??"").replace(/\D/g,"");
class Failure extends Error{constructor(message:string,public status=400){super(message)}}
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}
async function rest(path:string,method="GET",body?:unknown,prefer="return=representation"){
 const r=await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Failure("Não foi possível salvar ou consultar a expedição.",503);
 return r.status===204?null:await r.json();
}
async function admin(req:Request){
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))throw new Failure("Sessão necessária.",401);
 const r=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Failure("Sessão inválida.",401);
 const user=await r.json();
 if(!uuid.test(user.id))throw new Failure("Sessão inválida.",401);
 const [staff]=await rest("bridges_staff?select=role&user_id=eq."+user.id);
 if(staff?.role!=="administrador")throw new Failure("Apenas administradores podem operar etiquetas.",403);
}
async function me(path:string,method="GET",body?:unknown){
 if(!token)throw new Failure("Secret MELHOR_ENVIO_TOKEN não encontrada.",503);
 if(!["sandbox","production"].includes(env))throw new Failure("MELHOR_ENVIO_ENV deve ser production ou sandbox.",503);
 if(/[\s\x00-\x1f\x7f]/.test(token)||!/^[-A-Za-z0-9_.~+/=]+$/.test(token))throw new Failure("MELHOR_ENVIO_TOKEN contém caracteres inválidos. Cadastre apenas o token, sem aspas ou quebras de linha.",503);
 let target=new URL(base+"/api/v2/me/"+path);
 const allowed=env==="sandbox"?["sandbox.melhorenvio.com.br"]:["melhorenvio.com.br","www.melhorenvio.com.br"];
 for(let hop=0;hop<3;hop++){
  let r:Response;
  try{
   r=await fetch(target,{method,headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json","User-Agent":"Bridges Aliancas (bridgesaliancas@outlook.com)"},body:body===undefined?undefined:JSON.stringify(body),redirect:"manual",signal:AbortSignal.timeout(20000)});
  }catch(e){
   const msg=e instanceof Error?e.message.toLowerCase():"";
   const kind=/timed?\s*out|timeout|abort/.test(msg)?"timeout":/certificate|tls|ssl/.test(msg)?"tls":/dns|resolve|lookup/.test(msg)?"dns":/connection|connect|socket/.test(msg)?"connect":"network";
   console.error("melhor_envio_transport",method,path.split("?")[0],kind,e instanceof Error?e.name:"Error");
   throw new Failure("Não foi possível conectar ao Melhor Envio ("+kind+"). O token não foi validado.",503);
  }
  console.info("melhor_envio_http",method,path.split("?")[0],r.status);
  if([301,302,303,307,308].includes(r.status)){
   const location=r.headers.get("location");
   if(!location)throw new Failure("Melhor Envio retornou um redirecionamento sem destino.",502);
   const next=new URL(location,target);
   if(next.protocol!=="https:"||!allowed.includes(next.hostname)||next.username||next.password||next.port||!next.pathname.startsWith("/api/v2/me/")||method!=="GET")throw new Failure("Melhor Envio redirecionou a API (HTTP "+r.status+"). Confira se o token é do ambiente "+env+".",502);
   target=next;continue;
  }
  if(r.status===401)throw new Failure("Melhor Envio: token inválido, expirado ou de outro ambiente (HTTP 401).",401);
  if(r.status===403)throw new Failure("Melhor Envio: acesso recusado (HTTP 403). Confira as permissões do token ou bloqueio do provedor.",403);
  if(r.status===429)throw new Failure("Melhor Envio: limite de requisições atingido (HTTP 429).",429);
  if(!r.ok)throw new Failure("Melhor Envio retornou HTTP "+r.status+". Confira os dados, as permissões e o painel do provedor.",502);
  if(r.status===204)return null;
  if(!(r.headers.get("content-type")??"").toLowerCase().includes("json"))throw new Failure("Melhor Envio retornou uma página em vez de JSON. Verifique o ambiente e o acesso à API.",502);
  try{return await r.json()}catch{throw new Failure("Melhor Envio retornou JSON inválido.",502)}
 }
 throw new Failure("Melhor Envio retornou redirecionamentos repetidos.",502);
}
const positive=(v:unknown,max:number)=>typeof v==="number"&&Number.isFinite(v)&&v>0&&v<=max;
const totalExpress=(q:any)=>String(q?.company?.name??"").toLowerCase().replace(/[^a-z]/g,"").includes("totalexpress");
const cents=(v:unknown)=>Math.round(Number(v)*100);
function usable(q:any,value:number){
 return totalExpress(q)&&!q.error&&Number.isInteger(q.id)&&Number.isInteger(Number(q.custom_delivery_time??q.delivery_time))&&Number(q.custom_delivery_time??q.delivery_time)>=0&&Number.isFinite(cents(q.custom_price??q.price))&&cents(q.custom_price??q.price)>0&&q.packages?.length===1&&cents(q.packages[0].insurance_value)===cents(value);
}
async function quote(o:any,p:any){
 const value=o.items.reduce((s:number,i:any)=>s+i.subtotal,0)/100;
 if(!positive(value,5000000))throw new Failure("Valor do pedido inválido.");
 if(!positive(p?.weight,30)||!positive(p?.width,100)||!positive(p?.height,100)||!positive(p?.length,100))throw new Failure("Informe as dimensões reais em cm e o peso em kg.");
 const response=await me("shipment/calculate","POST",{from:{postal_code:"80020040"},to:{postal_code:digits(o.address.cep)},volumes:[{width:p.width,height:p.height,length:p.length,weight:p.weight,insurance:value}],options:{receipt:false,own_hand:false}});
 if(!Array.isArray(response))throw new Failure("Cotação não retornada.",502);
 return response.filter(q=>usable(q,value)).map(q=>({id:q.id,name:q.name,company:q.company.name,price:cents(q.custom_price??q.price),days:Number(q.custom_delivery_time??q.delivery_time),insurance:value,packages:q.packages}));
}
function safePrint(link:unknown){
 if(typeof link!=="string")throw new Failure("Link de impressão não retornado.",502);
 const u=new URL(link);
 if(u.protocol!=="https:"||!/(^|\.)melhorenvio\.com\.br$/.test(u.hostname)||u.username||u.password)throw new Failure("Link de impressão inválido.",502);
 return u.href;
}
Deno.serve(async(req)=>{
 try{
  if(req.method!=="POST")return reply({error:"Método inválido."},405);
  const raw=await req.text();if(raw.length>16000)throw new Failure("Solicitação muito grande.");
  let b:any;try{b=JSON.parse(raw)}catch{throw new Failure("Dados inválidos.")}
  if(b?.action==="public_quote"){
   if(!uuid.test(b.quote_id))throw new Failure("Cotação inválida.");
   const path="bridges_shipping_quotes?id=eq."+b.quote_id;
   const [q]=await rest(path);
   if(!q||Date.parse(q.expires_at)<=Date.now()||q.used_order)throw new Failure("Cotação expirada.",409);
   const [settings]=await rest("bridges_settings?select=data&id=eq.true");
   if(!settings?.data?.shippingAuthorization||q.approval_ref!==settings.data.shippingAuthorization)throw new Failure("Entrega de joias ainda não habilitada.",409);
   const [locked]=await rest(path+"&state=eq.new","PATCH",{state:"calculating"});
   if(!locked)throw new Failure("Cotação já utilizada. Solicite outra.",409);
   try{
    const rates=await quote({items:[{subtotal:q.subtotal}],address:{cep:q.cep}},q.package);
    await rest(path+"&state=eq.calculating","PATCH",{state:"ready",rates});
    return reply({quote_id:q.id,expires_at:q.expires_at,rates:rates.map(({packages,...r}:any)=>r)});
   }catch(e){await rest(path,"PATCH",{state:"failed"}).catch(()=>{});throw e}
  }
  if(b?.action==="public_tracking"){
   if(!uuid.test(b.order_token))throw new Failure("Pedido inválido.");
   const [o]=await rest("bridges_orders?select=id&token=eq."+b.order_token);
   if(!o)throw new Failure("Pedido não encontrado.",404);
   const path="bridges_shipments?order_id=eq."+o.id;
   const [row]=await rest(path);
   if(!row?.provider_id)return reply({tracking:null,provider_status:null});
   let result=row;
   if(row.stage==="generated"&&Date.now()-Date.parse(row.updated_at)>120000){
    const [locked]=await rest(path+"&updated_at=eq."+encodeURIComponent(row.updated_at),"PATCH",{updated_at:new Date().toISOString()});
    if(locked)try{const actual=await me("orders/"+row.provider_id);const [updated]=await rest(path,"PATCH",{provider_status:String(actual.status??""),tracking:String(actual.tracking??actual.tracking_code??"")||null,updated_at:new Date().toISOString()});result=updated??row}catch{}
   }
   return reply({tracking:result.tracking??null,provider_status:result.provider_status??null});
  }
  await admin(req);
  if(b.action==="connection"){
   await me("orders");
   return reply({connected:true,environment:env});
  }
  if(!uuid.test(b.order_id))throw new Failure("Pedido inválido.");
  const [o]=await rest("bridges_orders?select=id,code,payment,status,payment_review,address,customer,items,total,shipping,shipping_details&id=eq."+b.order_id);
  if(!o)throw new Failure("Pedido não encontrado.",404);
  const path="bridges_shipments?order_id=eq."+o.id;
  const [row]=await rest(path);
  if(b.action==="state")return reply({shipment:row??null});
  if(o.address?.method!=="entrega"||digits(o.address.cep).length!==8)throw new Failure("Pedido sem endereço de entrega válido.");
  if(b.action==="quote"){
   if(row&&row.stage!=="draft"&&row.stage!=="cancelled")throw new Failure("Já existe expedição vinculada ao pedido.",409);
   const quotes=await quote(o,b.package);
   return reply({quotes:o.shipping_details?quotes.filter((q:any)=>q.id===o.shipping_details.id):quotes});
  }
  if(b.action==="refresh"&&row?.provider_id){
   const data=await me("orders/"+row.provider_id);
   const status=String(data.status??"").toLowerCase();const patch={provider_status:status,tracking:String(data.tracking??data.tracking_code??"")||null,updated_at:new Date().toISOString(),...(["cancelled","canceled"].includes(status)?{stage:"cancelled",error:null}:{})};
   const [updated]=await rest(path,"PATCH",patch);return reply({shipment:updated});
  }
  if(b.action==="print"&&row?.provider_id&&row.stage==="generated"){
   const data=await me("shipment/print","POST",{mode:"private",orders:[row.provider_id]});
   return reply({url:safePrint(data.url)});
  }
  if(b.action==="cancel"&&row?.provider_id){
   if(!["cart","bought","generated"].includes(row.stage)||b.confirm!==true||typeof b.reason!=="string"||b.reason.trim().length<5||b.reason.length>250)throw new Failure("Informe um motivo de cancelamento válido.");
   const id=row.provider_id;
   const can=await me("shipment/cancellable","POST",{orders:[id]});
   const value=can?.[id]??(Array.isArray(can)?can.find((x:any)=>x.id===id):null);
   if(!(value===true||value?.cancellable===true||value?.cancelable===true))throw new Failure("O Melhor Envio não confirmou que a etiqueta pode ser cancelada.",409);
   const [locked]=await rest(path+"&stage=eq."+row.stage,"PATCH",{stage:"cancel_pending",error:null,updated_at:new Date().toISOString()});
   if(!locked)throw new Failure("Operação já iniciada.",409);
   try{
    await me("shipment/cancel","POST",{order:{id,reason_id:2,description:b.reason.trim()}});
    const data=await me("orders/"+id),status=String(data.status??"").toLowerCase();
    const cancelled=["cancelled","canceled"].includes(status);
    const [saved]=await rest(path+"&stage=eq.cancel_pending","PATCH",{stage:cancelled?"cancelled":"cancel_pending",provider_status:status,error:cancelled?null:"Cancelamento solicitado; aguarde confirmação do Melhor Envio.",updated_at:new Date().toISOString()});
    return reply({shipment:saved});
   }catch(e){await rest(path,"PATCH",{error:"Cancelamento não confirmado; consulte o provedor.",updated_at:new Date().toISOString()}).catch(()=>{});throw e}
  }
  if(b.action==="reconcile"&&row?.stage==="cancel_pending"&&row.provider_id){
   const data=await me("orders/"+row.provider_id),status=String(data.status??"").toLowerCase(),cancelled=["cancelled","canceled"].includes(status);
   const [saved]=await rest(path+"&stage=eq.cancel_pending","PATCH",{stage:cancelled?"cancelled":"cancel_pending",provider_status:status,error:cancelled?null:row.error,updated_at:new Date().toISOString()});return reply({shipment:saved});
  }
  if(o.payment!=="approved"||o.status==="Cancelado"||o.payment_review)throw new Failure("A expedição exige pagamento aprovado, pedido ativo e nenhuma pendência financeira.",409);
  if(b.action==="cart"){
   if(row)throw new Failure("Já existe uma operação para este pedido. Não repita a inserção. Para uma etiqueta substituta, contate o suporte.",409);
   if(b.authorized!==true||typeof b.authorization_reference!=="string"||b.authorization_reference.trim().length<5||b.authorization_reference.length>160)throw new Failure("Informe a autorização prévia da Total Express e confirme a cobertura integral de joias.");
   const cpf=digits(b.cpf),phone=digits(b.phone),invoice=digits(b.invoice);
   if(cpf.length!==11||![10,11].includes(phone.length)||invoice.length!==44)throw new Failure("CPF, telefone e chave NF-e (44 dígitos) são obrigatórios.");
   const a=o.address,c=o.customer;
   if(!c?.name||!c.email||!a.street||!a.number||!a.district||!a.city||!a.state)throw new Failure("Endereço ou cliente incompleto.");
   const quotes=await quote(o,b.package);
   const q=quotes.find((x:any)=>x.id===b.service&&x.price===b.price&&(!o.shipping_details||x.id===o.shipping_details.id));
   if(!q)throw new Failure("Serviço autorizado indisponível, seguro insuficiente ou valor alterado. Faça nova cotação.",409);
   const pack=q.packages[0];
   const volume={height:Number(pack.dimensions.height),width:Number(pack.dimensions.width),length:Number(pack.dimensions.length),weight:Number(pack.weight)};
   if(Object.values(volume).some(x=>!Number.isFinite(x)||x<=0))throw new Failure("Dimensões retornadas inválidas.",502);
   await rest("bridges_shipments","POST",{order_id:o.id,stage:"cart_pending",quote:{id:q.id,name:q.name,company:q.company,price:q.price,days:q.days,insurance:q.insurance,authorization_reference:b.authorization_reference.trim()},package:volume});
   try{
    const data=await me("cart","POST",{service:q.id,from:{name:"Bridges Joias Ltda",email:"bridgesaliancas@outlook.com",phone:"41999318311",company_document:"27798841000142",state_register:"9128093742",address:"Alameda Doutor Muricy",number:"650",complement:"CJ 0032 - Cond. Augusta Ed.",district:"Centro",city:"Curitiba",postal_code:"80020040",state_abbr:"PR"},to:{name:c.name,email:c.email,phone,document:cpf,address:a.street,number:a.number,district:a.district,city:a.city,postal_code:digits(a.cep),state_abbr:a.state,complement:a.complement??"",country_id:"BR"},products:o.items.map((i:any)=>({name:i.name,quantity:i.qty,unitary_value:i.unit/100})),volumes:[volume],options:{insurance_value:q.insurance,invoice:{key:invoice},receipt:false,own_hand:false,reverse:false,platform:"Bridges Aliancas",tags:[{tag:o.code,url:null}]}});
    if(!uuid.test(data.id))throw new Failure("Identificador da etiqueta não retornado.",502);
    const [saved]=await rest(path+"&stage=eq.cart_pending","PATCH",{stage:"cart",provider_id:data.id,updated_at:new Date().toISOString()});
    return reply({shipment:saved});
   }catch(e){
    await rest(path,"PATCH",{error:"Inserção não confirmada. Confira o carrinho do Melhor Envio antes de repetir.",updated_at:new Date().toISOString()}).catch(()=>{});
    throw e;
   }
  }
  if(!row?.provider_id||!uuid.test(row.provider_id))throw new Failure("Etiqueta ainda não cadastrada.",409);
  const id=row.provider_id;
  if(b.action==="buy"||b.action==="generate"){
   const buy=b.action==="buy",expected=buy?"cart":"bought",pending=buy?"buy_pending":"generate_pending",next=buy?"bought":"generated";
   if(row.stage!==expected)throw new Failure("Etapa inválida ou operação já solicitada. Consulte o Melhor Envio.",409);
   if(b.confirm!==true)throw new Failure("Confirme a operação.");
   const [locked]=await rest(path+"&stage=eq."+expected,"PATCH",{stage:pending,error:null,updated_at:new Date().toISOString()});
   if(!locked)throw new Failure("Operação já iniciada.",409);
   try{
    await me("shipment/"+(buy?"checkout":"generate"),"POST",{orders:[id]});
    const actual=await me("orders/"+id);
    const status=String(actual.status??"").toLowerCase();
    const verified=buy?["paid","released","generated","posted","delivered"].includes(status):Boolean(actual.generated_at)||["generated","posted","delivered"].includes(status);
    const [saved]=await rest(path+"&stage=eq."+pending,"PATCH",{stage:verified?next:pending,provider_status:status,tracking:String(actual.tracking??"")||null,error:verified?null:"Operação enviada; consulte o status no Melhor Envio antes de avançar.",updated_at:new Date().toISOString()});
    return reply({shipment:saved});
   }catch(e){
    await rest(path,"PATCH",{error:"Operação não confirmada. Consulte o provedor para evitar cobranças duplicadas.",updated_at:new Date().toISOString()}).catch(()=>{});
    throw e;
   }
  }
  if(b.action==="reconcile"&&["buy_pending","generate_pending"].includes(row.stage)){
   const actual=await me("orders/"+id),status=String(actual.status??"").toLowerCase();
   const next=(Boolean(actual.generated_at)||["generated","posted","delivered"].includes(status))?"generated":row.stage==="buy_pending"&&["paid","released"].includes(status)?"bought":row.stage;
   const [saved]=await rest(path+"&stage=eq."+row.stage,"PATCH",{stage:next,provider_status:status,tracking:String(actual.tracking??"")||null,error:next===row.stage?row.error:null,updated_at:new Date().toISOString()});return reply({shipment:saved});
  }
  throw new Failure("Ação indisponível.",404);
 }catch(e){if(!(e instanceof Failure))console.error("bridges_shipping_unexpected",e instanceof Error?e.name:"Error");return reply({error:e instanceof Failure?e.message:"Falha interna na expedição. Consulte os logs da função antes de repetir operações."},e instanceof Failure?e.status:503)}
});
