# Resumo completo do que estamos fazendo (e do que falta) — SERPRO, e-CNPJ, RL e rating

## Contexto e objetivo

Somos uma fintech enxuta (chefe/Zé, 2 devs e 1 designer) construindo um **pipeline de rating** que cruza quatro “baldes” de dados:

1. **SERPRO/RFB** (faturamento fiscal via API),
2. **Serasa**,
3. **Junta Comercial** (IA para extrair, inicialmente, o **capital integralizado** do contrato social em PDF),
4. **Google Form** (dados fornecidos pelo cliente).

Ao acionar **“Gerar relatório de rating”**, o sistema deve puxar, normalizar e consolidar essas variáveis e emitir o relatório.

## O que o chefe quer da API do SERPRO (escopo)

* **Integração via API**, não só “painel”.
* **Download automático do faturamento fiscal declarado** (SERPRO/RFB) e **mapeamento** dessas variáveis para a planilha de rating (com cores por fonte).
* **Unificação** com Serasa, Junta e Google Form no **5º balde** consolidado, gerando o rating.
* **Time** deve assumir o contato/integração com as fontes (SERPRO e Serasa), deixando tudo pronto para quando a Alphacode entrar.

## Produtos SERPRO relevantes

* **Consulta Faturamento**: entrega **faturamento declarado + dados cadastrais** via **API**, com **consentimento** do titular no SACD/RFB (é o que precisamos para o rating).
* **Integra Contador** (opcional/complementar): guarda-chuva de APIs fiscais para rotinas mais amplas (e-CAC etc.), se o roadmap exigir.

## Pré-requisitos para contratar e operar

1. **e-CNPJ (Pessoa Jurídica)**

   * É a **identidade digital** da empresa (ICP-Brasil) usada para contratar serviços gov e, quando aplicável, assinar fluxos.
   * **Recomendado para automação:** **e-CNPJ A1 (Arquivo, 1 ano)** — prático para backend/24×7.
   * Preço indicado na Loja SERPRO (referência no chat): **\~R\$ 218** (valor pode variar).
2. **Perfis na Área do Cliente SERPRO**

   * **Representante Legal (RL)** e/ou **Responsável Financeiro Corporativo** são os **únicos** que **podem contratar**.
   * **Produção Técnica** (perfil operacional) **gera/rota as chaves de API** e opera a integração (sem poder de compra).
3. **Consentimento SACD/RFB**

   * Cada CNPJ consultado precisa **autorizar** o compartilhamento (status/validade deve ser tratado no fluxo).

## Situação cadastral da empresa (CNPJ e QSA)

* CNPJ: **26.931.011/0001-89 – COPARTNERS FINTECH FINANÇAS E TECNOLOGIA LTDA** (ativa).
* **QSA** aponta **ALÂNIO MOREIRA DE MENEZES – Sócio-Administrador** (equivale ao **Representante Legal** perante a RFB).
* Observação interna: **Alânio é laranja**; **Zé** é quem de fato lidera a empresa.

## Governança recomendada (evitar riscos)

* **Zé**: **Responsável Financeiro Corporativo** (controle de contratação/custos) e, idealmente, **RL** após regularização societária.
* **Jean (você)**: **Produção Técnica** (opera integrações, **gera/roda chaves**), **sem** poderes de compra.
* **Não é aconselhado** o dev virar **Financeiro** (esse perfil cria despesas/contrata serviços).
* **Se for imprescindível no curto prazo** que você contrate: o RL atual deve **atribuir** a você **Financeiro** **e** **Produção** — mas é exceção, não o desenho desejado.

## O que já podemos entregar **agora** (sem credenciais)

* **Conector SERPRO** preparado (auth pluggable, retries, paginação, tratamento de erros/logs).
* **Mocks realistas** dos payloads e **dicionário de dados** (campo API → variável do rating).
* **Arquitetura dos 4 baldes + merge** no 5º balde e o **botão/CLI “Gerar rating”**.
* **Observabilidade & LGPD** (auditoria por CNPJ, minimização, rate limit).
* **Coleção Postman/OpenAPI** e modelagem do **fluxo de consentimento** (pendente/válido/expirado).

## Caminhos formais para destravar agora

**Caminho rápido (sem mexer na sociedade agora):**

1. Emitir **e-CNPJ A1**.
2. **Alânio (RL no QSA)** acessa a **Área do Cliente SERPRO**, **contrata o “Consulta Faturamento”**.
3. **Atribuir perfis**: **Zé = Financeiro**; **Jean = Produção Técnica**.
4. **Gerar/rotacionar credenciais** e repassar com segurança ao time técnico.
5. **Configurar consentimento SACD** com os CNPJs consultados e **ativar** o conector no pipeline.

**Caminho estruturante (médio prazo):**

* **Regularizar o RL** para o **Zé** constar no **QSA** (alteração na **Junta Comercial** + **DBE/REDESIM** para atualizar a RFB). A partir daí, Zé contrata diretamente e mantém governança centralizada.

## Próximos passos objetivos

1. **Decisão do e-CNPJ** (A1 recomendado) e início da emissão.
2. **Acesso do RL atual** à Área do Cliente SERPRO → **contratação** do **Consulta Faturamento**.
3. **Perfis**: Zé (Financeiro) e Jean (Produção).
4. **Entrega técnica**: plugar credenciais, validar consentimento e **rodar o relatório de rating** com o balde SERPRO integrado.
5. **Planejar a regularização societária** para o Zé constar como **RL** (governança).

> Em resumo: pesquisamos o fluxo **fim-a-fim**, definimos **produto**, **pré-requisitos**, **papéis**, **riscos de governança**, **o que dá pra entregar já** e **um roteiro claro** para ativar as consultas e fechar o circuito do nosso **rating**.
