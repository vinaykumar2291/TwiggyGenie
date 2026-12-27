import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET || 'twiggy-genie-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  evalTokenExpiresIn: process.env.EVAL_TOKEN_EXPIRES_IN || '2h',
  previewTtlSeconds: Number(process.env.PREVIEW_TTL_SECONDS || 300),
  highValueThreshold: Number(process.env.HIGH_VALUE_THRESHOLD || 2000),
  deliveryFeeFlat: Number(process.env.DELIVERY_FEE_FLAT || 35),
  taxRate: Number(process.env.TAX_RATE || 0.05),
  enforceOpenHours: process.env.ENFORCE_OPEN_HOURS !== 'false',
  openAiApiKey: process.env.OPENAI_API_KEY || '',
  openAiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openAiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
};
