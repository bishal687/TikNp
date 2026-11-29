import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common'
import { Request, Response } from 'express'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const res = ctx.getResponse<Response>()
    const req = ctx.getRequest<Request & { requestId?: string }>()
    if (!res || res.headersSent) return

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR
    const body = exception instanceof HttpException ? exception.getResponse() : null
    const message = typeof body === 'string' ? body : (body as any)?.message || (exception as any)?.message || 'Internal server error'
    const safeMessage = status >= 500 ? 'Internal server error' : (Array.isArray(message) ? message : String(message))

    if (status >= 500) {
      this.logger.error(JSON.stringify({ msg: 'http_error', status, path: req?.url, requestId: req?.requestId, error: String((exception as any)?.message ?? exception), stack: String((exception as any)?.stack ?? '').slice(0, 1500) }))
    }

    res.status(status).json({
      success: false,
      message: safeMessage,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: req?.url,
      requestId: req?.requestId,
    })
  }
}
