import 'dotenv/config';

const flag = (v?: string) => /^(1|true|yes|on)$/i.test(v || '');

export const env = {
  port: +(process.env.PORT || 3001),
  production: process.env.NODE_ENV === 'production',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  fallbacks: (process.env.ANTHROPIC_FALLBACKS || 'default').toLowerCase() !== 'off',
  firecrawlKey: process.env.FIRECRAWL_API_KEY || '',
  gmailEnabled: flag(process.env.GMAIL_ENABLED),
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirect: process.env.GOOGLE_REDIRECT_URI || `http://localhost:${process.env.PORT || 3001}/api/gmail/callback`,
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  /* Conversation capture from team members' Google accounts (needs the Google OAuth client above). */
  captureEnabled: flag(process.env.TEAM_CAPTURE_ENABLED),
  captureIntervalMin: Math.max(5, +(process.env.CAPTURE_INTERVAL_MINUTES || 15) || 15),
  captureDays: Math.min(180, Math.max(1, +(process.env.CAPTURE_LOOKBACK_DAYS || 30) || 30)),
  tokenKey: process.env.TOKEN_ENCRYPTION_KEY || '',
};
