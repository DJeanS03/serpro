/** Converte o Base64 cru da chave privada para PEM válido */
export function pemFromRawB64(rawB64: string, label = 'PRIVATE KEY'): string {
  const clean = rawB64.replace(/\s+/g, '');
  const lines = clean.match(/.{1,64}/g)?.join('\n') ?? clean;
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----`;
}
