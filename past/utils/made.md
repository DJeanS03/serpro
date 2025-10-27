perfeito — aqui vai um resumo enxuto + “kit de continuidade” com tudo que acertamos, o que faltava, os erros que vimos e os artefatos prontos ( .env final, requisições do REST Client e exemplos de curl/payloads ) pra quem pegar a bola continuar sem tropeçar.

1) Objetivo do trabalho

Somar ao backend (já usado para Consulta de Faturamento) um braço para baixar PGDAS-D (declaração + recibo em PDF) via Integra Contador, e opcionalmente DAS/extrato.

Resultado: um dossiê completo por competência (números + documentos oficiais).

2) Diferenças cruciais entre os dois produtos

Consulta de Faturamento (já funcionando):

Auth: POST https://gateway.apiserpro.serpro.gov.br/token com Authorization: Basic base64(key:secret).

Base legal: consentimento LGPD (tokenAutorizacao).

Retorno: números do mês (receitas por grupo, RBA, total DAS, rateio por tributo/estabelecimento).

Integra Contador (PGDAS):

Auth: SAPI + mTLS (e-CNPJ) → POST https://autenticacao.sapi.serpro.gov.br/authenticate
Headers: Authorization: Basic base64(key:secret) e Role-Type: TERCEIROS; body grant_type=client_credentials.
Retorno: 2 tokens → access_token (Bearer) e jwt_token.

Chamada de serviço: sempre POST https://gateway.apiserpro.serpro.gov.br/integra-contador/v1/Consultar
Headers: Authorization: Bearer <access_token> e jwt_token: <jwt_token>; body envelopado (com idSistema, idServico e dados em string JSON).

Base legal: procuração e-CAC (no seu caso: temos um instrumento “todos os serviços”, ok).

3) O que estava bloqueando e como corrigimos

400 Unsupported grant_type → você estava chamando /token (gateway); Integra usa SAPI /authenticate + mTLS.

400 “Não foi possível identificar um certificado digital válido.” → o SAPI não recebeu o e-CNPJ via mTLS.

Solução: usar o PFX/P12 A1 da contratante, configurado no REST Client (ou curl com --cert-type P12).

401 Invalid Credentials na /Consultar → o Authorization: Bearer estava com o base64(key:secret), não com o access_token do SAPI; o jwt_token também não era o JWT do SAPI.

PowerShell “nested brace” / parser → ao injetar JSON no --data numa linha, o PowerShell/curl se perdem.

Solução: usar arquivo JSON (--data-binary @payload.json) ou REST Client.

4) Arquivos/códigos que já deixamos prontos
4.1 .env (final para os dois produtos)
# === SERPRO OAuth (Consulta Faturamento) ===
SERPRO_HOST=https://gateway.apiserpro.serpro.gov.br
SERPRO_TOKEN_PATH=/token
SERPRO_CLIENT_B64=
SERPRO_DEFAULT_TIMEOUT_MS=45000

# === Integra Contador / PGDAS (autenticação SAPI + mTLS) ===
INTEGRA_AUTH_HOST=https://autenticacao.sapi.serpro.gov.br
INTEGRA_AUTH_PATH=/authenticate
INTEGRA_CLIENT_B64=
INTEGRA_ROLE_TYPE=TERCEIROS
INTEGRA_DEFAULT_TIMEOUT_MS=45000

# === Integra Contador / Gateway (rota única de dados) ===
INTEGRA_GW_HOST=https://gateway.apiserpro.serpro.gov.br
INTEGRA_CONSULTAR_PATH=/integra-contador/v1/Consultar

# === Chave privada (cripto da Consulta de Faturamento) ===
RSA_PRIVATE_KEY_PATH=./secrets/chave-privada.pem
RSA_PRIVATE_KEY_PASSPHRASE=


Importante

INTEGRA_CLIENT_B64 = base64(ConsumerKey:ConsumerSecret) do Integra (sem aspas).

O PFX do e-CNPJ A1 da contratante é obrigatório no mTLS do SAPI.

4.2 REST Client – tests/integra-pgdas.http (autenticar + consultar por número)
###############################################
# Integra Contador (PGDAS) – Fluxo via REST Client
# Pré: configure mTLS (VS Code Settings JSON):
# "rest-client.certificates": [
#   { "host": "autenticacao.sapi.serpro.gov.br",
#     "pfx": "C:/.../seu-ecnpj.pfx",
#     "passphrase": "SENHA_DO_PFX" }
# ]
###############################################

@auth_host = {{$dotenv INTEGRA_AUTH_HOST}}
@auth_path = {{$dotenv INTEGRA_AUTH_PATH}}
@integra_client_b64 = {{$dotenv INTEGRA_CLIENT_B64}}
@role_type = {{$dotenv INTEGRA_ROLE_TYPE}}

@gw_host = {{$dotenv INTEGRA_GW_HOST}}
@consultar_path = {{$dotenv INTEGRA_CONSULTAR_PATH}}

# CNPJs
@cnpj_contratante = 11156091000175
@cnpj_procurador = 11156091000175
@cnpj_outorgante = 26931011000189

# Número de declaração PGDAS-D (17 dígitos) se já souber
@numero_declaracao = 00000000202508001

### 1) Auth SAPI (gera Bearer + JWT)
# @name integra_auth
POST {{auth_host}}{{auth_path}}
Authorization: Basic {{integra_client_b64}}
Role-Type: {{role_type}}
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials

> {%
try {
  const body = JSON.parse(response.body);
  client.global.set("integra_access_token", body.access_token);
  client.global.set("integra_jwt_token", body.jwt_token);
  client.log(`Tokens capturados? access=${!!body.access_token} jwt=${!!body.jwt_token}`);
} catch (e) {
  client.log("Falha ao ler resposta de auth: " + e.message);
}
%}

### 2) (sanity) ver tokens presentes
# @name check_tokens
GET https://httpbin.org/anything
Authorization: Bearer {{integra_access_token}}
jwt_token: {{integra_jwt_token}}

> {%
client.test("access_token setado", () => client.assert(!!client.global.get("integra_access_token")));
client.test("jwt_token setado", () => client.assert(!!client.global.get("integra_jwt_token")));
%}

### 3) PGDAS-D: Consultar declaração + recibo por número (CONSDECREC15)
# @name pgdas_consultar_declaracao_recibo
POST {{gw_host}}{{consultar_path}}
Authorization: Bearer {{integra_access_token}}
jwt_token: {{integra_jwt_token}}
Content-Type: application/json

{
  "contratante": { "cnpj": "{{cnpj_contratante}}" },
  "autorPedidoDados": { "cpfCnpj": "{{cnpj_procurador}}" },
  "contribuinte": { "cnpj": "{{cnpj_outorgante}}" },
  "pedidoDados": {
    "idSistema": "PGDASD",
    "idServico": "CONSDECREC15",
    "versaoSistema": "1.0",
    "dados": "{\"numeroDeclaracao\":\"{{numero_declaracao}}\"}"
  }
}

> {%
client.test("Status 2xx/3xx", () => client.assert(response.status >= 200 && response.status < 400, "Status: " + response.status));
try {
  const body = JSON.parse(response.body);
  const dados = body.data || body.dados || body;
  const dec = dados?.declaracao?.pdf;
  const rec = dados?.recibo?.pdf;
  client.test("Tem PDF (declaração ou recibo)", () => client.assert(!!dec || !!rec));
  if (dados?.declaracao?.nomeArquivo) client.log("Declaração: " + dados.declaracao.nomeArquivo);
  if (dados?.recibo?.nomeArquivo) client.log("Recibo: " + dados.recibo.nomeArquivo);
} catch (e) {
  client.log("Falha ao ler JSON: " + e.message);
}
%}


Para listar declarações (descobrir numeroDeclaracao), use o mesmo /Consultar mudando apenas idServico para o serviço “consultar por ano” (o ID está na doc do PGDAS-D). O dados costuma levar o ano (e eventualmente o CNPJ/estabelecimento). Depois plugue o numeroDeclaracao no CONSDECREC15.

4.3 curl no PowerShell (sem REST Client)

(a) Auth SAPI — com PFX no arquivo

Dica: no Windows/PowerShell, use uma linha ou quebre com backtick ` (não use ^).

# Gere/valide o base64 "key:secret"
$pair = "SUA_KEY:SUA_SECRET"
$B64 = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($pair))

# Autenticar (mTLS com PFX)
curl.exe -s -v `
  --cert-type P12 `
  --cert "C:/caminho/4b77250718664292.pfx:SENHA_PFX" `
  -H "Authorization: Basic $B64" `
  -H "Role-Type: TERCEIROS" `
  -H "Content-Type: application/x-www-form-urlencoded" `
  --data "grant_type=client_credentials" `
  https://autenticacao.sapi.serpro.gov.br/authenticate `
  > token.json

# Extrair tokens
$tok = Get-Content .\token.json -Raw | ConvertFrom-Json
$ACCESS = $tok.access_token
$JWT    = $tok.jwt_token


(b) Consultar por número (gravando payload em arquivo para evitar “nested brace”)

@'
{
  "contratante": { "cnpj": "11156091000175" },
  "autorPedidoDados": { "cpfCnpj": "11156091000175" },
  "contribuinte": { "cnpj": "26931011000189" },
  "pedidoDados": {
    "idSistema": "PGDASD",
    "idServico": "CONSDECREC15",
    "versaoSistema": "1.0",
    "dados": "{\"numeroDeclaracao\":\"00000000202508001\"}"
  }
}
'@ | Set-Content -Encoding UTF8 payload_consdecl_recibo.json

curl.exe -s -v `
  -H "Authorization: Bearer $ACCESS" `
  -H "jwt_token: $JWT" `
  -H "Content-Type: application/json" `
  --data-binary "@payload_consdecl_recibo.json" `
  https://gateway.apiserpro.serpro.gov.br/integra-contador/v1/Consultar `
  > saida_consdecl_recibo.json


Leitura do retorno:
.\saida_consdecl_recibo.json → esperar campos declaracao.pdf e/ou recibo.pdf (Base64) + nomeArquivo.
Para salvar: converta Base64 → .pdf.

5) Status atual & próximos passos recomendados

Status:

.env ok para os dois produtos (sem aspas nos base64).

PFX (A1) conferido/instalado (tem Client Authentication e Private key).

Ajuste feito: Auth do Integra deve ir ao SAPI /authenticate com mTLS; depois usar os dois tokens no gateway /Consultar.

Os erros que você viu foram de endpoint errado, mTLS ausente e headers/tokens trocados; também teve escape/quoting no PowerShell (corrigido usando arquivo JSON).

Próximos passos (rápidos):

Rodar o auth SAPI (REST Client ou curl) e verificar access_token e jwt_token.

Se não souber o número da declaração, chamar o serviço “consultar por ano” (mesmo /Consultar, outro idServico) para listar as competências → capturar numeroDeclaracao.

Chamar CONSDECREC15 passando numeroDeclaracao → baixar declaração/recibo (PDF em Base64).

(Opcional) Chamar extrato/gerar DAS mudando só idServico.

6) Arquivos criados/modificados no backend (Bloco 2)

src/integra/pgdas.types.ts (tipos fortes, sem any)

src/integra/integra.dto.ts (DTOs de query)

src/integra/integra.service.ts (OAuth Integra + chamadas /Consultar)

src/integra/integra.controller.ts (rotas /pgdas/...)

src/integra/integra.module.ts (módulo Nest)

src/app.module.ts (import do módulo)

.env / .env.example (blocos de Integra/SAPI e Gateway)

Esses arquivos já foram detalhados antes (com código completo e sem any) — basta colar/ajustar os paths/env e está pronto pra subir.

Pronto!

Com este resumo e os arquivos acima, quem assumir consegue:

autenticar no Integra (SAPI+mTLS),

chamar o gateway /Consultar com o idServico correto,

baixar os PDFs de declaração/recibo (e depois DAS),

conciliar com os números da Consulta de Faturamento.

Se ficar algo pendente quando voltar (ex.: serviço exato para “listar por ano/última”), é só pedir que eu deixo as duas requisições montadas com o idServico certo e o payload já no formato.

