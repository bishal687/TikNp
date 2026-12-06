import { Injectable } from '@nestjs/common'
import { MetricsRegistry, Counter, Gauge, Histogram } from './prom-lite'

@Injectable()
export class MetricsService {
  readonly registry = new MetricsRegistry()

  readonly httpRequestsTotal = this.registry.register(new Counter('AVYRA_http_requests_total', 'Total HTTP requests', ['method', 'route', 'status']))
  readonly httpRequestDuration = this.registry.register(new Histogram('AVYRA_http_request_duration_seconds', 'HTTP request duration in seconds', ['method', 'route', 'status']))
  readonly httpErrorsTotal = this.registry.register(new Counter('AVYRA_http_errors_total', 'Total HTTP error responses', ['method', 'route', 'status']))
  readonly authFailuresTotal = this.registry.register(new Counter('AVYRA_auth_failures_total', 'Authentication failures', ['type']))
  readonly rateLimitEventsTotal = this.registry.register(new Counter('AVYRA_rate_limit_events_total', 'Rate limit events', ['scope']))
  readonly dbQueryErrorsTotal = this.registry.register(new Counter('AVYRA_db_query_errors_total', 'Database query errors', ['operation']))
  readonly redisErrorsTotal = this.registry.register(new Counter('AVYRA_redis_errors_total', 'Redis errors', ['operation']))
  readonly wsConnections = this.registry.register(new Gauge('AVYRA_ws_connections', 'Active WebSocket connections', ['namespace']))
  readonly wsDisconnectsTotal = this.registry.register(new Counter('AVYRA_ws_disconnects_total', 'WebSocket disconnects', ['namespace']))
  readonly wsEventFailuresTotal = this.registry.register(new Counter('AVYRA_ws_event_failures_total', 'WebSocket event failures', ['namespace', 'event']))

  readonly liveActiveSessions = this.registry.register(new Gauge('AVYRA_live_active_sessions', 'Active live sessions'))
  readonly liveSessionTransitionsTotal = this.registry.register(new Counter('AVYRA_live_session_transitions_total', 'Live session transitions', ['from', 'to']))
  readonly livePublisherStateTotal = this.registry.register(new Counter('AVYRA_live_publisher_state_events_total', 'Publisher state events', ['state']))
  readonly liveViewerStateTotal = this.registry.register(new Counter('AVYRA_live_viewer_state_events_total', 'Viewer state events', ['state']))
  readonly liveWebrtcIceFailuresTotal = this.registry.register(new Counter('AVYRA_live_webrtc_ice_failures_total', 'WebRTC ICE failures reported'))
  readonly liveWebrtcReconnectAttemptsTotal = this.registry.register(new Counter('AVYRA_live_webrtc_reconnect_attempts_total', 'WebRTC reconnect attempts reported'))
  readonly liveHlsPlaybackErrorsTotal = this.registry.register(new Counter('AVYRA_live_hls_playback_errors_total', 'HLS playback errors reported'))
  readonly liveNodeHealth = this.registry.register(new Gauge('AVYRA_live_node_health', 'Streaming node health status (1 healthy, 0 unhealthy)', ['status']))
  readonly liveNodeAssignmentFailuresTotal = this.registry.register(new Counter('AVYRA_live_node_assignment_failures_total', 'Node assignment failures'))
  readonly liveRecoveryEventsTotal = this.registry.register(new Counter('AVYRA_live_recovery_events_total', 'Live recovery events', ['type', 'result']))
  readonly mediamtxReachable = this.registry.register(new Gauge('AVYRA_mediamtx_reachable', 'MediaMTX reachable (1=yes,0=no)'))
  readonly mediamtxHealthChecksTotal = this.registry.register(new Counter('AVYRA_mediamtx_health_checks_total', 'MediaMTX health checks', ['status', 'issue']))

  readonly giftTransactionsTotal = this.registry.register(new Counter('AVYRA_gift_transactions_total', 'Gift transaction attempts', ['result']))
  readonly walletTransactionErrorsTotal = this.registry.register(new Counter('AVYRA_wallet_transaction_errors_total', 'Wallet transaction errors', ['operation']))
  readonly duplicateTransactionPreventionTotal = this.registry.register(new Counter('AVYRA_duplicate_transaction_prevention_total', 'Duplicate transaction prevention events', ['type']))
  readonly chatDeliveryFailuresTotal = this.registry.register(new Counter('AVYRA_chat_delivery_failures_total', 'Chat delivery failures'))
  readonly notificationDeliveryFailuresTotal = this.registry.register(new Counter('AVYRA_notification_delivery_failures_total', 'Notification delivery failures', ['channel']))
  readonly viewerPresenceCleanupFailuresTotal = this.registry.register(new Counter('AVYRA_viewer_presence_cleanup_failures_total', 'Viewer presence cleanup failures'))

  render(): string { return this.registry.metrics() }
}

