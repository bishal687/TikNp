import { HttpException, HttpStatus } from '@nestjs/common'

export class MediaMtxConfigurationException extends HttpException {
  constructor(message = 'MediaMTX configuration error') {
    super({ code: 'MEDIAMTX_CONFIGURATION_ERROR', message }, HttpStatus.SERVICE_UNAVAILABLE)
  }
}

export class MediaMtxAuthenticationException extends HttpException {
  constructor(message = 'MediaMTX authentication failed') {
    super({ code: 'MEDIAMTX_AUTHENTICATION_FAILED', message }, HttpStatus.SERVICE_UNAVAILABLE)
  }
}

export class MediaMtxUnavailableException extends HttpException {
  constructor(message = 'MediaMTX unavailable') {
    super({ code: 'MEDIAMTX_UNAVAILABLE', message }, HttpStatus.SERVICE_UNAVAILABLE)
  }
}

export class MediaMtxTimeoutException extends HttpException {
  constructor(message = 'MediaMTX request timed out') {
    super({ code: 'MEDIAMTX_TIMEOUT', message }, HttpStatus.GATEWAY_TIMEOUT)
  }
}