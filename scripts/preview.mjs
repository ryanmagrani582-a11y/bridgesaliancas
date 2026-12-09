import {mkdir,cp,rm,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
await rm('dist',{recursive:true,force:true})
await mkdir('dist',{recursive:true})
await Promise.all([
  cp('public','dist',{recursive:true}),
  cp('app/globals.css','dist/style.css'),
  writeFile('dist/robots.txt','User-agent: *\nDisallow: /\n'),
  writeFile('dist/index.html','<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="description" content="Prévia da loja Bridges Alianças"><title>Bridges Alianças</title><link rel="icon" href="/img/bridges-favicon.svg"><link rel="stylesheet" href="/style.css"></head><body><div id="app"></div><script src="/store.js" defer></script></body></html>'),
  build({entryPoints:['scripts/preview-entry.tsx'],bundle:true,minify:true,outfile:'dist/store.js',define:{'process.env.NODE_ENV':'"production"'}})
])
