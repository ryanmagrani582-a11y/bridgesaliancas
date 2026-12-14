import type {MetadataRoute} from 'next'
import {siteBase,privatePaths} from '../lib/seo-content'
export const dynamic='force-dynamic'
export default function robots():MetadataRoute.Robots {
 if(process.env.BRIDGES_MODE!=='production')return {rules:{userAgent:'*',disallow:'/'}}
 return {rules:[{userAgent:'*',allow:'/',disallow:privatePaths},{userAgent:['Googlebot','Googlebot-Image','Storebot-Google','Bingbot','OAI-SearchBot','ChatGPT-User','PerplexityBot','Applebot'],allow:'/',disallow:privatePaths}],sitemap:siteBase+'/sitemap.xml'}
}
