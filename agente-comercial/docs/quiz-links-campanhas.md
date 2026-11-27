# Quizzes das páginas Command: links para as campanhas

**Para:** o Claude conectado à conta de anúncios, que vai criar as artes e as campanhas.

Cada página de venda tem um quiz próprio. **O destino do anúncio é o quiz, não a página.** O quiz faz 4 perguntas, mostra o plano e o preço e leva o cliente para o WhatsApp (85, final 1071) já com as respostas. A HELENA dá as boas-vindas e manda o link do cadastro.

## Regras para as campanhas

- **Pixel:** Command Mossoro `1034981674877333`, já instalado nos quizzes.
- **Otimizar para o evento `Lead`.** Ele só dispara para quem diz que quer começar "agora" ou "este mês". Quem marca "só estou pesquisando" dispara `QuizPesquisando`, e ramo sem solução dispara `QuizSemSolucao`. Não otimize por esses dois.
- Outros eventos que chegam: `PageView`, `QuizIniciado`, `Contact` e `InitiateCheckout` (clique em "Criar minha conta grátis").
- **Parâmetros de URL** do anúncio (o quiz repassa para o cadastro):
  `utm_source=meta&utm_medium=paid&utm_campaign=quiz-<segmento>&utm_content={{ad.name}}`
- **Artes e textos:** use só o que a página promete, que são os itens da coluna "O que mais quer resolver". Não prometa o que não existe: DRE, fluxo de caixa, balança, TEF, agenda de pet/banho e tosa, agenda de montagem, vasilhames, app do vendedor, IMEI no estoque, importação de OFX, centro de custo.
- **Teste grátis:** é de 7 dias em todos os planos, menos contador (cadastro grátis, paga as notas ou o pacote) e supermercado (sem teste, com consultor).
- **Não anunciar** para padaria, mercadinho, açougue, roupas/calçados, autopeças, restaurante, indústria e farmácia, que ainda não têm solução.

## Links (um quiz por página)

| Segmento | Quiz (destino do anúncio) | Página de venda | O que o cliente mais quer resolver |
|---|---|---|---|
| Loja de celulares | https://comercial.gestorfacil.ia.br/quiz/loja-de-celulares | https://commandweb.net/loja-de-celulares | Aparelho, acessório e película no caixa; OS do conserto com laudo e garantia; nota na venda; estoque de acessórios |
| Loja de informática | https://comercial.gestorfacil.ia.br/quiz/loja-de-informatica | https://commandweb.net/loja-de-informatica | Equipamentos e peças com nota; orçamento para empresas; OS com laudo e garantia |
| Oficina | https://comercial.gestorfacil.ia.br/quiz/oficina | https://commandweb.net/oficina | OS com peças e serviços; histórico de cada veículo; nota da OS; estoque de peças |
| Pet shop | https://comercial.gestorfacil.ia.br/quiz/petshop | https://commandweb.net/petshop | Ração no saco e a granel; lote e validade; caixa com cartão, Pix ou fiado |
| Ótica | https://comercial.gestorfacil.ia.br/quiz/otica | https://commandweb.net/otica | OS com a receita completa; lente no laboratório; caixa e nota no balcão |
| Material de construção | https://comercial.gestorfacil.ia.br/quiz/material-de-construcao | https://commandweb.net/material-de-construcao | Orçamento que vira venda; entrega com romaneio; preço à vista, a prazo e atacado |
| Loja de móveis | https://comercial.gestorfacil.ia.br/quiz/loja-de-moveis | https://commandweb.net/loja-de-moveis | Venda na promissória; contas a receber e atrasos; entrega com romaneio |
| Depósito de bebidas | https://comercial.gestorfacil.ia.br/quiz/deposito-de-bebidas | https://commandweb.net/deposito-de-bebidas | Unidade, fardo ou caixa; pedido para entrega; fiado e atacado |
| Agropecuária | https://comercial.gestorfacil.ia.br/quiz/agropecuaria | https://commandweb.net/agropecuaria | Saco fechado e a granel; lote e validade; atacado, varejo e entrega |
| Papelaria | https://comercial.gestorfacil.ia.br/quiz/papelaria | https://commandweb.net/papelaria | Caixa rápido; orçamento de lista escolar e para empresa; compra pelo que mais sai |
| Loja de utilidades | https://comercial.gestorfacil.ia.br/quiz/loja-de-utilidades | https://commandweb.net/loja-de-utilidades | Muitos itens com código de barras; promoções e etiqueta de gôndola; compra pelo giro |
| Perfumaria e cosméticos | https://comercial.gestorfacil.ia.br/quiz/perfumaria | https://commandweb.net/perfumaria | Lote e validade; promoções por período; caixa rápido |
| Distribuidora | https://comercial.gestorfacil.ia.br/quiz/distribuidora | https://commandweb.net/distribuidora | Bloqueio do a prazo; carteira por vendedor e rotas; separação conferida e romaneio |
| Prestação de serviços | https://comercial.gestorfacil.ia.br/quiz/prestacao-de-servicos | https://commandweb.net/prestacao-de-servicos | Orçamento e OS; OS faturada com NFS-e; contratos com cobrança mensal |
| Energia solar | https://comercial.gestorfacil.ia.br/quiz/energia-solar | https://commandweb.net/energia-solar | Orçamento do projeto; OS da instalação; NFS-e do serviço |
| Produtor rural | https://comercial.gestorfacil.ia.br/quiz/produtor-rural | https://commandweb.net/produtor-rural | NF-e da venda da produção; MDF-e do transporte; emitir pelo celular |
| Escritório de contabilidade | https://comercial.gestorfacil.ia.br/quiz/contador | https://commandweb.net/contador | Notas dos clientes num lugar só; cliente emite e o escritório confere; fechamento sem correr atrás de XML; CT-e e MDF-e |
| Supermercado (CDS Top) | https://comercial.gestorfacil.ia.br/quiz/supermercado | https://commandweb.net/supermercado | Caixas rápidos; retaguarda completa; trocar de sistema (vai para consultor) |
| Gestão de loja | https://comercial.gestorfacil.ia.br/quiz/erp | https://commandweb.net/gestao-de-loja | Vendas, estoque e financeiro juntos; nota na venda; caixa |
| Frente de caixa | https://comercial.gestorfacil.ia.br/quiz/pdv | https://commandweb.net/frente-de-caixa | Vender e receber rápido; abrir e fechar o caixa; nota na venda |
| Cupom fiscal NFC-e | https://comercial.gestorfacil.ia.br/quiz/nfce | https://commandweb.net/cupom-fiscal-nfce | Emitir NFC-e; caixa com cartão e Pix; trocar de emissor |
| Controle de estoque | https://comercial.gestorfacil.ia.br/quiz/estoque | https://commandweb.net/controle-de-estoque | Saldo certo; entradas e saídas; inventário |
| Gestão financeira | https://comercial.gestorfacil.ia.br/quiz/financeiro | https://commandweb.net/gestao-financeira | Contas a pagar e a receber; vencimentos; extrato de cada conta |
| Nota fiscal eletrônica (NF-e) | https://comercial.gestorfacil.ia.br/quiz/nfe | https://commandweb.net/nota-fiscal-eletronica | Emitir NF-e; guardar XML e DANFE; trocar de emissor |
| Nota fiscal de serviço (NFS-e) | https://comercial.gestorfacil.ia.br/quiz/nfse | https://commandweb.net/nota-fiscal-de-servico | Emitir NFS-e; guardar as notas; trocar de emissor |
| CT-e | https://comercial.gestorfacil.ia.br/quiz/cte | https://commandweb.net/cte | Emitir CT-e; emitir também MDF-e; trocar de emissor |
| MDF-e | https://comercial.gestorfacil.ia.br/quiz/mdfe | https://commandweb.net/mdfe | Emitir MDF-e da viagem; encerrar e acompanhar; trocar de emissor |

**Quiz geral** (pergunta o ramo primeiro; bom para público amplo ou remarketing): https://comercial.gestorfacil.ia.br/quiz

Preços: a tabela oficial está em https://commandweb.net/precos.txt. O quiz já lê essa tabela; use os mesmos valores nas artes.
