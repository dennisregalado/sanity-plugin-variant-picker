import type {SchemaType} from 'sanity'

type RuleLike = {isRequired?: () => boolean}

/**
 * A stand-in for Sanity's `Rule` that only records presence: `required()` and `optional()` set it,
 * like on the real rule, and every other method (`max`, `custom`, `warning`, `valueOfField`, ...)
 * keeps it and returns the rule, so any chain runs. Studio v7 no longer exports its `Rule` class
 * publicly, and presence is all the picker needs from a field's validation.
 */
function presenceRule(required: boolean): RuleLike {
  const rule: RuleLike = new Proxy(
    {},
    {
      get(target, key) {
        if (key === 'isRequired') return () => required
        if (key === 'required') return () => presenceRule(true)
        if (key === 'optional') return () => presenceRule(false)
        // Symbols, `then` and Object.prototype members keep their usual meaning, so the rule isn't
        // mistaken for a promise and still converts to a string.
        if (typeof key === 'symbol' || key === 'then' || key in Object.prototype) {
          return Reflect.get(target, key)
        }
        return () => rule
      },
    },
  )
  return rule
}

/** Flattens a validation result: a rule, a list of rules, or nothing. */
const toRules = (value: unknown): RuleLike[] =>
  (Array.isArray(value) ? value : [value]).flatMap((entry) =>
    entry && typeof entry === 'object' ? [entry as RuleLike] : [],
  )

/**
 * Whether the field's schema `validation` marks it required (`Rule.required()`). Each builder is
 * run against a rule that records `required()` and `optional()`; anything that fails to run (a
 * builder that needs document context) counts as not required.
 */
export function isRequiredType(schemaType: Pick<SchemaType, 'validation'>): boolean {
  const validation = schemaType.validation as unknown
  if (!validation) return false
  try {
    const entries = Array.isArray(validation) ? validation : [validation]
    return entries.some((entry) => {
      const result =
        typeof entry === 'function'
          ? (entry as (rule: unknown) => unknown)(presenceRule(false))
          : entry
      return toRules(result).some((rule) => rule.isRequired?.() === true)
    })
  } catch {
    return false
  }
}
