import { Encrypt } from '@/utils/aesCipher'

import {
  callExternalPrimaryStorageActionWithEncryptedRecord,
  decryptExternalPrimaryStorageRequest
} from './external-primary-storage-request-record'

// ExponStorageController.getAccountInfo consumes URI user-info, then form encoding.
const readExponPassword = (url: URL): string => {
  const userInfo = decodeURIComponent(`${url.username}:${url.password}`)
  return decodeURIComponent(userInfo.split(':')[1].replace(/\+/g, ' '))
}

describe('external primary storage request record', () => {
  it('decrypts the password embedded in a URL without changing the original request', () => {
    const encryptedPassword = Encrypt('plain-password')
    const params = {
      url: `http://operator:${encodeURIComponent(encryptedPassword)}@172.25.1.5:80`,
      identity: 'zhps'
    }

    expect(decryptExternalPrimaryStorageRequest(params)).toEqual({
      url: 'http://operator:plain-password@172.25.1.5:80',
      identity: 'zhps'
    })
    expect(params.url).toContain(encodeURIComponent(encryptedPassword))
  })

  it('preserves literal plus and percent through the MN URI and form decoding stages', () => {
    const value = 'fixture+a%2B'
    const params = {
      url: `http://fixture:${encodeURIComponent(Encrypt(`crypt_key_for_v1::${value}`))}@example.invalid:443/pool`
    }
    const result = new URL(decryptExternalPrimaryStorageRequest(params).url)
    // ExponStorageController.getAccountInfo: URI.getUserInfo(), then URLDecoder.decode().
    const userInfo = decodeURIComponent(`${result.username}:${result.password}`)
    const received = decodeURIComponent(userInfo.split(':')[1].replace(/\+/g, ' '))

    expect(received).toBe(value)
  })

  it.each([
    'fixture-crypt_key_for_v1::suffix',
    'crypt_key_for_v1::literal',
    'crypt_key_for_v1::crypt_key_for_v1::literal',
    'fixture@:/?#value'
  ])('preserves the complete framed URL credential %s', value => {
    const encrypted = Encrypt(`crypt_key_for_v1::${value}`)
    const params = {
      url: `http://fixture:${encodeURIComponent(encrypted)}@example.invalid:443/pool`
    }
    const original = params.url
    const restored = new URL(decryptExternalPrimaryStorageRequest(params).url)

    expect(readExponPassword(restored)).toBe(value)
    expect(params.url).toBe(original)
  })

  it.each([
    ['plus and spaces', 'synthetic++ with space'],
    ['URL delimiters', 'synthetic@:/?#%&=+'],
    ['literal percent encoding', 'synthetic%2B%20%252B'],
    ['UTF-8', '合成密码-é-🔐'],
    ['leading and trailing whitespace', ' synthetic\tvalue\n '],
    ['ciphertext as literal input', Encrypt('synthetic-inner-value')],
    ['framed ciphertext as literal input', Encrypt('crypt_key_for_v1::synthetic-inner-value')]
  ])('preserves UTF-8 bytes at the Expon login boundary: %s', (_label, value) => {
    const encrypted = Encrypt(`crypt_key_for_v1::${value}`)
    const params = {
      url: `http://fixture:${encodeURIComponent(encrypted)}@example.invalid:443/pool`
    }
    const original = params.url
    const result = decryptExternalPrimaryStorageRequest(params)
    const restored = readExponPassword(new URL(result.url))

    expect(Buffer.from(restored, 'utf8')).toEqual(Buffer.from(value, 'utf8'))
    expect(new URL(result.url).password).not.toContain('+')
    expect(params.url).toBe(original)
  })

  it.each(['fixture+ %2B%252B中文', Encrypt('fixture-inner')])(
    'preserves unframed encrypted credentials through the existing transport: %s', value => {
      const params = {
        url: `http://fixture:${encodeURIComponent(Encrypt(value))}@example.invalid:443/pool`
      }
      expect(readExponPassword(new URL(decryptExternalPrimaryStorageRequest(params).url))).toBe(value)
    }
  )

  it('rejects malformed URI encoding instead of transmitting a different credential', () => {
    expect(() => decryptExternalPrimaryStorageRequest({
      url: 'http://fixture:invalid%@example.invalid:443/pool'
    })).toThrow(URIError)
  })

  it('decrypts encrypted MDS passwords in config without changing the original request', () => {
    const encryptedPassword = Encrypt('admin@123')
    const params = {
      identity: 'zbs',
      config: JSON.stringify({
        logicalPoolName: 'pool-1',
        mdsUrls: [
          `root:${encryptedPassword}@172.26.212.233:22`,
          'admin:existing-password@172.26.215.165:6666'
        ]
      })
    }

    expect(JSON.parse(decryptExternalPrimaryStorageRequest(params).config)).toEqual({
      logicalPoolName: 'pool-1',
      mdsUrls: ['root:admin@123@172.26.212.233:22', 'admin:existing-password@172.26.215.165:6666']
    })
    expect(params.config).toContain(encryptedPassword)
  })

  it('records the masked request and sends the decrypted request to ZStack', async () => {
    const encryptedPassword = Encrypt('plain-password')
    const params = {
      url: `http://operator:${encodeURIComponent(encryptedPassword)}@172.25.1.5:80`
    }
    const result = { inventory: { uuid: 'primary-storage-uuid' } }
    const action = {
      preAction: jest.fn().mockResolvedValue({
        actionId: 'action-id',
        sessionId: 'session-id',
        apiId: 'api-id',
        apiRecord: { id: 'api-record-id' }
      }),
      call: jest.fn().mockResolvedValue(result),
      recordSuccess: jest.fn().mockResolvedValue(undefined),
      recordFailed: jest.fn().mockResolvedValue(undefined)
    }

    await expect(
      callExternalPrimaryStorageActionWithEncryptedRecord(
        action,
        'DiscoverExternalPrimaryStorageAction',
        params,
        { actionId: 'action-id' }
      )
    ).resolves.toBe(result)

    expect(action.preAction).toHaveBeenCalledWith(
      { actionId: 'action-id' },
      true,
      'DiscoverExternalPrimaryStorageAction',
      { url: 'http://operator:*****@172.25.1.5:80' }
    )
    expect(action.call).toHaveBeenCalledWith(
      { url: 'http://operator:plain-password@172.25.1.5:80' },
      expect.objectContaining({ apiId: 'api-id' }),
      false
    )
    expect(action.recordSuccess).toHaveBeenCalledWith(
      result,
      { id: 'api-record-id' },
      expect.objectContaining({ apiId: 'api-id' })
    )
  })

  it('masks MDS passwords in the recorded config and decrypts them for ZStack', async () => {
    const encryptedPassword = Encrypt('admin@123')
    const params = {
      identity: 'zbs',
      config: JSON.stringify({
        logicalPoolName: 'pool-1',
        mdsUrls: [`root:${encryptedPassword}@172.26.212.233:22`]
      })
    }
    const result = { inventory: { uuid: 'primary-storage-uuid' } }
    const action = {
      preAction: jest.fn().mockResolvedValue({
        actionId: 'action-id',
        sessionId: 'session-id',
        apiId: 'api-id',
        apiRecord: { id: 'api-record-id' }
      }),
      call: jest.fn().mockResolvedValue(result),
      recordSuccess: jest.fn().mockResolvedValue(undefined),
      recordFailed: jest.fn().mockResolvedValue(undefined)
    }

    await callExternalPrimaryStorageActionWithEncryptedRecord(
      action,
      'AddExternalPrimaryStorageAction',
      params,
      { actionId: 'action-id' }
    )

    expect(JSON.parse(action.preAction.mock.calls[0][3].config)).toEqual({
      logicalPoolName: 'pool-1',
      mdsUrls: ['root:*****@172.26.212.233:22']
    })
    expect(JSON.parse(action.call.mock.calls[0][0].config)).toEqual({
      logicalPoolName: 'pool-1',
      mdsUrls: ['root:admin@123@172.26.212.233:22']
    })
  })
})
