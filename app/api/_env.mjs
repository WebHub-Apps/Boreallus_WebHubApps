// Which keys does the app have? This file only answers yes or no.
// It runs on the server. The "_" in its name means it has no web address of its own.
// Never return, print or log a value from process.env here.

// The names match .env.example exactly.
const SERVICES = {
  app: ['APP_URL', 'ADMIN_EMAIL'],
  database: ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'],
  ai: ['ANTHROPIC_API_KEY'],
  email: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
  payments: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
};

// Boreallis starts with one AI, so these can stay empty without being reported as missing.
const OPTIONAL = ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'PERPLEXITY_API_KEY', 'ANTHROPIC_MODEL'];

export const ENV_NAMES = [...Object.values(SERVICES).flat(), ...OPTIONAL];

// A key that is only spaces counts as missing.
const isSet = name => Boolean(process.env[name]?.trim());

export function getEnvReadiness() {
  const ready = {};
  for (const [service, names] of Object.entries(SERVICES)) {
    ready[service] = names.every(isSet);
  }
  const missing = Object.values(SERVICES).flat().filter(name => !isSet(name));
  return { ready, missing };
}
