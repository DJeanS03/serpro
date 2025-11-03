perfeito — vasculhei teu projeto (`pgdasd-api/pgdasd-api/src/*`) e dá pra atacar em **2 frentes**: (A) parar de mascarar o erro do SERPRO (hoje vira 500 genérico) e (B) habilitar a **delegação B→A→C** na camada de saída (o header/token que falta quando você troca o CNPJ para o da empresa C).

abaixo vai o plano, **sem códigos**, já com os **arquivos exatos** a tocar/criar.

---

# BLOCO A — “Ver o erro real” (observabilidade e propagação)

**Objetivo:** quando o SERPRO negar a consulta (p.ex., falta do token de delegação), sua API deve **propagar o status e o corpo** upstream (401/403/4xx com mensagem) — em vez de explodir em **500 Internal Server Error**.

**Onde hoje acontece o 500:**
`src/serpro/serpro-consulta.service.ts` faz o `this.http.post(...)` sem try/catch; se o Axios receber 401/403 do SERPRO, ele lança e o Nest devolve **500** por padrão.

**Passos (arquivos a alterar/criar):**

1. **Capturar e traduzir AxiosError no serviço de consulta**

   * **Alterar:** `src/serpro/serpro-consulta.service.ts`
   * Ação: envolver a chamada HTTP em captura de erro e, quando houver `error.response`, **relançar** um `HttpException` com `status = error.response.status` e `body = error.response.data`.
   * Benefício: o cliente verá **401/403/422** originais, com o JSON do SERPRO (motivo exato: token ausente/expirado, escopo inválido, etc.).

2. **(Opcional, mas recomendado) Filtro global de exceções para HTTP upstream**

   * **Criar:** `src/common/filters/http-upstream.filter.ts`
   * **Alterar:** `src/main.ts` para registrar o filtro global.
   * Ação: se algum serviço esquecer de tratar AxiosError, o filtro garante a mesma **tradução 1:1** do status/corpo do upstream (SERPRO) para o cliente.
   * Benefício: evita 500 “fantasma”.

3. **Melhor log (sem vazar segredo)**

   * **Alterar:** `src/app.module.ts` (config do `nestjs-pino`)
   * Ação: já há `redact` para `authorization` e `jwt_token`; incluir também o header de delegação (quando existir) para não logar o token no claro (ver BLOCO B).
   * Benefício: logs úteis + seguros.

4. **Mensagens de domínio mais claras**

   * **Alterar:** `src/pgdasd/pgdasd.service.ts`
   * Ação: onde você interpreta `ret.status` do SERPRO, manter mensagens amigáveis (ex.: 204 quando não há períodos), **mas não capturar/abafar** as exceções do serviço SERPRO. Se o SERPRO negar, deixe “subir” como 401/403 com o corpo original.

> Resultado esperado: chamar `/v1/pgdasd/periodos` com o CNPJ **de C** passará a retornar **401/403** com o JSON do SERPRO indicando exatamente o que falta (quase sempre, o header de **delegação**).

---

# BLOCO B — “Delegação B→A→C” (autorização em chamadas de C)

**Objetivo:** quando o `cnpjContribuinte` **não** for o CNPJ de B, a sua API deve **incluir automaticamente** o **header/token de delegação** (emitido a partir do termo B→A), além do `Authorization` e do `jwt_token` de A.

**Onde encaixar no seu código:**

1. **Resolver do token de delegação, por contribuinte**

   * **Criar:** `src/delegacao/delegacao.module.ts` & `src/delegacao/delegacao.service.ts`
   * Função: “dado `cnpjContribuinte`, devolve o **token de delegação** B→A→C (e metadados: escopo, expiração)”.
   * Implementação inicial pode ser **em memória**/arquivo `.json` (rápido para subir); depois, vocês plugam num cofre/DB.

2. **Injeção do header na camada SERPRO**

   * **Alterar:** `src/serpro/serpro-consulta.service.ts`
   * Ação: receber um **parâmetro opcional** `delegacaoToken` e, se presente, **adicionar o header** de delegação na chamada ao SERPRO (nome do header conforme doc do Integra Contador — p.ex., `autenticar_procurador_token`).
   * Benefício: mantém **1 único ponto** que sabe falar com o SERPRO.

3. **Decisão de quando delegar (regra de negócio)**

   * **Alterar:** `src/pgdasd/pgdasd.service.ts`
   * Ação: antes de chamar `SerproConsultaService.consultar(...)`, verificar:

     * se `cnpjContribuinte === <CNPJ de B>` → **sem delegação** (fluxo atual);
     * se **diferente**, chamar o `DelegacaoService` para obter `delegacaoToken` do CNPJ **de C**; se **não houver** ou **expirado**, **retornar 412/422** com mensagem “falta token de delegação para este contribuinte” (nem chama SERPRO).
   * Benefício: evita 401/403 desnecessários e deixa claro o que falta.

4. **Normalização & validação**

   * **Ok**: `src/pgdasd/dto/listar-periodos.dto.ts` já exige **14 dígitos**.
   * **Alterar (opcional):** aceitar `cnpjContratante` no DTO só quando **precisar** sobrepor (ele já é opcional). Em produção, travar o **CNPJ de A** por configuração, não pelo corpo da requisição.

5. **Config & segurança**

   * **Alterar:** `src/config/env.validation.ts`
   * Ação: acrescentar a variável de ambiente com o **nome do header** de delegação (se quiser parametrizar) e **TTL** padrão para cache local de tokens.
   * **Criar (opcional):** `secrets/delegacoes.json` (git-ignorado) para armazenar pares `cnpjContribuinte → token/expiração/escopo` enquanto não integram a gestão de termos.

6. **Auditoria mínima**

   * **Alterar:** `src/pgdasd/pgdasd.controller.ts`
   * Ação: logar (via pino já habilitado) `cnpjOperado`, se a chamada usou **delegação** ou não, e o **CNPJ do procurador (B)** associado.
   * Benefício: rastreabilidade (LGPD/sigilo).

---

## Como isso responde às suas dúvidas

* **“Tenho token para B; por que perguntar do trio A–B–C e escopo PGDAS-D?”**
  Porque o token **de delegação** que o SERPRO exige **não é o mesmo** que você usa para consultar B “direto”. Para operar **C**, o header precisa provar **(i)** A é quem chama, **(ii)** B autorizou A por termo e **(iii)** B tem procuração de **C** **para o serviço PGDAS-D**. Por isso falamos no “trio” e no **escopo** (o SERPRO valida tudo isso no gateway).

* **“Como saber o que está falhando?”**
  Com o **BLOCO A** você vai enxergar o 401/403 do SERPRO com o detalhe (“token ausente/expirado/escopo inválido/procuração inexistente”), em vez de 500.

---

## Resumo (lista rápida de arquivos)

* **Alterar**

  * `src/serpro/serpro-consulta.service.ts` (propagar 4xx do SERPRO + aceitar/injetar header de delegação).
  * `src/pgdasd/pgdasd.service.ts` (decidir quando usar delegação; erro 412/422 se faltar token local; não mascarar upstream).
  * `src/app.module.ts` (redact do novo header; opcional).
  * `src/pgdasd/pgdasd.controller.ts` (logs de auditoria; opcional).
  * `src/config/env.validation.ts` (parametrizações de delegação; opcional).
  * `src/main.ts` (registrar filtro global, se adotar).

* **Criar**

  * `src/common/filters/http-upstream.filter.ts` (fallback p/ traduzir AxiosError → 4xx).
  * `src/delegacao/delegacao.module.ts` e `src/delegacao/delegacao.service.ts` (resolver/armazenar tokens de delegação B→A→C).
  * `secrets/delegacoes.json` (ou outra store) para mapear `CNPJ_de_C → token/expiração/escopo` (até integrar com um cofre/DB).

Com esses 2 blocos, você: (1) passa a **ver** o motivo exato do erro ao consultar **C**, e (2) **injeta** corretamente o **token de delegação** quando o contribuinte não é B — que é o que falta para essa consulta funcionar.
