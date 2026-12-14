import type {Metadata} from 'next'
import './globals.css'
export const metadata:Metadata={
  title:{default:'Bridges Alianças | Alianças personalizadas em Curitiba',template:'%s | Bridges Alianças'},
  description:'Escolha alianças em ouro e prata, personalize cada peça e fale com a Bridges em Curitiba.',
  metadataBase:new URL(process.env.BRIDGES_URL||'https://bridgesaliancas.com.br'),
  referrer:'no-referrer',
  verification:{google:'_wrCLKkSQx9-VTY61whdYrLKY06vwbFYG0g9y9ZSVRM'},
  icons:{icon:'/img/bridges-favicon.svg'}
}
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
  return <html lang="pt-BR"><body>{children}</body></html>
}
