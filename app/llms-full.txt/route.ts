import {loadBoot} from '../../lib/server'
import {siteBase,guides,guidePath} from '../../lib/seo-content'
import {activeCategories,articlePath} from '../../lib/seo-advanced'
export const dynamic='force-dynamic'
export async function GET(){
 if(process.env.BRIDGES_MODE!=='production')return new Response('Not found',{status:404})
 try{const b=await loadBoot();const docs=['# Bridges Alianças','Joalheria em Curitiba, PR, Brasil. Endereço oficial: Alameda Doutor Muricy, 650, CJ 0032, Centro, Curitiba, PR, CEP 80020-040. Consulte o atendimento antes de visitar.',siteBase,'## Categorias',...activeCategories(b.products).map(c=>'## '+c.title+'\n'+siteBase+c.path+'\n'+c.description+'\n'+c.body),'## Guias',...guides.map(g=>'## '+g.title+'\n'+siteBase+guidePath(g.slug)+'\n'+g.sections.map(([h,t])=>h+'\n'+t).join('\n\n')),'## Blog',...(b.articles??[]).map(a=>'## '+a.title+'\n'+siteBase+articlePath(a)+'\n'+a.body),'## Políticas comerciais',...Object.entries(b.settings.policies).filter(([,v])=>v.trim()).map(([k,v])=>siteBase+'/politicas/'+k+'\n'+v),'## Catálogo',...b.products.map(p=>p.name+'\n'+siteBase+'/produto/'+p.slug+'\n'+p.description),'Preços e disponibilidade devem ser confirmados nas páginas dos produtos.'].join('\n\n');return new Response(docs,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=300'}})}catch{return new Response('Temporariamente indisponível',{status:503})}
}
