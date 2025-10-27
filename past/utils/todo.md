perfeito. aqui vai um **plano em 5 blocos** (estratégico e acionável) para adicionar o módulo de **PGDAS (Integra Contador)** ao seu backend — sem código.

# Bloco 1 — Habilitação & Fundamentos (credenciais, procuração, escopos)

**Objetivo:** garantir base legal/técnica para consumir PGDAS via Integra Contador.

- **Credenciais**: cadastrar Consumer Key/Secret do Integra Contador em variáveis próprias (separadas do Consulta Faturamento). Definir política de rotação.
- **e-CNPJ A1**: validar cadeia/instalação e acesso no ambiente de execução (container/host). Guardar thumbprint/fingerprint para auditoria.
- **Procuração**: conferir que o CNPJ do cliente outorgou **Simples Nacional – PGDAS-D/DEFIS** (e **Débitos/Geração de DAS** se for emitir/consultar DAS). Mapear quem é procurador por CNPJ.
- **Matriz de escopos por produto**: documentar diferenças “Consentimento LGPD” (faturamento) vs. “Procuração e-CAC” (PGDAS).
- **Definições de sucesso (DoD)**: teste de conectividade OAuth do Integra; checklist de procuração por 1 CNPJ piloto; evidência de cadeia de certificados OK.

# Bloco 2 — Integração de Serviços PGDAS (domínio, endpoints, contratos)

**Objetivo:** disponibilizar as capacidades mínimas do PGDAS no backend.

- **Domínio/Modelos**: padronizar objetos “Competência”, “Declaração”, “Recibo”, “DAS/Extrato”, “Regime de Apuração”.
- **Endpoints-alvo (mínimo viável)**:

  1. **Consultar Última Declaração e Recibo** (retorno: PDFs em Base64 + metadados).
  2. **Consultar Declaração/Recibo por competência (YYYY-MM)**.
  3. **Consultar Declarações por Ano** (para UI/automação).
  4. **(Opcional)** Gerar DAS e Consultar Extrato do DAS.

- **Padrões de resposta**: retornar metadados (competência, data/hora transmissão, hash/fingerprint do PDF, tamanho) e o **link seguro** para download/stream (não logar o Base64).
- **Tratamento de erros**: catálogo de erros mapeados (sem procuração, competência inexistente, credencial inválida, indisponibilidade do provedor) + mensagens acionáveis.
- **DoD**: chamadas funcionando contra ambiente de homologação/produção com 1 CNPJ piloto; respostas normalizadas; erros mapeados.

# Bloco 3 — Armazenamento, Conciliação & Enriquecimento

**Objetivo:** preservar documentos oficiais, amarrar com os números do faturamento e gerar inteligência.

- **Storage de documentos**: guardar PDFs (declaração/recibo/DAS) em repositório criptografado (ex.: S3 com KMS), com naming determinístico: `{cnpj}/{ano}/{mes}/{tipo}.pdf`; incluir **hash SHA-256** e **metadados** (competência, data transmissão, origem).
- **Banco de dados**: tabela **pgdas_declaracoes** (cnpj, competencia, protocolo, regime, flags) e **pgdas_documentos** (tipo, url, hash, tamanho); foreign keys para **consulta_faturamento** por competência.
- **Conciliação automática**: ao baixar PDFs, reconciliar com a **Consulta Faturamento** do mesmo mês (total do DAS, quebra por tributo, receita por grupo). Sinalizar divergências e gerar **status de conformidade**.
- **Cálculos derivados**: com histórico do faturamento, calcular **RBT12** e **RBAA**; registrar no BD; emitir alerta de **sublimite/impedimento** (informativo) e validar no extrato/recibo quando disponível.
- **DoD**: documentos persistidos com hash; vínculo 1:1 com competência; relatório de conciliação por mês (OK/divergente) gerado.

# Bloco 4 — Segurança, LGPD & Observabilidade

**Objetivo:** operar com segurança jurídica e técnica, com rastreabilidade.

- **Segurança de segredos**: `.env` e `/secrets` fora do VCS; segredos em vault; mascaramento em logs; bloqueio de print de Base64.
- **LGPD & trilha de auditoria**: logar **quem** acessou **qual CNPJ/competência**, **quando** e **qual base legal** (procuração/consentimento). Retenção mínima necessária; política de expurgo.
- **Autorização interna**: RBAC por escopo (ex.: operador só consulta; admin gera DAS). Filtrar acesso por CNPJ permitido.
- **Observabilidade**: métricas (taxa de sucesso, latência, tamanho médio dos PDFs), alertas para 4xx/5xx do provedor, circuito de retry/backoff com limites.
- **DoD**: auditoria ativa; métricas em painel; alertas configurados; pentest/checagem básica de exposição de dados.

# Bloco 5 — Entrega, Testes & Go-Live (com rollout seguro)

**Objetivo:** colocar em produção com risco controlado e validação de negócio.

- **Matriz de testes**:

  - **Funcionais**: última declaração, por competência, por ano, geração/consulta de DAS.
  - **Negócio**: conciliação com Consulta Faturamento (totais e tributos), leitura de regime.
  - **Erros**: sem procuração, competência sem declaração, timeouts, PDF inválido.

- **Ambientes & feature flag**: ativar PGDAS para um **grupo piloto** de CNPJs (flag), coletar feedback, expandir gradualmente.
- **Runbooks**: procedimentos de reprocesso (re-download), rotação de chaves, troca de certificado, tratativa de divergência entre PDF e faturamento.
- **Documentação & treinamento**: manual interno (bases legais, passos de suporte, mensagens ao cliente).
- **DoD**: piloto aprovado (NPS interno/cliente), KPIs estáveis, flag habilitada para 100% dos clientes elegíveis.

---

## Entregáveis por bloco (resumo)

1. **Habilitação**: credenciais separadas, e-CNPJ validado, procuração verificada, checklist de escopos.
2. **Integração**: contratos de resposta definidos, endpoints internos publicados, catálogo de erros.
3. **Dados**: storage seguro de PDFs, schema ampliado, conciliação automática e RBT12/RBAA calculados.
4. **Segurança**: LGPD implementada (registro de base legal), logs saneados, observabilidade com alertas.
5. **Go-Live**: testes fechados, feature flag em produção, runbooks prontos e rollout concluído.

Se quiser, transformo esse plano em um **quadro RACI + cronograma** (responsáveis/entradas/saídas) e numa **checklist de aceitação** por endpoint — ainda sem código.
