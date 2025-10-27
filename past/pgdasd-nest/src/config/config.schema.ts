import * as Joi from 'joi';

export const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),

  SERPRO_CONSUMER_KEY: Joi.string().required(),
  SERPRO_CONSUMER_SECRET: Joi.string().required(),
  SERPRO_AUTH_URL: Joi.string().uri().required(),
  SERPRO_BASE_URL: Joi.string().uri().required(),
  SERPRO_ROLE_TYPE: Joi.string().valid('TERCEIROS').required(),

  SERPRO_CERT_PFX_PATH: Joi.string().required(),
  SERPRO_CERT_PFX_PASSWORD: Joi.string().required(),

  DEFAULT_CNPJ: Joi.string().length(14).required(),
  REQUEST_TAG_PREFIX: Joi.string().default('PGDASD'),
});
