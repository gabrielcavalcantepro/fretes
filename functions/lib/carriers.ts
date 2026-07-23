// Transportadoras parceiras da Melhor Envio exibidas como colunas na tabela
// de comparação (spec seção 4.2). Lista fácil de atualizar: basta editar o
// array abaixo caso a Melhor Envio mude suas parcerias no futuro.
//
// Buslog foi removida deliberadamente: testamos com MELHOR_ENVIO_DEBUG em
// 10 estados diferentes (incluindo pacotes leves e pesados) e a resposta
// bruta da API sempre voltou "Transportadora não atende este trecho" para
// ela, com o nome já batendo certinho com o nosso (não era bug de
// matching) — ou seja, essa transportadora genuinamente não cota nenhuma
// rota a partir de Fortaleza nesta conta. Manter a coluna só mostraria
// "indisponível" para sempre, então foi removida.
export const PARTNER_CARRIERS: string[] = [
  "Correios",
  "Jadlog",
  "J&T Express",
  "Azul Cargo Express",
  "LATAM Cargo",
  "Loggi",
  "Total Express",
];

/** Valor declarado mínimo (R$) usado quando o produto não informa um. */
export const MIN_INSURANCE_VALUE = 1;

// Construído a partir de char codes (em vez de um literal de regex com
// escape unicode) para evitar qualquer ambiguidade de codificação no arquivo-fonte.
const DIACRITICS_REGEX = new RegExp(
  "[" + String.fromCharCode(0x0300) + "-" + String.fromCharCode(0x036f) + "]",
  "g",
);

function normalize(name: string): string {
  return name
    .normalize("NFD")
    .replace(DIACRITICS_REGEX, "")
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, " ")
    .trim();
}

const NORMALIZED_CARRIERS = PARTNER_CARRIERS.map((c) => ({ original: c, normalized: normalize(c) }));

// A Melhor Envio identifica algumas transportadoras com um `company.name`
// diferente do nome comercial exibido no site — confirmado inspecionando a
// resposta bruta da API de cálculo (ver MELHOR_ENVIO_DEBUG): o J&T Express
// vem como "JeT", que não contém "j&t express" como substring (o "&" quebra
// o match por substring), então ficava injustamente marcado como
// indisponível. Mapeamento explícito em vez de depender só de substring.
const CARRIER_ALIASES: Record<string, string> = {
  jet: "J&T Express",
};

/**
 * Tenta casar o nome de transportadora retornado pela API da Melhor Envio
 * com um dos nomes da nossa lista fixa de parceiras (a API pode variar
 * grafia/capitalização ou incluir sufixos).
 */
export function matchPartnerCarrier(companyName: string | undefined | null): string | null {
  if (!companyName) return null;
  const normalizedInput = normalize(companyName);

  if (CARRIER_ALIASES[normalizedInput]) return CARRIER_ALIASES[normalizedInput];

  for (const carrier of NORMALIZED_CARRIERS) {
    if (normalizedInput === carrier.normalized) return carrier.original;
  }
  for (const carrier of NORMALIZED_CARRIERS) {
    if (normalizedInput.includes(carrier.normalized) || carrier.normalized.includes(normalizedInput)) {
      return carrier.original;
    }
  }
  return null;
}
