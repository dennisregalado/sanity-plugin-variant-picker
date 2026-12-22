# Changelog

## 0.5.0

### Changes

- New `options.allowCustom`: when the search text names no item, the list ends with a `Use “…”` row that stores the trimmed text, and a stored value missing from the list is no longer flagged "Not in list". Off by default, so existing fields are unchanged.
- New label `useCustom` for that row (default `Use “{query}”`).
- New exports: `customItem` and `CUSTOM_ITEM_KEY`.

## 0.4.0

### Breaking changes

- **Requires Sanity Studio v7.** The `sanity` peer dependency is now `^7.0.0`; Studio 6 is no longer supported (stay on `0.3.x` for it).
- Requires React and React DOM `^19.3.1` (React 18 is no longer supported), the same as Studio v7. `react-dom` is now a declared peer dependency.
- Requires Node.js 22.21 or later (`engines.node: ">=22.21"`).

### Changes

- No change to the plugin's public API: `variantPicker`, `VariantPickerInput` and the exported helpers and types are the same.
- The rows still use Studio's own preview. Studio v7 only exports it from its private `/lazy` entry, so the picker now loads it lazily: the first time a picker renders, its rows show the item's title alone for a moment.
- The required check (which hides the × on required fields) no longer depends on Studio's `Rule` class, which Studio v7 made private. It reads `required()` and `optional()` from the field's `validation` the same way.
