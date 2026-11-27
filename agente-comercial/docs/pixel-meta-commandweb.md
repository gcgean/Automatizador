# Pedido: pixel da Meta nas páginas do commandweb.net

**Para:** a sessão que mantém o sistema das páginas (Claude Command).
**Por quê:** vamos testar anúncios que levam direto para as páginas de segmento. Sem o pixel, a Meta só enxerga o clique e não sabe quem chegou a criar a conta. Também não dá para comparar o anúncio que leva à página com o que leva ao WhatsApp.

Conferido em 26/11/2026: nenhuma das 28 páginas carrega pixel (`fbq`) nem Google Tag.

## 1. Qual pixel usar

A conta de anúncios **Command System** (`act_530959015526761`) já tem 2 pixels. Nenhum disparou evento nos últimos dias:

| ID | Nome | Criado em |
|---|---|---|
| `1034981674877333` | Command Mossoro | 12/08/2024 |
| `961867645829970` | Pixel Whatsapp | 18/12/2024 |

**Escolhido em 27/11/2026: Command Mossoro (`1034981674877333`)**, o mesmo nas páginas, no cadastro e no quiz.

O ID do pixel deve ficar **na configuração da revenda**, e não fixo no código. Assim cada revenda usa o próprio pixel, e a página que não tiver pixel configurado não carrega o script.

## 2. Onde carregar

- Todas as páginas de venda (`/oficina`, `/loja-de-celulares` etc.), `/segmentos` e as telas de `/cadastro/...`.
- **Não** carregar no sistema depois do login, nem no painel, nem em `/r/.../login`.

## 3. Eventos (navegador)

| Quando | Evento | Parâmetros |
|---|---|---|
| Abriu qualquer página | `PageView` | — |
| Abriu uma página de venda | `ViewContent` | `content_name` = slug (ex.: `loja-de-celulares`), `content_category` = `segmento` ou `documento` |
| Clicou no botão de WhatsApp | `Contact` | `content_name` = slug |
| Clicou em "Testar 7 dias grátis" ou "Assinar" | `InitiateCheckout` | `content_name` = slug, `content_ids` = [id do plano], `value` = preço mensal do plano, `currency` = `BRL` |
| Contador: "Criar conta do escritório"; supermercado: "Falar com um consultor" | `Lead` | `content_name` = slug |
| Terminou o quiz (o quiz fica no agente comercial, não nas páginas) | `Lead` | `content_name` = `quiz` |

O código base entra uma vez no layout comum das páginas. Se alguma tela trocar de rota sem recarregar (por exemplo, os passos do `/cadastro`), dispare o `PageView` a cada troca.

No `StartTrial`, mande `value` com o preço mensal do plano escolhido, e não `0`. É esse valor que ensina a Meta a buscar quem escolhe plano maior.

## 4. Eventos que valem dinheiro: enviar também pelo servidor (API de Conversões)

Estes eventos saem do servidor, quando o fato acontece de verdade, e não do clique:

| Fato | Evento | Parâmetros |
|---|---|---|
| Conta criada (cadastro concluído) | `CompleteRegistration` | `content_name` = slug, `status` = `trial` |
| Teste de 7 dias iniciado | `StartTrial` | `value` = preço mensal do plano, `currency` = `BRL`, `predicted_ltv` (opcional) |
| Primeiro pagamento confirmado | `Subscribe` (ou `Purchase`) | `value` = valor pago, `currency` = `BRL` |

Regras:
- **Mesmo `event_id` no navegador e no servidor**, para a Meta não contar duas vezes.
- Enviar `em` e `ph` (e-mail e telefone do cadastro) **com hash SHA-256**, mais os cookies `fbp` e `fbc`, o IP e o user agent do cliente.
- O **token da API de Conversões** é gerado no Gerenciador de Eventos e fica guardado no servidor, como segredo. Nunca no front-end, no git ou em log.

## 5. Origem do clique

- Ao abrir a página, guardar o `fbclid` (que vira o cookie `_fbc`) junto com as UTMs que a página já guarda (`UTM_KEYS`). Levar tudo até o `/cadastro`, para o evento do servidor sair com a origem certa.
- Manter o `commercial_ref` que vem dos links da HELENA, que é o que liga o cadastro ao atendimento.

## 6. Meta e privacidade

- Verificar o domínio **commandweb.net** no Business Manager.
- Na mensuração de eventos agregados (iOS), definir a prioridade: `StartTrial` / `CompleteRegistration` > `InitiateCheckout` > `Contact` > `ViewContent`.
- Atualizar a **Política de privacidade** (`/r/.../politica-de-privacidade`) dizendo que a página usa o pixel da Meta para medir anúncios (LGPD). O aviso de cookies é recomendado.

## 7. Como conferir antes de liberar

1. No Gerenciador de Eventos → **Testar eventos**: abrir uma página, clicar no WhatsApp e em "Testar 7 dias grátis", e ver `PageView`, `ViewContent`, `Contact` e `InitiateCheckout` chegando.
2. Fazer um cadastro de teste e ver o `CompleteRegistration` e o `StartTrial` chegarem **uma vez só**: navegador e servidor juntados pelo mesmo `event_id`.
3. Conferir com a extensão Meta Pixel Helper que o pixel não aparece no sistema depois do login.
