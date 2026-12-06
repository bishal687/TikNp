import { registerAs } from '@nestjs/config'

export const appConfig = registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3001', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api/v1',
  trustProxyHops: parseInt(process.env.TRUST_PROXY_HOPS ?? '0', 10) || 0,
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174').split(','),
}))

export const adminConfig = registerAs('admin', () => ({
  userIds: (process.env.ADMIN_USER_IDS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
}))

export const databaseConfig = registerAs('database', () => {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is required')
  return { url }
})

export const redisConfig = registerAs('redis', () => ({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  password: process.env.REDIS_PASSWORD ?? undefined,
}))

export const musicConfig = registerAs('music', () => {
  const configuredTimeout = Number.parseInt(process.env.MUSIC_REQUEST_TIMEOUT_MS ?? '8000', 10)
  const configuredCacheTtl = Number.parseInt(process.env.MUSIC_CACHE_TTL_SECONDS ?? '600', 10)
  return {
    enabled: (process.env.MUSIC_ENABLED ?? 'true').trim().toLowerCase() !== 'false',
    requestTimeoutMs: Number.isFinite(configuredTimeout)
      ? Math.min(Math.max(configuredTimeout, 1000), 20_000)
      : 8000,
    cacheTtlSeconds: Number.isFinite(configuredCacheTtl)
      ? Math.min(Math.max(configuredCacheTtl, 1), 86_400)
      : 600,
    userAgent: process.env.MUSIC_USER_AGENT?.trim()
      || 'AVYRA/1.0 (Wikimedia Commons music catalog; self-hosted application)',
  }
})

export const authConfig = registerAs('auth', () => ({
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? '',
  facebookAppId: process.env.FACEBOOK_APP_ID?.trim() ?? '',
  facebookAppSecret: process.env.FACEBOOK_APP_SECRET?.trim() ?? '',
  facebookGraphVersion: process.env.FACEBOOK_GRAPH_VERSION?.trim() || 'v22.0',
}))

export const storageConfig = registerAs('storage', () => ({
  endpoint: process.env.STORAGE_ENDPOINT ?? '',
  publicEndpoint: process.env.STORAGE_PUBLIC_ENDPOINT?.trim() ?? '',
  bucket: process.env.STORAGE_BUCKET ?? '',
  accessKey: process.env.STORAGE_ACCESS_KEY ?? '',
  secretKey: process.env.STORAGE_SECRET_KEY ?? '',
  region: process.env.STORAGE_REGION ?? 'us-east-1',
}))

export const withdrawalConfig = registerAs('withdrawal', () => ({
  policyConfigured: process.env.WITHDRAWAL_POLICY_CONFIGURED === 'true',
  payoutsEnabled: process.env.PAYOUTS_ENABLED === 'true',
  minWithdrawalMinor: parseInt(process.env.MIN_WITHDRAWAL_MINOR ?? '0', 10),
  maxWithdrawalMinor: parseInt(process.env.MAX_WITHDRAWAL_MINOR ?? '0', 10),
}))

export const walletConfig = registerAs('wallet', () => {
  const config = {
    khaltiSecretKey: process.env.KHALTI_SECRET_KEY ?? '',
    khaltiPublicKey: process.env.KHALTI_PUBLIC_KEY ?? '',
    khaltiInitiateUrl: process.env.KHALTI_INITIATE_URL ?? 'https://a.khalti.com/api/v2/epayment/initiate/',
    khaltiLookupUrl: process.env.KHALTI_LOOKUP_URL ?? 'https://a.khalti.com/api/v2/epayment/lookup/',
    esewaMerchantCode: process.env.ESEWA_MERCHANT_CODE ?? 'EPAYTEST',
    esewaSecretKey: process.env.ESEWA_SECRET_KEY ?? '',
    esewaFormUrl: process.env.ESEWA_FORM_URL ?? 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
    esewaStatusUrl: process.env.ESEWA_STATUS_URL ?? 'https://rc-epay.esewa.com.np/api/epay/transaction/status/',
    appBaseUrl: process.env.APP_BASE_URL ?? 'http://localhost:5173',
    apiUrl: process.env.API_BASE_URL ?? 'http://localhost:3001',
    feePercent: parseInt(process.env.WALLET_FEE_PERCENT ?? '10', 10),
    providerTimeoutMs: Math.min(
      Math.max(parseInt(process.env.PAYMENT_PROVIDER_TIMEOUT_MS ?? '5000', 10) || 5000, 100),
      30_000,
    ),
  }
  if (process.env.NODE_ENV === 'production') {
    if (!config.esewaSecretKey || config.esewaMerchantCode === 'EPAYTEST') {
      throw new Error('Production eSewa requires a live merchant code and secret key')
    }
    if (
      config.esewaFormUrl !== 'https://epay.esewa.com.np/api/epay/main/v2/form'
      || config.esewaStatusUrl !== 'https://epay.esewa.com.np/api/epay/transaction/status/'
    ) {
      throw new Error('Production eSewa URLs must use the live epay.esewa.com.np endpoints')
    }
  }
  return config
})

export const postConfig = registerAs('post', () => ({
  maxMediaPerPost: parseInt(process.env.MAX_MEDIA_PER_POST ?? '10', 10),
  minMediaPerPost: parseInt(process.env.MIN_MEDIA_PER_POST ?? '1', 10),
  maxCaptionLength: parseInt(process.env.MAX_CAPTION_LENGTH ?? '4000', 10),
  maxMentions: parseInt(process.env.MAX_MENTIONS ?? '50', 10),
  maxHashtags: parseInt(process.env.MAX_HASHTAGS ?? '30', 10),
  maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_BYTES ?? '104857600', 10),
  uploadExpiresInSeconds: parseInt(process.env.UPLOAD_EXPIRES_IN_SECONDS ?? '900', 10),
  requireVideoProbe: (process.env.REQUIRE_VIDEO_PROBE ?? 'false').toLowerCase() === 'true',
  allowedImageMimeTypes: (process.env.ALLOWED_IMAGE_MIME_TYPES ?? 'image/jpeg,image/png,image/webp,image/gif').split(','),
  allowedVideoMimeTypes: (process.env.ALLOWED_VIDEO_MIME_TYPES ?? 'video/mp4,video/quicktime,video/webm').split(','),
}))

export const mediamtxConfig = registerAs('mediamtx', () => ({
  apiBaseUrl: (process.env.MEDIAMTX_API_URL ?? '').trim(),
  apiUsername: (process.env.MEDIAMTX_API_USERNAME ?? '').trim(),
  apiPassword: process.env.MEDIAMTX_API_PASSWORD ?? '',
  metricsUrl: (process.env.MEDIAMTX_METRICS_URL ?? '').trim(),
  publicWebrtcBaseUrl: (process.env.MEDIAMTX_PUBLIC_WEBRTC_BASE_URL ?? '').trim(),
  publicHlsBaseUrl: (process.env.MEDIAMTX_PUBLIC_HLS_BASE_URL ?? '').trim(),
  publicPlaybackBaseUrl: (process.env.MEDIAMTX_PUBLIC_PLAYBACK_BASE_URL ?? '').trim(),
  publishBaseUrl: (process.env.MEDIAMTX_PUBLISH_BASE_URL ?? '').trim(),
  requestTimeoutMs: parseInt(process.env.MEDIAMTX_REQUEST_TIMEOUT_MS ?? '5000', 10),
  readTokenTtlSeconds: Math.min(Math.max(parseInt(process.env.LIVE_READ_TOKEN_TTL_SECONDS ?? '120', 10) || 120, 30), 300),
  enabled: (process.env.MEDIAMTX_ENABLED ?? 'true').toLowerCase() !== 'false',
  externalAuthEnabled: (process.env.MEDIAMTX_EXTERNAL_AUTH_ENABLED ?? 'false').toLowerCase() === 'true',
  externalAuthUrl: (process.env.MEDIAMTX_EXTERNAL_AUTH_URL ?? '').trim(),
  hookSecret: process.env.MEDIAMTX_HOOK_SECRET?.trim() ?? '',
  allowInsecureHookInDev: (process.env.MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV ?? 'false').toLowerCase() === 'true',
  webrtcHttpPort: (process.env.MEDIAMTX_WEBRTC_HTTP_PORT ?? '8889').trim(),
  webrtcUdpPort: (process.env.MEDIAMTX_WEBRTC_UDP_PORT ?? '8189').trim(),
  hlsPort: (process.env.MEDIAMTX_HLS_PORT ?? '8888').trim(),
  stunUrls: (process.env.MEDIAMTX_STUN_URLS ?? 'stun:stun.l.google.com:19302').trim(),
  turnUrls: (process.env.MEDIAMTX_TURN_URLS ?? '').trim(),
  turnUsername: (process.env.MEDIAMTX_TURN_USERNAME ?? '').trim(),
  turnCredential: (process.env.MEDIAMTX_TURN_CREDENTIAL ?? '').trim(),
  webrtcIceServersJson: (process.env.MEDIAMTX_WEBRTC_ICE_SERVERS_JSON ?? '').trim(),
}))

