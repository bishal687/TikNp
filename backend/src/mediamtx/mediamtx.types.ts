export type StreamingHealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'disabled'

export type StreamingIssue =
  | 'reachable'
  | 'unavailable'
  | 'authentication_failure'
  | 'configuration_error'
  | 'network_timeout'
  | 'disabled'

export interface MediaMtxHealthCheck {
  status: StreamingHealthStatus
  issue: StreamingIssue
  reachable: boolean
  message: string
  checkedAt: string
  latencyMs?: number
  api?: {
    endpoint: string
  }
}

export interface IceServerConfig { urls: string | string[]; username?: string; credential?: string }

export interface StreamingEndpointConfig {
  internalApiUrl: string | null
  publicWebrtcBaseUrl: string | null
  publicHlsBaseUrl: string | null
  publicPlaybackBaseUrl: string | null
  publishBaseUrl: string | null
  metricsConfigured: boolean
  externalAuthEnabled: boolean
  iceServers?: IceServerConfig[]
}
