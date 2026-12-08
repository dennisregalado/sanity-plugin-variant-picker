import type {Rule, SchemaType} from 'sanity'
import {describe, expect, it} from 'vitest'

import {isRequiredType} from './required'

type Validation = SchemaType['validation']
const type = (validation: unknown) => ({validation: validation as Validation})

describe('isRequiredType', () => {
  it('is false without validation', () => {
    expect(isRequiredType(type(undefined))).toBe(false)
    expect(isRequiredType(type(false))).toBe(false)
  })

  it('reads Rule.required() from a builder', () => {
    expect(isRequiredType(type((rule: Rule) => rule.required()))).toBe(true)
    expect(isRequiredType(type((rule: Rule) => rule.required().warning()))).toBe(true)
    expect(isRequiredType(type((rule: Rule) => rule.max(3)))).toBe(false)
    expect(isRequiredType(type((rule: Rule) => rule.required().optional()))).toBe(false)
  })

  it('reads builders that return a list of rules, and lists of builders', () => {
    expect(isRequiredType(type((rule: Rule) => [rule.max(3), rule.required()]))).toBe(true)
    expect(
      isRequiredType(type([(rule: Rule) => rule.max(3), (rule: Rule) => rule.required()])),
    ).toBe(true)
  })

  it('counts a builder that throws as not required', () => {
    expect(
      isRequiredType(
        type(() => {
          throw new Error('needs context')
        }),
      ),
    ).toBe(false)
  })

  it('runs any chain, keeping required() through the methods after it', () => {
    expect(
      isRequiredType(
        type((rule: Rule) =>
          rule
            .custom(() => true)
            .required()
            .min(1)
            .regex(/x/)
            .error('Pick one'),
        ),
      ),
    ).toBe(true)
    expect(
      isRequiredType(type((rule: Rule) => rule.max(rule.valueOfField('limit')).required())),
    ).toBe(true)
    expect(isRequiredType(type((rule: Rule) => rule.optional().required()))).toBe(true)
    expect(isRequiredType(type((rule: Rule) => rule.custom(() => true).warning()))).toBe(false)
  })

  it("counts only a rule's own required(), like Studio's Rule", () => {
    expect(isRequiredType(type((rule: Rule) => rule.all([rule.required()])))).toBe(false)
    expect(isRequiredType(type((rule: Rule) => rule.either([rule.max(1)]).required()))).toBe(true)
  })

  it('reads rules that are values, not builders', () => {
    expect(isRequiredType(type({isRequired: () => true}))).toBe(true)
    expect(isRequiredType(type([{isRequired: () => false}]))).toBe(false)
  })
})
