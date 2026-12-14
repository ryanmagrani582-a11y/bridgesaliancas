export const siteBase='https://loja.bridgesaliancas.com.br'
export const siteName='Bridges Alianças'
export const homeTitle='Alianças em Curitiba | Ouro 18k e Personalização | Bridges'
export const homeDescription='Conheça as alianças da Bridges em Curitiba: modelos em ouro 18k, escolha de cores, aros e detalhes. Confira preços e personalize sua aliança online.'
export const guides=[
 {slug:'como-escolher-aliancas-de-casamento',title:'Como escolher alianças de casamento',description:'Compare modelos, largura, conforto, cores do ouro e tamanho do aro antes de escolher suas alianças de casamento.',sections:[
 ['Comece pelo conforto','A aliança acompanha a rotina de quem a usa. Compare perfis arredondados e retos, a largura da peça e a sensação no dedo. Modelos mais largos podem exigir atenção extra à medida do aro.'],
 ['Defina o metal e a cor','O ouro amarelo tem aparência clássica; o branco apresenta um tom mais claro e o rosé, uma tonalidade rosada. Consulte o material especificado na ficha de cada modelo.'],
 ['Escolha os aros individualmente','Mesmo quando as alianças formam um par, as duas pessoas podem precisar de tamanhos diferentes. Meça uma peça que sirva bem ou procure orientação profissional.'],
 ['Compare o valor e os detalhes','Confira se o preço corresponde a uma unidade ou um par, o peso aproximado, a presença de pedras e os detalhes de personalização. Na Bridges, a página de cada modelo informa os dados disponíveis e permite configurar a quantidade.']
 ]},
 {slug:'ouro-18k-amarelo-branco-e-rose',title:'Ouro 18k: amarelo, branco ou rosé?',description:'Entenda o que significa ouro 18k, as diferenças entre os tons amarelo, branco e rosé e como comparar modelos de alianças.',sections:[
 ['O que significa ouro 18k?','O ouro 18 quilates contém 75% de ouro em massa. Os demais componentes da liga influenciam propriedades como a cor e a resistência. A indicação 18k descreve o teor de ouro, não o peso total da peça.'],
 ['Ouro amarelo, branco e rosé','Os diferentes tons resultam da composição da liga. O amarelo preserva a aparência tradicional do ouro; o branco tem tonalidade clara; o rosé apresenta nuances rosadas, geralmente associadas ao cobre. O acabamento também pode influenciar a aparência.'],
 ['Como comparar modelos','Além da cor, observe largura, perfil, peso aproximado e presença de pedras. Não presuma que todas as opções de um mesmo modelo tenham o mesmo peso ou acabamento. Consulte a ficha do produto.'],
 ['Cuidados com suas alianças','Evite contato com produtos químicos agressivos e impactos. Para limpeza, manutenção, ajustes e condições de garantia, solicite orientação à joalheria.']
 ]},
 {slug:'como-medir-o-aro-da-alianca',title:'Como medir o aro de uma aliança',description:'Saiba como medir o diâmetro interno de uma aliança e quando procurar ajuda profissional para confirmar o tamanho do aro.',sections:[
 ['Use uma aliança que já sirva','Escolha uma peça que fique confortável no dedo em que a nova aliança será usada. Coloque-a em uma superfície plana e meça o diâmetro interno, sem incluir a espessura do metal.'],
 ['Compare com a tabela de aros','Registre a medida em milímetros e consulte a tabela do guia de aros. Evite arredondar demais: pequenas diferenças podem alterar a numeração.'],
 ['Considere largura e variações naturais','O tamanho dos dedos pode mudar com temperatura, horário e inchaço. Alianças mais largas podem ter um ajuste diferente de peças estreitas. Faça mais de uma medição.'],
 ['Confirme antes de personalizar','Caso haja dúvida entre tamanhos, procure a equipe Bridges ou uma joalheria para confirmação com medidores apropriados. Confira as condições para ajustes e peças personalizadas antes de concluir a compra.']
 ]}
] as const
export const guidePath=(slug:string)=>'/guias/'+slug
export const seoPages:Record<string,[string,string]>={
 '/aliancas':['Alianças de casamento e compromisso','Explore alianças e anéis da Bridges: compare modelos, preços, materiais, cores de ouro e aros. Personalize sua peça em Curitiba.'],
 '/guia-de-aros':['Guia de aros: descubra o tamanho da sua aliança','Consulte o guia de medidas e aprenda a conferir o diâmetro interno de uma aliança antes de escolher o aro.'],
 '/sobre':['Joalheria em Curitiba | Conheça a Bridges','Conheça a Bridges Alianças, em Curitiba, e saiba como escolher modelos em ouro, personalizar peças e falar com a equipe.'],
 '/guias':['Guias de alianças, ouro e medidas','Aprenda a escolher alianças de casamento, comparar ouro amarelo, branco e rosé e medir seu aro.'],
 '/sob-medida':['Alianças personalizadas','Escolha o modelo e personalize as alianças diretamente no catálogo da Bridges.'],
 '/sacola':['Sacola','Confira suas peças.'],'/checkout':['Checkout','Confirme sua compra.'],'/acompanhar':['Acompanhar pedido','Consulte seu pedido.'],'/admin':['Painel administrativo','Administração da loja.']
}
export const privatePaths=['/admin','/api/','/sacola','/checkout','/acompanhar']
export const policyTitles:Record<string,string>={privacidade:'Política de privacidade',compra:'Condições de compra',entrega:'Política de entrega',trocas:'Política de trocas e devoluções',garantia:'Condições de garantia'}
export function concise(s:string,limit=158){const t=s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();return t.length<=limit?t:t.slice(0,limit-1).replace(/\s+\S*$/,'')+'…'}
