import type {Metadata} from 'next'
import './globals.css'
import {siteBase,siteName,homeTitle,homeDescription} from '../lib/seo-content'
export const metadata:Metadata={
  title:{default:homeTitle,template:'%s | Bridges Alianças'},
  description:homeDescription,
  metadataBase:new URL(siteBase),
  applicationName:siteName,
  openGraph:{type:'website',locale:'pt_BR',siteName,url:siteBase,title:homeTitle,description:homeDescription,images:[{url:'/img/campanha/joia-compromisso.webp',alt:'Bridges Alianças'}]},
  twitter:{card:'summary_large_image',title:homeTitle,description:homeDescription,images:['/img/campanha/joia-compromisso.webp']},
  referrer:'no-referrer',
  verification:{google:'_wrCLKkSQx9-VTY61whdYrLKY06vwbFYG0g9y9ZSVRM'},
  icons:{icon:'/img/bridges-favicon.svg'}
}
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
  return <html lang="pt-BR"><body>{children}</body></html>
}
