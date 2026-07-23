# Especificação — Dashboard de Comparação de Frete (Fortaleza → Brasil)

## 1. Visão geral e objetivo

Ferramenta interna para comparar, a partir de Fortaleza (CE), o preço de frete de um produto cadastrado para todos os estados do Brasil (26 estados + DF), usando as transportadoras parceiras da Melhor Envio. O objetivo é dar visibilidade rápida de quanto custa enviar um produto específico para qualquer estado, e qual transportadora/serviço é mais vantajoso em cada rota.

## 2. Persona e escopo de uso

Uso interno, por um administrador único (ou poucas pessoas de confiança, compartilhando a mesma senha). Não é uma ferramenta pública, não é multi-tenant, não precisa de cadastro de usuários.

## 3. Fora de escopo (não implementar nesta versão)

- Geração ou compra de etiquetas de frete — o sistema **apenas cota e compara preços**, não finaliza envios.
- Múltiplos usuários, e-mails, recuperação de senha por e-mail, níveis de permissão.
- Cálculo somando vários produtos como um "carrinho" — o cálculo é sempre feito para **um produto por vez**.
- Frete internacional — apenas rotas nacionais, sempre com origem em Fortaleza.

## 4. Aba 1 — Comparador de Frete

### 4.1 Fluxo
1. Usuário autenticado seleciona, em um dropdown, um produto entre os cadastrados na Aba 2.
2. O sistema consulta a API de cálculo de frete da Melhor Envio para cada um dos 27 estados/DF, usando o peso e as dimensões do produto selecionado, tendo como origem o CEP configurado (ver seção 7).
3. O resultado é exibido em uma tabela.

### 4.2 Estrutura da tabela (requisito funcional — a forma visual fica livre)
- **1ª coluna:** Estado (nome por extenso + sigla/UF).
- **1 coluna por transportadora parceira da Melhor Envio**, mostrando o valor cotado para aquele estado com aquele produto. Transportadoras atualmente parceiras da Melhor Envio: Correios, Jadlog, J&T Express, Azul Cargo Express, Buslog, LATAM Cargo, Loggi e Total Express. Essa lista deve ser fácil de atualizar no código, pois pode mudar com o tempo.
- **1 coluna "Média"**, com a média dos valores retornados pelas transportadoras que cotaram naquela linha (ignorando as que não atenderam a rota).
- Quando uma transportadora não retornar cotação para determinado estado, a célula deve indicar claramente "indisponível" — nunca ficar em branco ou quebrar a tabela.
- Destacar visualmente a opção mais barata de cada linha.
- A tabela deve cobrir todos os 27 estados + DF, exceto o Ceará, que é a origem.

### 4.3 Destino por estado
Como a API da Melhor Envio pede um CEP de destino (não aceita "estado" diretamente), cada estado deve ser representado por um CEP central/representativo — em geral o CEP da região central da sua capital. A escolha do CEP exato de cada estado fica a critério de quem implementa; documentar essa lista de forma centralizada e fácil de revisar/corrigir depois.

### 4.4 Cache
Consultar 27 destinos × todas as transportadoras a cada troca de produto é lento e consome cota de API. O sistema deve cachear os resultados por produto por um período razoável (a estratégia exata — tempo, local de cache — fica a critério de quem implementa), evitando recotar a cada clique.

## 5. Aba 2 — Cadastro de Produtos

CRUD de produtos com os campos:
- Nome do produto (obrigatório)
- Peso em kg (obrigatório)
- Altura em cm (obrigatório)
- Largura em cm (obrigatório)
- Comprimento em cm (obrigatório)
- Valor declarado em R$ (opcional — usado por algumas transportadoras para seguro; se não informado, usar o mínimo aceito pela API)

Funcionalidades: adicionar, editar, excluir e listar produtos. Os produtos cadastrados aqui alimentam automaticamente o dropdown da Aba 1.

## 6. Autenticação

- Login único por senha (sem usuário/e-mail).
- A senha nunca deve existir em texto puro no código-fonte — armazenar como hash e comparar no servidor, lendo de uma variável de ambiente (`DASHBOARD_PASSWORD_HASH`).
- Implementar limite de tentativas de login (rate limiting) para mitigar força bruta.
- A sessão autenticada deve expirar (tempo exato fica a critério de quem implementa, mas não deve durar indefinidamente).
- Todas as telas, exceto a de login, exigem sessão válida.

## 7. Integração com Melhor Envio

- Toda comunicação com a API da Melhor Envio deve acontecer no servidor (ex: Cloudflare Pages Functions) — o token **nunca** pode ser exposto no frontend/client.
- O token de acesso vem de variável de ambiente (`MELHOR_ENVIO_TOKEN`), nunca hardcoded nem versionado no Git.
- Suportar alternância entre sandbox e produção via variável de ambiente (`MELHOR_ENVIO_ENV=sandbox|production`), para permitir testes sem gastar cota real.
- Escopo necessário na Melhor Envio: apenas cálculo/cotação de frete (não é necessário escopo de compra de etiqueta nesta versão).
- CEP de origem fixo, vindo de variável de ambiente (`ORIGIN_CEP`), com valor padrão `60000-000` (CEP central/genérico de Fortaleza-CE). Não precisa ser o endereço exato do usuário — qualquer CEP central de Fortaleza atende, já que o cálculo é por estado de destino, não por endereço específico de origem.

## 8. Identidade visual

- Cores da marca:
  - `#151515` — cor escura principal (base para texto, fundos escuros, elementos de destaque estrutural como header/sidebar/botões primários).
  - `#FAD214` — cor de destaque/acento (amarelo, para ações principais, indicadores de menor preço na tabela de frete, elementos que precisam chamar atenção).
  - Como são apenas duas cores de marca, usar neutros (branco/cinza claro) para fundos e áreas de leitura, de forma a manter contraste e legibilidade — a escolha exata dos tons neutros fica a critério de quem implementa.
  - Implementar as cores como tokens/variáveis (ex: CSS custom properties), não hardcoded espalhado pelo código, para facilitar ajustes futuros.
- Tipografia: **Poppins** em toda a interface (importar via Google Fonts ou hospedar localmente).
- Logo: **a definir**, é uma logo **horizontal**. O componente que a exibe deve ser responsivo para qualquer proporção/tamanho de arquivo horizontal (sem distorcer a imagem). Ao final da implementação, informar claramente ao usuário o caminho exato onde o arquivo da logo deve ser colocado e os formatos aceitos.

## 9. Hospedagem e infraestrutura

- Código-fonte em repositório GitHub.
- Deploy em Cloudflare Pages, com Pages Functions para toda lógica de servidor/API/segredos.
- Desenvolvimento local via VS Code.
- Variáveis de ambiente necessárias (documentar em `.env.example` no repositório, sem valores reais):
  - `ORIGIN_CEP`
  - `MELHOR_ENVIO_TOKEN`
  - `MELHOR_ENVIO_ENV`
  - `DASHBOARD_PASSWORD_HASH`
- Nenhum segredo pode ser commitado no Git — `.env` deve estar no `.gitignore`.

## 10. Requisitos não funcionais

- Interface responsiva (desktop e mobile).
- Erros da API da Melhor Envio devem ser tratados de forma visível ao usuário, sem travar a tela.
- Idioma da interface: português (Brasil).

## 11. Liberdade de implementação

Este documento descreve **o que** o sistema deve fazer e **por quê**, não **como** implementar. Framework, bibliotecas, estrutura de pastas, arquitetura e estilo de código ficam a critério de quem implementa, respeitando as restrições de infraestrutura da seção 9.

## 12. Critérios de aceite

- [ ] Login funciona apenas com a senha correta; senha errada é rejeitada e não trava a aplicação.
- [ ] Aba de Produtos permite criar, editar, excluir e listar produtos com todos os campos obrigatórios validados.
- [ ] Aba de Frete lista, em dropdown, todos os produtos cadastrados.
- [ ] Ao selecionar um produto, a tabela é preenchida com uma linha por estado (27 no total) e uma coluna por transportadora + coluna de média.
- [ ] Transportadoras sem cotação disponível aparecem claramente marcadas, sem quebrar a tela.
- [ ] Nenhum segredo (token da Melhor Envio, senha) aparece no código-fonte ou no frontend.
- [ ] Aplicação funciona hospedada em Cloudflare Pages a partir do repositório GitHub.

## 13. Checklist do usuário (antes/depois da implementação)

- [ ] Gerar token da Melhor Envio: painel → Gerenciar → Tokens → Novo Token — guardar como secret no Cloudflare Pages (nunca compartilhar em texto aberto).
- [ ] Definir a senha final do dashboard e configurar o hash correspondente.
- [ ] Enviar o arquivo da logo (horizontal) assim que o caminho for indicado pela implementação.
