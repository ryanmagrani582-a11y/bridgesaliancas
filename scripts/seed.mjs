import {writeFile} from 'node:fs/promises'
import {shop} from './fixtures.mjs'
const q=x=>"'"+JSON.stringify(x).replaceAll("'","''")+"'::jsonb"
const products=shop.demoProducts.map(p=>"('"+p.slug+"',"+q(p)+",true)").join(',\n')
await writeFile('supabase/seed-demo.sql','-- Apenas para um banco de teste dedicado.\ninsert into public.bridges_products(slug,data,published) values\n'+products+'\non conflict(slug) do nothing;\ninsert into public.bridges_settings(id,data) values(true,'+q(shop.demoSettings)+') on conflict(id) do nothing;\n')
