Sprint 2 — UX dos endpoints

2.1 ZIP com os dois PDFs

Endpoint: GET /pgdasd/declaracoes/:numero/pdfs.zip

Comportamento: gera ZIP em memória com recibo-...pdf e declaracao-...pdf e faz stream.
Aceite: download único gera um .zip válido com os 2 arquivos.

2.2 Listagem “flat” e limpa para UI

Padronizar saída de /pgdasd/declaracoes?anoCalendario=YYYY em formato fácil de iterar:
[{ periodoApuracao, numeroDeclaracao, dataHoraTransmissao }].
Aceite: retorno é um array plano, sem precisar navegar em níveis.

2.3 Endpoint conveniência “tudo de um ano”

GET /pgdasd/declaracoes/:ano/download (opcionalmente ?zip=1).

Faz as chamadas em série/concorrente com limite, e devolve ZIP com todos os PDFs do ano que existirem.
Aceite: ano com N declarações → ZIP com até 2N PDFs (ou mensagem clara se vazio).

Sprint 3 — Robustez (prod-ready)

3.1 Timeouts & retries

Timeouts explícitos (ex.: 30s) + retries exponenciais curtos (ex.: 2 tentativas) somente em erros transitórios (5xx, ECONNRESET/ETIMEDOUT).
Aceite: forçar um timeout simulado → ver retry e mensagem final 504 se persistir.

3.2 Refresh de token automático on-401

Ao pegar 401 no /Consultar, renovar token uma vez e repetir a chamada.
Aceite: simular token expirado → primeira falha 401 → renova → segunda tentativa 200.

3.3 Circuit breaker simples

Se 5 falhas seguidas no SERPRO em <1 min, abrir “circuito” por 30s (responder 503) e logar.
Aceite: simular falhas → ver 503 com aviso de circuito aberto.

Sprint 4 — Segurança & Observabilidade

4.1 Proteção de endpoints

API Key (x-api-key) ou JWT interno para /pgdasd/*.
Aceite: sem API key → 401; com key correta → 200.

4.2 X-Request-Tag + correlação

Gerar tag estável (ex.: PGDASD-<autor7>-<contrib7>-<FUNC>-<ts>).

Logar responseId e responseDateTime da SERPRO junto com a tag.
Aceite: logs mostram tag + responseId para toda chamada.

4.3 Headers de segurança

helmet, rate-limit básico.
Aceite: respostas HTTP incluem cabeçalhos seguros; excesso de requisições → 429.

Sprint 5 — DX & Docs

5.1 Swagger/OpenAPI

Documentar /pgdasd/* com exemplos de requisição e resposta.
Aceite: GET /docs exibe os contratos e permite testar.

5.2 Coleção de testes

Pasta requests/*.http (REST Client) com exemplos: auth, listar, última, baixar PDF, baixar ZIP.
Aceite: time consegue repetir todos os fluxos pelo VS Code em 1 clique.

Sprint 6 — Testes

6.1 Unit tests

AuthService (mock axios): sucesso, 401→refresh, erro 4xx/5xx.

PgdasdService: serialização do dados, parse do dados (string→objeto).
Aceite: cobertura mínima 80% nesses serviços; todos os testes verdes.

6.2 E2E

Subir app com .env real e validar: listar por ano e baixar 1 PDF (mock opcional do SERPRO para CI).
Aceite: pipeline roda e passa em ambiente de CI (com secrets de teste).

Sprint 7 — Deploy & Operação

7.1 Start estável (OpenSSL legacy)

Fixar NODE_OPTIONS=--openssl-legacy-provider no script de start.
Aceite: restart frio → /health/auth = { ok: true } sem setar env manual.

7.2 Contêiner (opcional)

Dockerfile com node:18 (ou 20) e montagem do PFX via volume/secret.
Aceite: docker run com volume do PFX → endpoints funcionando.

7.3 Segredos

Trocar .env local por cofre (ex.: Azure Key Vault, AWS Secrets Manager) quando for prod.
Aceite: app sobe em prod sem .env plano.

Sprint 8 — Qualidade de vida

8.1 Nomes de arquivo padronizados

recibo-pgdasd-{numero}.pdf, declaracao-pgdasd-{numero}.pdf com fallback se a SERPRO não enviar nomeArquivo.
Aceite: downloads sempre vêm com nomes consistentes.

8.2 Cache leve de listagens

Cache em memória por (ex.) 5 min para /declaracoes?ano=YYYY (evita bater à toa).
Aceite: segunda chamada em <5 min retorna cache (X-Cache-Hit: 1).

8.3 Internacionalização de mensagens

Mapear códigos [Aviso-PGDASD-*] para mensagens amigáveis.
Aceite: quando não há declaração, resposta é 200 com mensagem clara.

Entregável final

Endpoints: listar, última, PDF individual, ZIP com ambos, “tudo do ano”.

Autenticação e mTLS automáticos, resilientes, com logs de correlação.

Documentação Swagger + coleções REST Client.

Testes (unit + e2e) e pipeline prontos.

Segurança e rate-limit básicos.

Se quiser, já começo pelo ZIP (Sprint 2.1) e te entrego com critério de aceite de download em 1 endpoint. Quer que eu implemente esse primeiro?


antes de irmos pra sprint 2, me tire uma dúvida. será feito um front para essa API. dessa forma que estamos fazendo, vai possibilitar ter um botão para baixar esses arquivos pelo navegador?

lembrando que não quero travar um único cnpj pra consulta. então temos que ser bem completos nessa construção.
coisas que tem que ter no front para já pensarmos agora:
- vamos precisar consultar todos os periodos disponíveis para um CNPJ específico
- selecionar um periodo e baixar os dois PDFs dele