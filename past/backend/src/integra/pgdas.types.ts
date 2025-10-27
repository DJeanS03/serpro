// src/integra/pgdas.types.ts
export interface PdfFile {
  /** Nome sugerido do arquivo, ex.: "PGDASD-DECLARACAO-202508.pdf" */
  nomeArquivo: string;
  /** Conteúdo em Base64 (PDF) */
  pdf: string;
}

export interface DeclaracaoReciboPayload {
  /** PDF da declaração (opcional) */
  declaracao?: PdfFile;
  /** PDF do recibo (opcional) */
  recibo?: PdfFile;
  /** Indica se houve erro no serviço */
  possuiErro?: boolean;
  /** Mensagem (quando a API retornar algum detalhe) */
  mensagem?: string;
}

/** Listagem de competências por ano para um CNPJ */
export interface ListaDeclaracoesAno {
  ano: number;
  /** Competências no formato AAAAMM (ex.: "202508") */
  competencias: string[];
  possuiErro?: boolean;
  mensagem?: string;
}

/** Extrato de DAS (campos mínimos esperados; ampliar conforme a doc) */
export interface ExtratoDas {
  linhaDigitavel?: string;
  vencimento?: string; // ISO date
  valor?: number;
  possuiErro?: boolean;
  mensagem?: string;
}

/** Geração de DAS (resumo do retorno quando aplicável) */
export interface GerarDasResult {
  codigoBarras?: string;
  linhaDigitavel?: string;
  vencimento?: string; // ISO date
  valor?: number;
  possuiErro?: boolean;
  mensagem?: string;
}
