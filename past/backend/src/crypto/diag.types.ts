export interface DecryptFieldError {
  path: string; // ex.: dadosMeiDasnSimei[0].valor
  reason: string; // mensagem de erro resumida
  ciphertextBytes?: number;
}

export interface DecryptStats {
  totalValorFields: number;
  decryptedFields: number;
  errors: DecryptFieldError[];
  padding: 'RSA_PKCS1_PADDING';
}

export type KeySourceKind =
  | 'env_pem'
  | 'env_pem_b64'
  | 'file_pem'
  | 'env_raw_b64'
  | 'unknown';

export interface KeyLoadInfo {
  source: KeySourceKind;
  hasPassphrase: boolean;
}
