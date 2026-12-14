import type {MetadataRoute} from 'next'
import {loadBoot} from '../lib/server'
import {metals,slugify} from '../lib/shop'
import {merchantImage} from '../lib/merchant'
import {siteBase,guides,guidePath} from '../lib/seo-content'
import {activeCategories,categoryProducts,articlePath} from '../lib/seo-advanced'
export const dynamic='force-dynamic'
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(process.env.BRIDGES_MODE!=='production')return []
 const boot=await loadBoot()
 if(boot.demo||boot.local)return []
 const entries:MetadataRoute.Sitemap=[]
 for(const c of activeCategories(boot.products)){const count=categoryProducts(c,boot.products).length;for(let i=1;i<=Math.ceil(count/24);i++)entries.push({url:siteBase+c.path+(i>1?'?pagina='+i:'')})}
 const groups=['/aliancas',...metals.filter(m=>boot.products.some(p=>p.collection===m)).map(m=>'/aliancas/'+slugify(m))]
 for(const path of groups){const collection=metals.find(m=>'/aliancas/'+slugify(m)===path);const count=boot.products.filter(p=>!collection||p.collection===collection).length;for(let i=1;i<=Math.max(1,Math.ceil(count/24));i++)entries.push({url:siteBase+path+(i>1?'?pagina='+i:'')})}
 const excluded=new Set(boot.seoOverrides?.filter(o=>!o.index).map(o=>o.path)??[])
 return ([{url:siteBase+'/'},...entries,...['/guia-de-aros','/sobre','/guias','/blog','/contato','/joalheria-em-curitiba',...guides.map(g=>guidePath(g.slug)),...Object.keys(boot.settings.policies).filter(k=>boot.settings.policies[k]?.trim()).map(k=>'/politicas/'+encodeURIComponent(k))].map(path=>({url:siteBase+path})),...(boot.articles??[]).map(a=>({url:siteBase+articlePath(a),lastModified:a.updatedAt??a.publishedAt})),...boot.products.filter(p=>p.published).map(p=>({url:siteBase+'/produto/'+encodeURIComponent(p.slug),images:[...new Set(p.images.map(merchantImage).filter((v):v is string=>!!v))]}))] as MetadataRoute.Sitemap).filter(e=>!excluded.has(new URL(e.url).pathname))
}
