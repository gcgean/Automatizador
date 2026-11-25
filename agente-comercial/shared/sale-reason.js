// Motivo de finalização que significa venda: exige registrar a venda (valor) no CRM antes de encerrar.
const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
export const isSaleReason=name=>/\b(?:negocio|venda|contrato)s? (?:fechad|realizad|concluid|ganh)[oa]s?\b|\bvend(?:eu|emos|i)\b|\bcliente (?:comprou|fechou|contratou)\b/.test(fold(name));
// Negócio do CRM ainda aberto (há um negócio e ele não foi marcado como ganho nem perdido).
export const openDeal=lead=>!!lead?.crmDealId&&!['won','lost'].includes(lead.crmDealStatus);
