import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {shop} from './fixtures.mjs'

const {demoProducts,demoSettings,evaluate,delivery,norm}=shop
const cartLine=(extra={})=>({key:randomUUID(),slug:'elo-classico',variant:'elo-3',sizes:[16,22],inscriptions:['Sempre','18.10.2026'],qty:1,...extra})
const line=cartLine()
const [preview]=evaluate(demoProducts,[line])
assert.equal(preview.subtotal,196000)
assert.deepEqual(preview.sizes,[16,22])
assert.throws(()=>evaluate(demoProducts,[cartLine({sizes:[16,80]})]),/aros/)
assert.throws(()=>evaluate(demoProducts,[cartLine({inscriptions:['<script>','']})]),/gravações/)
assert.equal(delivery(demoSettings,'80000-000',false)?.price,2500)
assert.equal(delivery(demoSettings,'25815-112',false),undefined)
assert.equal(norm('Alianças'),'aliancas')

const db=await PGlite.create()
try{
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);')
  for(const file of await readdir('supabase/migrations'))await db.exec(await readFile('supabase/migrations/'+file,'utf8'))
  await db.exec(await readFile('supabase/seed-demo.sql','utf8'))
  const customer={name:'Pessoa de Teste',email:'teste@example.com'}
  const address={method:'entrega',cep:'80000000',street:'Rua Teste',number:'1',city:'Curitiba',district:'Centro',state:'PR',complement:''}
  const checkout=async (request,lines,where=address)=>(await db.query('select * from bridges_checkout($1,$2,$3,$4)',[request,customer,where,JSON.stringify(lines)])).rows[0]
  const confirm=async (name,order,status,amount=order.total)=>(await db.query('select * from bridges_payment($1,$2,$3,$4)',[name,order.id,status,amount])).rows[0]
  const request=randomUUID(),order=await checkout(request,[line])
  assert.equal(order.total,198500)
  assert.deepEqual(order.items[0].sizes,[16,22])
  assert.deepEqual(order.items[0].inscriptions,['Sempre','18.10.2026'])
  assert.equal((await checkout(request,[line])).id,order.id)
  await assert.rejects(checkout(request,[cartLine()]),/Identificador/)
  await assert.rejects(checkout(randomUUID(),[line],{...address,cep:'25815112'}),/CEP/)
  await assert.rejects(checkout(randomUUID(),[cartLine({sizes:[16,80]})]),/Aro/)
  await assert.rejects(checkout(randomUUID(),[cartLine({variant:'incorreta'})]),/Combinação/)
  const silver=cartLine({slug:'linha-serena',variant:'serena-4',qty:3})
  const second=await checkout(randomUUID(),[silver])
  await assert.rejects(checkout(randomUUID(),[cartLine({...silver,qty:2})]),/Quantidade/)
  await assert.rejects(confirm('bad-value',second,'approved',1),/divergente/)
  assert.equal((await confirm('approved-silver',second,'approved')).payment,'approved')
  assert.equal((await confirm('approved-silver',second,'approved')).payment,'approved')
  const stock=async()=>Number((await db.query("select data->'variants'->0->>'stock' as stock from bridges_products where slug='linha-serena'")).rows[0].stock)
  assert.equal(await stock(),1)
  assert.equal((await confirm('late-pending',second,'pending')).payment,'approved')
  assert.equal(await stock(),1)
  const pending=await checkout(randomUUID(),[cartLine({...silver,qty:1})])
  assert.equal((await confirm('declined',pending,'rejected')).payment,'rejected')
  await db.query("update bridges_orders set expires_at=now()-interval '1 second' where id=$1",[pending.id])
  assert.equal((await confirm('too-late',pending,'approved')).payment,'expired')
  assert.equal(await stock(),1)
  await checkout(randomUUID(),[cartLine({...silver,qty:1})])
  await db.exec('set role anon')
  assert.ok((await db.query('select slug from bridges_products')).rows.length)
  await assert.rejects(db.query('select * from bridges_orders'),/permission denied/)
  await assert.rejects(db.query('select * from bridges_quotes'),/permission denied/)
  await assert.rejects(db.query('select * from bridges_checkout(null,null,null,null)'),/permission denied/)
  await db.exec('reset role')
  const actor=randomUUID()
  await db.query('insert into auth.users(id) values($1)',[actor])
  await db.query("insert into bridges_staff(user_id,role) values($1,'catalogo')",[actor])
  await assert.rejects(db.query("select bridges_admin_write($1,'order',$2)",[actor,{id:order.id,status:'Entregue'}]),/restrito/)
  const newId=await db.query("insert into bridges_quotes(details) values ('{}') returning id")
  assert.ok(newId.rows[0].id)
  console.log('OK · configurador, CEP, pedido idempotente, gravações, reserva, aprovação, webhook repetido, recusa, expiração e permissões SQL.')
}finally{await db.close()}
