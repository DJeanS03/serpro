/* eslint-disable max-classes-per-file */
import { constants, createPrivateKey, KeyObject, privateDecrypt } from 'crypto';
import fs from 'fs';
import path from 'path';
import { pemFromRawB64 } from './pem.util'; // já existe no seu projeto

/**
 * Tipos de diagnóstico (mantidos aqui para este arquivo ser auto-contido).
 */
export interface DecryptFieldError {
  path: string; // Ex.: dadosMeiDasnSimei[0].valor
  reason: string; // Mensagem curta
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

/**
 * Helpers internos
 */
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const stripNulls = (s: string): string => s.replace(/\0/g, '').trim();

/**
 * Carrega a chave privada informando a fonte (env/path/raw_b64) para diagnosticarmos problemas de formatação/ambiente.
 * Regras de precedência (claras e determinísticas):
 *  1) RSA_PRIVATE_KEY_PEM        -> PEM em texto
 *  2) RSA_PRIVATE_KEY_B64        -> Base64 DE UM PEM (decodifica e valida "BEGIN")
 *  3) RSA_PRIVATE_KEY_PATH       -> caminho para arquivo .pem
 *  4) RSA_PRIVATE_KEY_RAW_B64    -> Base64 CRU (DER) -> converte para PEM via pemFromRawB64
 */
export function loadPrivateKeyWithInfo(): {
  key: KeyObject;
  info: KeyLoadInfo;
} {
  const passphrase = process.env.RSA_PRIVATE_KEY_PASSPHRASE;
  const hasPassphrase = typeof passphrase === 'string' && passphrase.length > 0;

  // 1) PEM em texto
  const pemText = process.env.RSA_PRIVATE_KEY_PEM;
  if (typeof pemText === 'string' && pemText.includes('BEGIN')) {
    const key = createPrivateKey({ key: pemText, passphrase });
    return { key, info: { source: 'env_pem', hasPassphrase } };
  }

  // 2) PEM em Base64 (não é o raw DER; é o texto PEM codificado em base64)
  const pemB64 = process.env.RSA_PRIVATE_KEY_B64;
  if (typeof pemB64 === 'string' && pemB64.length > 0) {
    const decoded = Buffer.from(pemB64, 'base64').toString('utf8');
    if (decoded.includes('BEGIN')) {
      const key = createPrivateKey({ key: decoded, passphrase });
      return { key, info: { source: 'env_pem_b64', hasPassphrase } };
    }
  }

  // 3) Arquivo PEM
  const keyPath = process.env.RSA_PRIVATE_KEY_PATH;
  if (typeof keyPath === 'string' && keyPath.length > 0) {
    const resolved = path.resolve(keyPath);
    const pemFromFile = fs.readFileSync(resolved, 'utf8');
    const key = createPrivateKey({ key: pemFromFile, passphrase });
    return { key, info: { source: 'file_pem', hasPassphrase } };
  }

  // 4) RAW B64 -> PEM
  const rawB64 = process.env.RSA_PRIVATE_KEY_RAW_B64;
  if (typeof rawB64 === 'string' && rawB64.length > 0) {
    const rawDecoded = Buffer.from(rawB64, 'base64').toString('utf8');
    const pem = pemFromRawB64(rawDecoded);
    const key = createPrivateKey({ key: pem, passphrase });
    return { key, info: { source: 'env_raw_b64', hasPassphrase } };
  }

  // Sem fonte válida — falhar cedo ajuda a diagnosticar
  throw new Error(
    'Chave privada não encontrada. Defina RSA_PRIVATE_KEY_PEM, RSA_PRIVATE_KEY_B64, RSA_PRIVATE_KEY_PATH ou RSA_PRIVATE_KEY_RAW_B64.',
  );
}

/**
 * Descriptografa in-place os campos "valor" do payload e retorna estatísticas detalhadas.
 * Mantém o objeto de entrada, mas também retorna a referência para clareza.
 */
export function decryptSerproPayloadWithStats(
  payload: unknown,
  key: KeyObject,
): { data: unknown; stats: DecryptStats } {
  const stats: DecryptStats = {
    totalValorFields: 0,
    decryptedFields: 0,
    errors: [],
    padding: 'RSA_PKCS1_PADDING',
  };

  const walk = (node: unknown, pathSeg: string): void => {
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${pathSeg}[${idx}]`));
      return;
    }
    if (!isPlainObject(node)) return;

    for (const [prop, val] of Object.entries(node)) {
      const childPath = pathSeg ? `${pathSeg}.${prop}` : prop;

      if (prop === 'valor' && typeof val === 'string') {
        stats.totalValorFields += 1;

        try {
          const buf = Buffer.from(val, 'base64');
          if (!Number.isFinite(buf.length) || buf.length < 64) {
            stats.errors.push({
              path: childPath,
              reason:
                'ciphertext demasiado curto (base64 inválido ou dado corrompido)',
              ciphertextBytes: buf.length,
            });
            continue;
          }

          const plain = privateDecrypt(
            { key, padding: constants.RSA_PKCS1_PADDING },
            buf,
          );

          // eslint-disable-next-line no-param-reassign
          (node as Record<string, unknown>)[prop] = stripNulls(
            plain.toString('utf8'),
          );
          stats.decryptedFields += 1;
        } catch (e) {
          const reason =
            e instanceof Error
              ? e.message
              : 'erro desconhecido no privateDecrypt';
          stats.errors.push({ path: childPath, reason });
        }
        continue;
      }

      // Recursivo para objetos/arrays aninhados
      walk(val, childPath);
    }
  };

  walk(payload, '');

  return { data: payload, stats };
}

/**
 * Wrapper de conveniência, mantendo compatibilidade com usos antigos:
 *  - Se a chave não for passada, carrega do ambiente.
 *  - Retorna somente o payload decriptado (sem métricas).
 */
export function decryptSerproPayload(
  payload: unknown,
  keyOpt?: KeyObject,
): unknown {
  const key = keyOpt ?? loadPrivateKeyWithInfo().key;
  const { data } = decryptSerproPayloadWithStats(payload, key);
  return data;
}
