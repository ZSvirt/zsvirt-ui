import { appendFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  PayloadTooLargeException
} from '@nestjs/common'

export const ERROR_COLLECT_MAX_PAYLOAD_BYTES = 256 * 1024

const ERROR_COLLECT_LOG_FILE = 'zstack-ui-error-collect.log'

const isJsonObject = (payload: unknown): payload is Record<string, unknown> => {
  return payload !== null && typeof payload === 'object' && !Array.isArray(payload)
}

const serializePayload = (payload: Record<string, unknown>): string => {
  try {
    return JSON.stringify(payload)
  } catch {
    throw new BadRequestException('Payload must be JSON serializable')
  }
}

@Injectable()
export class ErrorCollectService {
  private readonly logger = new Logger(ErrorCollectService.name)

  async collect(payload: unknown): Promise<string> {
    if (!isJsonObject(payload)) {
      throw new BadRequestException('Payload must be a JSON object')
    }

    const serializedPayload = serializePayload(payload)
    if (Buffer.byteLength(serializedPayload, 'utf8') > ERROR_COLLECT_MAX_PAYLOAD_BYTES) {
      throw new PayloadTooLargeException('Payload exceeds 256 KiB')
    }

    const logDirectory = process.env.LOGGING_PATH ?? join(process.cwd(), 'logs')
    const logPath = join(logDirectory, ERROR_COLLECT_LOG_FILE)
    const record = JSON.stringify({
      ...payload,
      receivedAt: new Date().toISOString()
    })

    try {
      await mkdir(logDirectory, { recursive: true })
      await appendFile(logPath, `${record}\n`, 'utf8')
    } catch (error) {
      this.logger.error(
        'Failed to persist error boundary diagnostics',
        error instanceof Error ? error.stack : String(error)
      )
      throw new InternalServerErrorException('Failed to persist error diagnostics')
    }

    return 'collected'
  }
}
