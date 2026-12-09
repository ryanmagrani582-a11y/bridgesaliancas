import type {MetadataRoute} from 'next'
export const dynamic='force-dynamic'
export default function robots():MetadataRoute.Robots {
  return process.env.BRIDGES_MODE==='production'
    ?{rules:{userAgent:'*',allow:'/',disallow:['/admin','/api','/sacola','/checkout','/acompanhar']},sitemap:(process.env.BRIDGES_URL||'https://bridgesaliancas.com.br')+'/sitemap.xml'}
    :{rules:{userAgent:'*',disallow:'/'}}
}
