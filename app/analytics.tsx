'use client'
import {useEffect,useState} from 'react'
import {consentState,setConsent,initAnalytics,event} from '../lib/analytics'
export function Analytics({id,path}:{id?:string,path:string}){
 const [choice,setChoice]=useState<string|null>('loading'),[edit,setEdit]=useState(false)
 const pathname=path.split('?')[0]
 useEffect(()=>{setChoice(consentState())},[])
 useEffect(()=>{if(id&&choice==='granted'&&pathname!=='/admin'){initAnalytics(id);event('page_view',{page_title:document.title})}},[id,choice,pathname])
 useEffect(()=>{if(!id||choice!=='granted')return
 const handle=(e:MouseEvent)=>{const a=(e.target as HTMLElement|null)?.closest('a');if(a&&/^https:\/\/wa\.me\//.test(a.href))event('click_whatsapp',{channel:'whatsapp'})}
 document.addEventListener('click',handle,true);return()=>document.removeEventListener('click',handle,true)
 },[id,choice])
 if(!id||pathname==='/admin'||choice==='loading')return null
 const choose=(v:'granted'|'denied')=>{setConsent(v);setChoice(v);setEdit(false)}
 return <>{(choice===null||edit)&&<aside className="cookie-consent" role="region" aria-label="Preferências de cookies"><div><strong>Preferências de privacidade</strong><p>Usamos cookies essenciais para a loja funcionar. Com sua autorização, utilizamos medição de audiência e compras para melhorar a experiência. Você pode alterar sua escolha a qualquer momento.</p></div><div className="actions"><button className="btn light" onClick={()=>choose('denied')}>Somente essenciais</button><button className="btn" onClick={()=>choose('granted')}>Aceitar análise</button></div></aside>}{choice!==null&&!edit&&<button type="button" className="cookie-preferences" onClick={()=>setEdit(true)}>Preferências de cookies</button>}</>
}
