jest.mock('./query/query-special-tree.service', () => ({
  QuerySpecialTreeService: class QuerySpecialTreeService {}
}))

import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql'
import { Test } from '@nestjs/testing'
import { parse, validate } from 'graphql'

import { SpecialTreeResolver } from './special-tree.resolver'

describe('SpecialTree GraphQL schema', () => {
  it('accepts ordering arguments and rejects the removed network kind argument', async () => {
    const testingModule = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule]
    }).compile()
    try {
      const schema = await testingModule.get(GraphQLSchemaFactory).create([SpecialTreeResolver])
      const ordinaryQuery = parse(`{
        networkTreeList(orderBy: "name", orderDirection: "asc") { list { uuid title } }
      }`)
      const removedArgument = parse(`{ networkTreeList(networkKind: ZNS) { list { uuid } } }`)

      expect(validate(schema, ordinaryQuery)).toEqual([])
      expect(validate(schema, removedArgument)).toEqual([
        expect.objectContaining({
          message: expect.stringContaining('Unknown argument "networkKind"')
        })
      ])
    } finally {
      await testingModule.close()
    }
  })
})
