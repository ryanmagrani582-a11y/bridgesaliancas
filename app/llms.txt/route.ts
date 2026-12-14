import {loadBoot} from '../../lib/server'
import {siteBase,guides,guidePath} from '../../lib/seo-content'
import {activeCategories,articlePath} from '../../lib/seo-advanced'
export const dynamic='force-dynamic'
export async function GET(){
 if(process.env.BRIDGES_MODE!=='production')return new Response('Not found',{status:404})
 try{const boot=await loadBoot();const clean=(s:string)=>s.replace(/[\r\n\[\]]/g,' ').trim();const text=['# Bridges Alianças','> Joalheria em Curitiba, PR, Brasil. Catálogo de alianças personalizáveis, medidas, cores de ouro e informações de compra.','', '## Informações oficiais','- [Loja]('+siteBase+'/)','- [Catálogo]('+siteBase+'/aliancas)','- [Sobre a Bridges]('+siteBase+'/sobre)','- [Guia de aros]('+siteBase+'/guia-de-aros)','- [Sitemap]('+siteBase+'/sitemap.xml)','', '## Guias',...guides.map(g=>'- ['+g.title+']('+siteBase+guidePath(g.slug)+')'),'','## Categorias',...activeCategories(boot.products).map(c=>'- ['+c.title+']('+siteBase+c.path+')'),'','## Blog',...((boot.articles??[]).map(a=>'- ['+clean(a.title)+']('+siteBase+articlePath(a)+')')),'','## Catálogo publicado',...boot.products.map(p=>'- ['+clean(p.name)+']('+siteBase+'/produto/'+encodeURIComponent(p.slug)+')'),'','Os preços e a disponibilidade devem ser confirmados na página de cada produto.'].join('\n');return new Response(text,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=0, s-maxage=300'}})}catch{return new Response('Temporariamente indisponível',{status:503})}
}
