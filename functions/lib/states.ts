// Lista centralizada dos 27 estados/DF do Brasil, cada um representado por um
// CEP real (verificado via ViaCEP) do bairro central da respectiva capital
// (spec seção 4.3). O Ceará (CE) é excluído propositalmente: é a origem fixa
// dos envios (spec seção 4.2/4.3).
//
// IMPORTANTE: os CEPs aqui precisam ser endereços REAIS e existentes — a API
// de produção da Melhor Envio valida o CEP contra a base dos Correios e
// rejeita CEPs genéricos/inexistentes (ex: um "-000" inventado), mesmo que o
// sandbox aceite qualquer formato. Se precisar trocar algum, confirme antes
// em https://viacep.com.br/ws/<cep>/json/ que ele não retorna `{"erro":true}`.
export interface StateDestination {
  uf: string;
  name: string;
  cep: string;
}

export const DESTINATION_STATES: StateDestination[] = [
  { uf: "AC", name: "Acre", cep: "69900-084" }, // Rio Branco, Centro
  { uf: "AL", name: "Alagoas", cep: "57020-000" }, // Maceió, Centro
  { uf: "AP", name: "Amapá", cep: "68900-073" }, // Macapá, Central
  { uf: "AM", name: "Amazonas", cep: "69005-160" }, // Manaus, Centro
  { uf: "BA", name: "Bahia", cep: "40026-080" }, // Salvador, Centro Histórico
  { uf: "DF", name: "Distrito Federal", cep: "70050-000" }, // Brasília, Zona Cívico-Administrativa
  { uf: "ES", name: "Espírito Santo", cep: "29010-001" }, // Vitória, Centro
  { uf: "GO", name: "Goiás", cep: "74053-010" }, // Goiânia, Setor Central
  { uf: "MA", name: "Maranhão", cep: "65020-180" }, // São Luís, Centro
  { uf: "MT", name: "Mato Grosso", cep: "78005-240" }, // Cuiabá, Centro-Norte
  { uf: "MS", name: "Mato Grosso do Sul", cep: "79002-914" }, // Campo Grande, Centro
  { uf: "MG", name: "Minas Gerais", cep: "30130-905" }, // Belo Horizonte, Centro
  { uf: "PA", name: "Pará", cep: "66017-959" }, // Belém, Campina
  { uf: "PB", name: "Paraíba", cep: "58013-280" }, // João Pessoa, Centro
  { uf: "PR", name: "Paraná", cep: "80020-924" }, // Curitiba, Centro
  { uf: "PE", name: "Pernambuco", cep: "50010-000" }, // Recife, Santo Antônio
  { uf: "PI", name: "Piauí", cep: "64001-120" }, // Teresina, Centro
  { uf: "RJ", name: "Rio de Janeiro", cep: "20090-001" }, // Rio de Janeiro, Centro
  { uf: "RN", name: "Rio Grande do Norte", cep: "59025-000" }, // Natal, Cidade Alta
  { uf: "RS", name: "Rio Grande do Sul", cep: "90020-011" }, // Porto Alegre, Centro Histórico
  { uf: "RO", name: "Rondônia", cep: "76801-903" }, // Porto Velho, Centro
  { uf: "RR", name: "Roraima", cep: "69301-970" }, // Boa Vista, Centro
  { uf: "SC", name: "Santa Catarina", cep: "88010-000" }, // Florianópolis, Centro
  { uf: "SP", name: "São Paulo", cep: "01001-000" }, // São Paulo, Sé
  { uf: "SE", name: "Sergipe", cep: "49010-050" }, // Aracaju, Centro
  { uf: "TO", name: "Tocantins", cep: "77015-007" }, // Palmas, Plano Diretor Sul
];
