// Perguntas do quiz de cada página de venda do commandweb.net.
// Página nova: acrescente um segmento aqui com o mesmo id do catálogo (official-commercial-pages.js).
// As prioridades saem do que a página promete; não cite recurso que ainda não existe (COMMAND_SEGMENT_GUIDANCE).

const people={id:'pessoas',title:'Quantas pessoas vão usar o sistema ao mesmo tempo?',options:[
 {id:'1-2',label:'1 ou 2',need:2},{id:'3-5',label:'3 a 5',need:5},{id:'6-10',label:'6 a 10',need:10},{id:'10+',label:'Mais de 10',need:11}]};
const today={id:'hoje',title:'Como você faz isso hoje?',options:[
 {id:'papel',label:'Caderno ou planilha'},{id:'sistema',label:'Uso outro sistema'},{id:'nada',label:'Ainda não controlo'}]};
const when={id:'quando',title:'Quando quer começar?',options:[
 {id:'agora',label:'Agora, esta semana',qualified:true},{id:'mes',label:'Ainda este mês',qualified:true},{id:'pesquisando',label:'Só estou pesquisando',qualified:false}]};

const priorities=(...labels)=>({id:'prioridade',title:'O que você mais quer resolver?',options:labels.map((label,i)=>({id:'p'+(i+1),label}))});
const segment=(name,headline,...labels)=>({name,headline,questions:[priorities(...labels),people,today,when]});

export const QUIZ_SEGMENTS={
 'loja-de-celulares':segment('Loja de celulares','Descubra o plano certo para a sua loja de celulares','Vender aparelho, acessório e película no caixa','OS do conserto com laudo e garantia','Emitir nota na venda','Controlar o estoque de acessórios'),
 'loja-de-informatica':segment('Loja de informática','Descubra o plano certo para a sua loja de informática','Vender equipamentos e peças com nota','Orçamento para empresas','OS de assistência com laudo e garantia'),
 oficina:segment('Oficina','Descubra o plano certo para a sua oficina','Ordem de serviço com peças e serviços','Histórico de cada veículo','Emitir a nota da OS','Controlar o estoque de peças'),
 petshop:segment('Pet shop','Descubra o plano certo para o seu pet shop','Ração no saco fechado e a granel','Lote e validade dos produtos','Caixa com cartão, Pix ou fiado'),
 otica:segment('Ótica','Descubra o plano certo para a sua ótica','OS com a receita completa','Acompanhar a lente no laboratório','Caixa e nota no balcão'),
 'material-de-construcao':segment('Material de construção','Descubra o plano certo para a sua loja de material de construção','Orçamento que vira venda','Entrega com romaneio','Preço à vista, a prazo e de atacado'),
 'loja-de-moveis':segment('Loja de móveis','Descubra o plano certo para a sua loja de móveis','Venda parcelada na promissória','Contas a receber e atrasos','Entrega com romaneio'),
 'deposito-de-bebidas':segment('Depósito de bebidas','Descubra o plano certo para o seu depósito','Venda por unidade, fardo ou caixa','Pedido para entrega','Fiado e preço de atacado'),
 agropecuaria:segment('Agropecuária','Descubra o plano certo para a sua agropecuária','Saco fechado e a granel do mesmo produto','Lote e validade','Atacado, varejo e entrega ao produtor'),
 papelaria:segment('Papelaria','Descubra o plano certo para a sua papelaria','Caixa rápido','Orçamento de lista escolar e para empresa','Comprar pelo que mais sai'),
 'loja-de-utilidades':segment('Loja de utilidades','Descubra o plano certo para a sua loja de utilidades','Muitos itens com código de barras','Promoções e etiqueta de gôndola','Compra sugerida pelo giro'),
 perfumaria:segment('Perfumaria e cosméticos','Descubra o plano certo para a sua perfumaria','Lote e validade de cada produto','Promoções por período','Caixa rápido'),
 distribuidora:segment('Distribuidora','Descubra o plano certo para a sua distribuidora','Pedido com bloqueio do a prazo','Carteira de clientes por vendedor e rotas','Separação conferida e romaneio'),
 'prestacao-de-servicos':segment('Prestação de serviços','Descubra o plano certo para a sua empresa de serviços','Orçamento e ordem de serviço','OS faturada com NFS-e','Contratos com cobrança mensal'),
 'energia-solar':segment('Energia solar','Descubra o plano certo para a sua empresa de energia solar','Orçamento do projeto com material e serviço','OS da instalação','NFS-e do serviço'),
 'loja-de-roupas':segment('Loja de roupas e calçados','Descubra o plano certo para a sua loja de roupas','Grade de tamanho e cor com o saldo de cada peça','Condicional para a cliente provar em casa','Entrada da nota distribuída na grade','Caixa rápido com NFC-e'),
 mercadinho:segment('Mercadinho, padaria ou açougue','Descubra o plano certo para o seu mercadinho','Ler a etiqueta da balança no caixa','Lote e validade dos produtos','Fiado para o cliente cadastrado','Ficha técnica e produção da padaria'),
 autopecas:segment('Autopeças','Descubra o plano certo para a sua autopeças','Achar a peça pelo veículo (marca, modelo e ano)','Ver os similares com o saldo de cada um','Orçamento que vira venda no caixa','Pedidos e entregas para oficinas'),
 industria:segment('Indústria ou fábrica','Descubra o plano certo para a sua indústria','Ordem de produção com baixa dos insumos','Saber o que falta comprar de insumo','Custo do produto pela ficha técnica','Emitir a NF-e da venda'),
 'produtor-rural':segment('Produtor rural','Descubra o plano certo para a sua produção','NF-e da venda da produção','MDF-e do transporte','Emitir pelo celular'),
 erp:segment('Gestão de loja','Descubra o plano certo para a sua loja','Vendas, estoque e financeiro juntos','Emitir nota na venda','Controlar o caixa'),
 pdv:segment('Frente de caixa','Descubra o plano certo para o seu caixa','Vender e receber rápido no caixa','Abrir e fechar o caixa conferido','Emitir a nota na venda'),
 nfce:segment('Cupom fiscal NFC-e','Descubra o plano certo para emitir NFC-e','Emitir cupom fiscal NFC-e','Vender no caixa com cartão e Pix','Trocar o emissor que uso hoje'),
 estoque:segment('Controle de estoque','Descubra o plano certo para o seu estoque','Saldo certo de cada produto','Entradas e saídas registradas','Fazer inventário'),
 financeiro:segment('Gestão financeira','Descubra o plano certo para o seu financeiro','Contas a pagar e a receber em dia','Não perder vencimentos','Extrato de cada conta'),
 nfe:segment('Nota fiscal eletrônica','Descubra o plano certo para emitir NF-e','Emitir NF-e de produtos','Guardar XML e DANFE','Trocar o emissor que uso hoje'),
 nfse:segment('Nota fiscal de serviço','Descubra o plano certo para emitir NFS-e','Emitir NFS-e dos meus serviços','Guardar as notas emitidas','Trocar o emissor que uso hoje'),
 cte:segment('CT-e','Descubra o plano certo para emitir CT-e','Emitir CT-e','Emitir também o MDF-e','Trocar o emissor que uso hoje'),
 mdfe:segment('MDF-e','Descubra o plano certo para emitir MDF-e','Emitir o MDF-e da viagem','Encerrar e acompanhar os manifestos','Trocar o emissor que uso hoje'),
 contador:{name:'Escritório de contabilidade',headline:'Descubra o pacote certo para o seu escritório',kind:'contador',questions:[
  priorities('Juntar as notas dos clientes num lugar só','O cliente emitir e eu conferir','Fechamento do mês sem correr atrás de XML','Emitir CT-e e MDF-e pelos clientes'),
  {id:'documentos',title:'Quantas NF-e, NFS-e e CT-e o escritório emite por mês, somando os clientes?',options:[
   {id:'poucos',label:'Poucas, de vez em quando',pack:'avulso'},{id:'100',label:'Até 100',pack:0},{id:'200',label:'De 100 a 200',pack:1},{id:'300',label:'De 200 a 300',pack:2},{id:'300+',label:'Mais de 300',pack:2,more:true}]},
  {id:'hoje',title:'Como o escritório emite hoje?',options:[{id:'varios',label:'Cada cliente num sistema'},{id:'portal',label:'Pelo portal da prefeitura ou Sefaz'},{id:'sistema',label:'Uso um sistema só'}]},
  when]},
 supermercado:{name:'Supermercado',headline:'Veja se o CDS Top atende o seu supermercado',kind:'consultor',questions:[
  priorities('Caixas rápidos no movimento forte','Retaguarda completa da loja','Trocar o sistema que uso hoje'),
  {id:'caixas',title:'Quantos caixas a loja tem?',options:[{id:'1-3',label:'1 a 3'},{id:'4-8',label:'4 a 8'},{id:'8+',label:'Mais de 8'}]},
  today,when]},
};

// Pacotes do contador: estão na página commandweb.net/contador, não no precos.txt. Conferido em 27/11/2026.
export const CONTADOR_PACKS={checked:'27/11/2026',packs:[
 {name:'Pacote de 100 documentos/mês',monthly:'R$ 199,90',value:199.9,detail:'R$ 2,00 por documento; extra a R$ 2,00.'},
 {name:'Pacote de 200 documentos/mês',monthly:'R$ 279,90',value:279.9,detail:'R$ 1,40 por documento; extra a R$ 1,40.'},
 {name:'Pacote de 300 documentos/mês',monthly:'R$ 359,90',value:359.9,detail:'R$ 1,20 por documento; extra a R$ 1,20.'}],
 avulso:{name:'Avulso, sem mensalidade',monthly:'NFS-e R$ 2,00 por nota',value:0,detail:'NF-e e CT-e R$ 29,90 por nota. Cadastro grátis.'},
 included:['Clientes ilimitados, sem custo por empresa','NF-e, NFS-e, CT-e, MDF-e e CIOT (MDF-e sem custo)','Login para o cliente emitir a própria nota','Sem fidelidade']};

// Ramos sem solução ainda (mapa de segmentos bloqueados): o quiz geral responde com honestidade e oferece só a conversa.
export const QUIZ_BLOCKED={
 restaurante:{name:'Restaurante, bar ou lanchonete',reason:'mesas, comandas e pedidos para a cozinha'},
 farmacia:{name:'Farmácia',reason:'o controle de medicamentos (SNGPC)'},
};

// Ordem dos ramos no quiz geral (o primeiro passo pergunta o ramo).
export const QUIZ_GENERAL_ORDER=['loja-de-celulares','loja-de-informatica','oficina','petshop','otica','material-de-construcao','loja-de-moveis','deposito-de-bebidas','agropecuaria','papelaria','loja-de-utilidades','perfumaria','distribuidora','prestacao-de-servicos','energia-solar','produtor-rural','contador','mercadinho','loja-de-roupas','autopecas','industria','supermercado','restaurante','farmacia','nfe','nfse','outro'];
