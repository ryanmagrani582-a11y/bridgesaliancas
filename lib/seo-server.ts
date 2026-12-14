import {z} from 'zod'
import {catalog,db,databaseConfigured} from './server'
import {siteBase} from './seo-content'
import {buildCatalogAudit,publicArticle} from './seo-advanced'
import type {Article,SeoOverride,SeoDocument} from './seo-advanced'
const text=(max:number)=>z.string().trim().max(max)
const slug=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100)
const path=z.string().regex(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/).max(210)
const media=z.union([z.literal(''),z.string().regex(/^\/(?!\/)[a-zA-Z0-9_./-]+$/).refine(s=>!s.includes('..')),z.url({protocol:/^https$/})])
const article=z.object({slug,title:text(150).min(4),description:text(320).min(20),body:text(30000).min(80),cover:media,author:text(100).min(2),category:text(80).min(2),published:z.boolean(),publishedAt:z.iso.datetime({offset:true}).optional(),related:z.array(slug).max(12)})
const override=z.object({path,title:text(110),description:text(300),keyword:text(100),image:media,index:z.boolean()})
const geo=z.object({question:text(500).min(3),platform:text(80).min(1),model:text(100),observedAt:z.iso.date(),presence:z.enum(['sim','não','incerto']),competitors:text(500),citedUrl:z.union([z.literal(''),z.url({protocol:/^https$/})]),evidence:text(4000),notes:text(2000)})
export const writeSchema=z.discriminatedUnion('kind',[z.object({kind:z.literal('article'),data:article}),z.object({kind:z.literal('override'),data:override}),z.object({kind:z.literal('geo'),data:geo})])
export async function publicSeo(){
 if(!databaseConfigured())return {articles:[] as Article[],seoOverrides:[] as SeoOverride[]}
 const rows=await db<SeoDocument[]>('bridges_seo_documents?select=kind,id,data,created_at,updated_at&kind=in.(article,override)&order=updated_at.desc&limit=500')
 return {articles:rows.filter(r=>r.kind==='article').map(r=>({...r.data as Article,updatedAt:r.updated_at})).filter(publicArticle),seoOverrides:rows.filter(r=>r.kind==='override').map(r=>r.data as SeoOverride)}
}
export async function adminSeo(){return db<SeoDocument[]>('bridges_seo_documents?select=*&order=updated_at.desc&limit=500')}
export async function saveSeo(raw:unknown){
 const parsed=writeSchema.parse(raw)
 const now=new Date().toISOString()
 let id:string,data=parsed.data
 if(parsed.kind==='article'){const a=parsed.data;id=a.slug;data={...a,publishedAt:a.published?(a.publishedAt??now):a.publishedAt}}
 else if(parsed.kind==='override')id=parsed.data.path
 else id=crypto.randomUUID()
 await db('bridges_seo_documents?on_conflict=kind,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({kind:parsed.kind,id,data,updated_at:now})})
 return {ok:true}
}
export async function auditSeo(){
 const result=buildCatalogAudit(await catalog())
 const urls=['/','/robots.txt','/sitemap.xml','/google-merchant.xml','/llms.txt','/guias','/blog']
 const checks=await Promise.all(urls.map(async path=>{
  try{const r=await fetch(siteBase+path,{cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(7000)});const body=await r.text();const ok=r.ok&&(path==='/robots.txt'?body.includes(siteBase+'/sitemap.xml'):path.endsWith('.xml')?body.includes('<?xml'):path==='/llms.txt'?body.includes('# Bridges'):body.includes('<title>')&&body.includes('rel="canonical"'));return {name:path,ok,detail:'HTTP '+r.status+(ok?' · conteúdo encontrado':' · revisar conteúdo')}}
  catch{return {name:path,ok:false,detail:'Falha de consulta HTTP'}}
 }))
 result.checks.push(...checks)
 await db('bridges_seo_documents',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({kind:'audit',id:crypto.randomUUID(),data:result})})
 return result
}
