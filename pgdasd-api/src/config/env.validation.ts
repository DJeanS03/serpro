import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.string().default('3000'),

  CLIENT_ID: z.string().min(1, 'CLIENT_ID é obrigatório'),
  CLIENT_SECRET: z.string().min(1, 'CLIENT_SECRET é obrigatório'),
  ROLE_TYPE: z.string().default('TERCEIROS'),

  TOKEN_URL: z.string().url('TOKEN_URL deve ser URL válida'),
  AUTH_URL: z.string().url('AUTH_URL deve ser URL válida'),
  BASE_URL: z.string().url('BASE_URL deve ser URL válida'),

  // ✅ adicionar o CNPJ do contratante ao schema
  CNPJ_CONTRATANTE: z.string().optional(),

  PFX_PATH: z.string().min(1, 'PFX_PATH é obrigatório'),
  PFX_PASSWORD: z.string().min(1, 'PFX_PASSWORD é obrigatório'),

  REQUEST_TIMEOUT_MS: z.string().default('20000'),
  AUTH_CACHE_TTL_S: z.string().default('270'),
});

export type AppEnv = z.infer<typeof envSchema>;

export const validateEnv = (config: Record<string, unknown>): AppEnv => {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const msg = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${msg}`);
  }
  return parsed.data;
};
