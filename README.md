# Bridges Alianças

Loja em Next.js, React e TypeScript. Inclui vitrine, catálogo, configurador de alianças, sacola, orçamento, checkout de visitante no ambiente de teste, acompanhamento e painel administrativo. O backend usa Postgres, Auth e Storage do Supabase.

## Rodar localmente

Requisitos: Node.js 22 ou 24 e npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Abra http://localhost:3000. A configuração inicial abre a demonstração. Para acessar o painel, entre em **Acesso administrativo** no rodapé e selecione **Abrir painel demonstrativo**. Use nomes, e-mails e endereços fictícios. Nesta modalidade a sacola, os pedidos e os orçamentos ficam no navegador. O link de acompanhamento pode ser reaberto no navegador que criou o pedido. Nenhum pagamento sai da aplicação.

### Teste de ponta a ponta

1. Abra **Elo Clássico**. Escolha aros 16 e 22 e duas gravações diferentes.
2. Confira e edite a configuração na sacola. Continue como visitante e use **Usar endereço de teste**.
3. Crie o pedido, copie o link e simule um resultado de pagamento.
4. No painel, abra **Pedidos** e a ficha de produção. No fluxo **Sob medida**, envie uma solicitação e confira o protocolo em **Orçamentos**.
5. Para simular um CEP fora da cobertura, use 25815-112. A consulta é oferecida pelo WhatsApp e a sacola permanece salva.

```sh
npm test
npm run build
npm run preview:build
```

O último comando gera `dist/`, uma prévia estática para servir por HTTP, com os mesmos componentes de interface. O Next.js atende ao ambiente conectado. O diretório estático usa dados demonstrativos dentro do navegador.

## Supabase e administração

1. Em um projeto dedicado, aplique a migração de `supabase/migrations/` pelo Supabase CLI vinculado ao projeto ou pelo SQL Editor. Rode `supabase/storage.sql` para criar o bucket público de fotos já aprovadas. Cadastros e orçamentos ficam em tabelas privadas com RLS.
2. Para teste integrado, aplique `supabase/seed-demo.sql` em um projeto de teste. Em `.env.local`, use `BRIDGES_MODE=sandbox`, `BRIDGES_URL` com a origem exata da aplicação, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`. Use uma chave secreta atual ou a chave legada de service role somente no servidor.
3. No Auth, crie o primeiro usuário administrativo com um e-mail autorizado da Bridges. Copie o UUID e vincule-o pelo SQL Editor. A mesma tabela atribui os papéis `catalogo` e `atendimento` aos demais usuários.

```sql
insert into public.bridges_staff(user_id, role)
values ('UUID-DO-USUARIO', 'administrador');
```

4. Acesse `/admin` e use as credenciais cadastradas no Auth. O cookie é HTTP-only. Catálogo gerencia produtos e fotos, atendimento acompanha pedidos e orçamentos, e administrador gerencia tudo, consulta histórico e exporta pedidos.
5. Cadastre as condições aprovadas em **Configurações**. Exemplo de faixa: `[{"name":"Área A","from":"80000000","to":"80099999","price":2500,"days":2}]`. Os valores são em centavos e os prazos em dias úteis. As faixas dos dados de teste são fictícias. As chaves de políticas são `privacidade`, `compra`, `entrega`, `trocas` e `garantia`. O guia recebe objetos `{"size":16,"diameter":17.8}`. A FAQ recebe pares [pergunta, resposta].
6. Para importação, o CSV usa ponto e vírgula. Cabeçalhos `slug;nome;colecao;descricao;venda;imagens;variantes`. Em `venda`, use `pair`, `unit` ou `quote`. Separe as imagens por `|`. A coluna variantes é um array JSON com as mesmas chaves do cadastro. Duplique aspas internas ao colocar o JSON em um campo CSV delimitado por aspas. A importação do servidor é transacional e cria rascunhos.

## Checkout e pagamento

Em modo sandbox, o servidor cria pedidos idempotentes, calcula preços e entrega com o banco e reserva estoque físico por até 30 minutos. A aprovação baixa o estoque em uma transação. O saldo reservado retorna à disponibilidade quando o prazo vence ou o pedido é cancelado. O modo de teste oferece quatro estados no acompanhamento e o admin vê o status financeiro em separado da produção.

O endpoint **POST /api/webhook/sandbox** aceita eventos de integração simulados com `event`, `order` (UUID do pedido), `status` e `amount` (centavos). Defina `BRIDGES_WEBHOOK_SECRET` com pelo menos 32 caracteres. Envie timestamp Unix em segundos no header `x-bridges-timestamp` e HMAC-SHA256 hexadecimal de `timestamp.corpoBruto` em `x-bridges-signature`. A aplicação verifica assinatura, janela de cinco minutos, pedido e total. Identificadores de eventos são únicos. O tracking de visitante exige um token aleatório e não devolve nome, e-mail ou endereço.

O gateway comercial depende de escolha e credenciais da Bridges. Integre o checkout hospedado do provedor no modo de teste da conta aprovada. Antes de ativar vendas, valide a criação idempotente do pagamento, a assinatura do provedor, a consulta da transação na API oficial, valor, moeda, conta recebedora e referência do pedido. Reconcile aprovações tardias, recusas, estornos e pagamento após cancelamento com o provedor. A confirmação está disponível em tela e pelo link copiável. O envio por e-mail depende do remetente e do provedor que a Bridges escolher. O projeto não possui credenciais pré-cadastradas.

## Vercel e domínio

Importe a pasta no painel da Vercel como Next.js. Defina as variáveis de acordo com cada ambiente e use a origem HTTPS correspondente em `BRIDGES_URL`. Selecione `BRIDGES_MODE=production` apenas com um Supabase comercial limpo, fotos e ofertas aprovadas. Nesse modo o catálogo e os orçamentos usam os registros do Supabase. O checkout continua desabilitado enquanto o gateway comercial estiver pendente. Coloque o domínio oficial na Vercel somente após validar a nova operação e revisar os redirecionamentos.

## Auditoria e pendências

A home do [site atual](https://bridgesaliancas.com.br/) reúne atendimento por WhatsApp, e-mail e Instagram, catálogo institucional apontado para seis apresentações Canva, garantia para defeitos de fabricação e foco regional. O símbolo dourado oficial foi recuperado do favicon do site e combinado com o nome da marca no cabeçalho. As fotos editoriais geradas e os preços de teste compõem a demonstração. O modelo de orçamento usa uma imagem que já aparece no site institucional.

A Bridges precisa fornecer ou aprovar:

- Projeto Supabase, e-mail do administrador inicial e acesso à Vercel para o ambiente comercial.
- Ficha de produtos com fotos, SKU, preço por par ou unidade, teor, peso, largura, acabamento, aros, estoque e prazos. Aprovar fotos e textos institucionais.
- Faixas de CEP, preço de entrega, prazos de transporte e termos de retirada.
- Tabela oficial de aros, condições da garantia e dos serviços de manutenção, políticas de privacidade, compra, entrega e trocas, dados empresariais e horários.
- Gateway, meios aceitos e provedor de e-mail.
- Aprovação da migração do domínio, inventário definitivo de URLs com tráfego e eventuais redirecionamentos.

Foram exercitados o fluxo no navegador e os testes de consulta, validação, permissão e transações em Postgres local. A homologação no Supabase remoto, nos meios de pagamento da Bridges e no envio real de e-mail depende das respectivas contas.

## Catálogo oficial Bridges

A vitrine usa exclusivamente as 100 fichas de https://bridgesaliancas.com.br/catalogo/. Os itens correspondentes foram enriquecidos com as fichas e fotos disponíveis na Shopify. Referências com medidas divergentes ou fichas distintas foram tratadas separadamente conforme o catálogo oficial. Todos os modelos estão sob consulta, com o fluxo de orçamento disponível. As galerias carregam as imagens pelos endereços originais da Bridges e da Shopify. A importação é pontual.
