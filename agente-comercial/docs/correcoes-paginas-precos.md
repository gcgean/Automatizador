# Correções nas páginas de venda, no precos.txt e nos módulos

**Para:** a IA que mantém o sistema das páginas e o cadastro dos planos (Claude Command).
**Origem:** regras comerciais confirmadas pelo dono em 27/11/2026.

O agente comercial (HELENA, quiz, tabela de preços dos vendedores e PDF) já aplica estas regras por conta própria. Corrija na fonte para o site, o `precos.txt` e o sistema dizerem a mesma coisa.

## 1. Assistente de IA é ilimitado

- **Hoje:** o `precos.txt` (e os planos) mostram "assistente de IA: 50 / 300 / 1.500 mensagens/mês".
- **Correto:** "assistente de IA ilimitado" em **todos os planos** de todas as páginas.

## 2. Integração PIX: adicional, não incluso

- **Correto:**
  - plano mensal: **R$ 19,90/mês**;
  - plano anual: **a primeira integração é grátis**; cada uma a mais, R$ 19,90/mês.
- **Tirar de "Todos os planos incluem":**
  - "PIX e maquininha integrados", em frente-de-caixa, gestao-de-loja, loja-de-utilidades, papelaria, petshop, perfumaria, loja-de-celulares, loja-de-informatica, material-de-construcao, agropecuaria, loja-de-moveis, deposito-de-bebidas e otica;
  - "PIX integrado", em prestacao-de-servicos e energia-solar;
  - "PIX integrado com QR Code", em gestao-financeira.
- **Módulo "PIX" no sistema:** hoje aparece **R$ 21,90** com R$ 18,90 riscado. O certo é **R$ 19,90/mês**.

## 3. Integração com maquininha: adicional

- Plano mensal: **R$ 35,90/mês** por maquininha.
- Plano anual: **a primeira maquininha é grátis**; cada uma a mais, R$ 35,90/mês.
- **Onde vale:** produtos com caixa, que são frente-de-caixa, cupom-fiscal-nfce, controle-de-estoque, gestao-de-loja e os segmentos de varejo (loja-de-utilidades, papelaria, petshop, perfumaria, loja-de-celulares, loja-de-informatica, material-de-construcao, agropecuaria, loja-de-moveis, deposito-de-bebidas e otica).

## 4. TEF: existe e pode ser vendido

- **R$ 99,90/mês** no plano mensal.
- **R$ 89,90/mês** no plano anual.
- **Onde vale:** os mesmos produtos com caixa do item 3.
- Mostrar nas páginas e no `precos.txt`, por exemplo como "Pagamentos no balcão".

## 5. Regra geral do plano anual para integrações

- **PIX e maquininha:** a primeira integração de cada tipo é grátis no anual, e as demais pagam o valor normal do adicional.
- **TEF:** tem preço menor no anual (R$ 89,90).
- **Módulos normais:** mesmo preço no mensal e no anual (item 8).

## 6. Cobrado à parte (colocar nas condições de todas as páginas)

- **Migração de dados** do sistema anterior: cobrada à parte.
- **Implantação assistida presencial:** cobrada à parte. O valor que aparece hoje, "Implantação assistida opcional: R$ …", é o da implantação não presencial.

## 7. Mostrar a economia do anual em reais

- Ao lado de "17% a menos", mostrar **"Economize R$ X por ano"**, em que X = 12 × mensal − valor do anual à vista.
- Exemplo: loja de celulares Essencial, 12 × R$ 119,90 − R$ 1.198,80 = **R$ 240,00 por ano**.

## 7b. Destaque no preço anual

- Nos cartões de plano, o **preço grande é o mensal do plano anual**, por exemplo "R$ 99,90/mês no anual".
- Embaixo vai o valor do anual à vista e "ou R$ 119,90/mês no plano mensal".
- Junto do anual, deixar claro **"+ certificado digital A1 grátis"**.

## 8. Preços de módulos no sistema (Command Server)

| Módulo | Aparece hoje | Correto |
|---|---|---|
| Resumo Financeiro por E-mail | R$ 10,90 (com R$ 9,90 riscado) | **R$ 9,90/mês** |
| PIX | R$ 21,90 (com R$ 18,90 riscado) | **R$ 19,90/mês** (1ª grátis no anual) |
| Delivery – Domínio Personalizado | R$ 30,00 | **R$ 29,90/mês** (módulo normal) |
| WhatsApp Integrado com Sistema | R$ 31,90 (com R$ 29,90 riscado) | **R$ 29,90/mês** (módulo normal) |
| Boleto | R$ 89,90 | **R$ 49,90/mês** (módulo normal) |

## 9. Faltam no precos.txt

Coloque no `precos.txt`, no mesmo formato, para a HELENA e a tabela dos vendedores lerem sozinhas:

- **Contador:**
  - pacote de 100 documentos/mês: R$ 199,90;
  - pacote de 200 documentos/mês: R$ 279,90;
  - pacote de 300 documentos/mês: R$ 359,90;
  - avulso: NFS-e R$ 2,00 e NF-e/CT-e R$ 29,90 por nota;
  - MDF-e sem custo.
- **Supermercado (CDS Top):** a partir de R$ 299,90/mês, com projeto de implantação a partir de R$ 999,90, sem teste pelo site.

## 10. Boleto na Gestão financeira (confirmado)

- Na **Gestão financeira**, "Boletos com remessa e retorno" continua **incluso em todos os planos**: não mexer.
- O módulo Boleto de R$ 49,90/mês vale para os **outros** produtos.

## Já pedido antes

- **Pixel da Meta nas páginas:** ver `docs/pixel-meta-commandweb.md`. O pixel é o Command Mossoro, `1034981674877333`.
