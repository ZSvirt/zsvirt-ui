import { UploadSessionPolicyRegistry } from './upload-session-policy.registry'

describe('UploadSessionPolicyRegistry', () => {
  it.each(['image', 'storagePackage', 'migrationServicePackage'] as const)(
    'keeps the existing recovery and retry behavior by default for %s',
    uploadType => {
      const registry = new UploadSessionPolicyRegistry()

      expect(registry.resolve(uploadType)).toEqual({
        uploadType,
        recovery: 'enabled',
        failedLongJobHandling: 'retry'
      })
    }
  )

  it('resolves a feature-owned policy without changing other upload types', () => {
    const registry = new UploadSessionPolicyRegistry()
    const policy = {
      uploadType: 'platformServicePackage',
      recovery: 'disabled',
      failedLongJobHandling: 'terminal'
    } as const

    registry.register(policy)

    expect(registry.resolve('platformServicePackage')).toBe(policy)
    expect(registry.resolve('image')).toEqual({
      uploadType: 'image',
      recovery: 'enabled',
      failedLongJobHandling: 'retry'
    })
  })

  it('rejects a second policy owner for the same upload type', () => {
    const registry = new UploadSessionPolicyRegistry()
    const policy = {
      uploadType: 'platformServicePackage',
      recovery: 'disabled',
      failedLongJobHandling: 'terminal'
    } as const

    registry.register(policy)
    registry.register(policy)

    expect(() =>
      registry.register({
        ...policy
      })
    ).toThrow('Upload session policy is already registered for platformServicePackage')
  })
})
