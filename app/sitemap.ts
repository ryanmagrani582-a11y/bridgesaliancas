import type {MetadataRoute} from 'next'
import {loadBoot} from '../lib/server'
import {metals,slugify} from '../lib/shop'
export const dynamic='force-dynamic'
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=(process.env.BRIDGES_URL||'https://bridgesaliancas.com.br').replace(/\/$/,'')
  const boot=await loadBoot()
  if(boot.demo)return []
  return ['/','/aliancas','/guia-de-aros','/sobre','/sob-medida',
    ...metals.filter(m=>boot.products.some(p=>p.collection===m)).map(m=>'/aliancas/'+slugify(m)),
    ...boot.products.map(p=>'/produto/'+p.slug),...Object.keys(boot.settings.policies).map(p=>'/politicas/'+p)].map(path=>({url:base+path}))
}
