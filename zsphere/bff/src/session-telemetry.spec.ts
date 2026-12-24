import { redactSessionTelemetry } from './session-telemetry'

const session = 'a1'.repeat(16)

describe('session credentials in exported telemetry', () => {
  it('removes incoming session headers and successful authentication breadcrumbs from a later database error', () => {
    const event = {
      request: {
        url: '/api/cube/config',
        headers: { 'X-Session-Id': session, 'content-type': 'application/json' }
      },
      exception: { values: [{ type: 'SequelizeConnectionError', value: 'Database unavailable' }] },
      breadcrumbs: [
        {
          category: 'http',
          data: {
            url: `http://mn.example.test/zstack/v1/accounts/sessions/${session}/valid`,
            status_code: 200
          }
        },
        {
          category: 'http',
          data: {
            url: `http://mn.example.test/zstack/v1/accounts/sessions/${session}/renew`,
            status_code: 200
          }
        }
      ]
    }
    const result = redactSessionTelemetry(event)
    expect(JSON.stringify(result)).not.toContain(session)
    expect(result.exception).toEqual(event.exception)
    expect(result.request.headers['content-type']).toBe('application/json')
    expect(result.breadcrumbs[1].data).toEqual({
      url: 'http://mn.example.test/zstack/v1/accounts/sessions/[Filtered]/renew',
      status_code: 200
    })
    expect(event.request.headers['X-Session-Id']).toBe(session)
  })

  it('sanitizes transaction span descriptions, nested request data and authorization without removing diagnostic identifiers', () => {
    const resourceUuid = 'b2'.repeat(16)
    const event = {
      type: 'transaction',
      transaction: 'POST /api/cube/config',
      spans: [
        {
          description: `PUT http://mn.example.test/zstack/v1/accounts/sessions/${session}/renew`,
          data: {
            'http.request.header.authorization': `OAuth ${session}`,
            request: { sessionUuid: session }
          }
        }
      ],
      extra: {
        resourceUuid,
        sessionId: session,
        headers: {
          Authorization: `OAuth ${session}`,
          Cookie: 'zs_session=secret',
          'set-cookie': 'secret'
        }
      }
    }
    const result = redactSessionTelemetry(event)
    expect(JSON.stringify(result)).not.toContain(session)
    expect(JSON.stringify(result)).not.toContain('secret')
    expect(result.transaction).toBe(event.transaction)
    expect(result.extra.resourceUuid).toBe(resourceUuid)
    expect(result.spans[0].description).toContain('/accounts/sessions/[Filtered]/renew')
  })
})
