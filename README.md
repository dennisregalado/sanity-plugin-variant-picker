# sanity-plugin-variant-picker

A Sanity Studio `string` field built like a link picker: one input and a popover that searches the field's `options.list`. Forked from [sanity-plugin-color-select](https://github.com/dennisregalado/sanity-plugin-color-select).

<p>
  <img src="https://raw.githubusercontent.com/dennisregalado/sanity-plugin-variant-picker/main/docs/empty.png" alt="The empty field, focused: a search input with a popover listing Circle, Square, Triangle, Hexagon and Star, each with its icon" width="380">
  <img src="https://raw.githubusercontent.com/dennisregalado/sanity-plugin-variant-picker/main/docs/picked.png" alt="The field with Square picked: its icon and title in a row, with a pencil and a clear button on the right" width="380">
</p>

- **Native options**: reads `options.list` exactly like a `string` field, so `{title, value}` items and plain strings both work.
- **Icons**: give an item an `icon` and it shows on the left, in the list and on the picked value.
- **Search**: type to filter by title or value; Enter picks the highlighted item, or the first match.
- **Keyboard and screen readers**: a combobox with a listbox popup. Arrow keys move the highlight, Enter picks, Escape or Tab closes. See [Keyboard](#keyboard).
- **Picked value**: shown as a native preview row, like sanity-plugin-color-select. The row and the pencil open the search; the value stays until you pick another. An × clears it on fields that aren't required.
- **Values not in the list**: a stored value missing from `options.list` (a typo, or a removed option) is marked "Not in list" in a caution tone.
- **Custom values (opt-in)**: with `options.allowCustom`, a search that names no item ends the list with a `Use “…”` row that stores what you typed. See [Custom values](#custom-values).
- **A plain string value**: stores the picked item's `value`, the same as a native string select.
- **Existing fields too**: `stringLists: true` puts the picker on every `string` field with an `options.list`, with no schema changes.
- **Your wording**: the placeholder, list heading, empty states and pencil label are configurable per field or for the whole Studio.
- **Fits the field**: the list is as wide as the field (at least 280px, never wider than the screen) and opens scrolled to the picked item.

## Install

```sh
npm install sanity-plugin-variant-picker
```

**Requirements:** Sanity Studio 7 (`sanity` ^7.0.0), React and React DOM 19.3.1 or later, and Node.js 22.21 or later. `@sanity/ui` (v4) and `@sanity/icons` (v5) are peer dependencies, and `sanity` already installs them, so there's nothing else to add. The plugin uses your Studio's copy.

| Plugin version | Sanity Studio |
| -------------- | ------------- |
| 0.4 and later  | 7             |
| 0.1 to 0.3     | 6             |

On Studio 6, install the last release for it: `npm install sanity-plugin-variant-picker@0.3`.

```ts
// sanity.config.ts
import {defineConfig} from 'sanity'
import {variantPicker} from 'sanity-plugin-variant-picker'

export default defineConfig({
  // ...
  plugins: [variantPicker()],
})
```

## Usage

```ts
import {defineField} from 'sanity'
import MoonIcon from '@sanity/icons/Moon'
import SunIcon from '@sanity/icons/Sun'

defineField({
  name: 'size',
  title: 'Size',
  type: 'variantPicker',
  options: {
    list: [
      {title: 'Small', value: 'sm', icon: SunIcon},
      {title: 'Medium', value: 'md', icon: MoonIcon},
      'large', // shown as "Large", stored as "large"
    ],
  },
})
```

`icon` takes a component (e.g. from `@sanity/icons`), an element, or an emoji string. Items without a `value` are skipped.

### Placeholder

Set it with `options.placeholder` (default "Search a variant"), or `options.labels.placeholder` (see [Wording](#wording)), not the field's `placeholder`:

```ts
defineField({
  name: 'size',
  type: 'variantPicker',
  options: {list: ['small', 'large'], placeholder: 'Pick a size'},
})
```

Why `options`: Sanity drops a field-level `placeholder` on types that extend `string` (such as `variantPicker`); only `options` and a few other keys carry over to the field. A `placeholder` set directly on a plain `string` field still works as a fallback.

## Wording

The picker talks about "variants" by default. Change any of its strings per field with `options.labels`, or for every picker in the workspace with the plugin's `labels`:

```ts
// One field
defineField({
  name: 'size',
  type: 'variantPicker',
  options: {
    list: ['sm', 'md', 'lg'],
    labels: {
      placeholder: 'Search a size', // default "Search a variant"
      listTitle: 'Sizes', // default "Variants"
      replace: 'Replace size', // pencil tooltip and aria-label; default "Replace variant"
      clear: 'Clear size', // × tooltip and aria-label; default "Clear"
      notInList: 'Unknown size', // badge on a value missing from the list; default "Not in list"
      empty: 'No sizes', // empty options.list; default "No variants"
      noMatches: 'No sizes match “{query}”', // default "No variants match “{query}”"
      results: (count) => `${count} ${count === 1 ? 'size' : 'sizes'}`, // default "N results"
      useCustom: 'Use “{query}” as a size', // custom value row (allowCustom); default "Use “{query}”"
    },
  },
})

// Every picker in the workspace (variantPicker fields, stringLists fields, and fields that set
// VariantPickerInput themselves)
plugins: [variantPicker({labels: {placeholder: 'Search an option', listTitle: 'Options'}})]
```

`noMatches` and `results` take a template (`{query}` is the search text, `{count}` the number of matches) or a function, for plurals. Each string is looked up in order: the field's `options.labels`, the field's `options.placeholder` (placeholder only), the plugin's `labels`, then the default. An unset or empty string falls through to the next one.

`options.placeholder` still works: Sanity drops a field-level `placeholder` on types that extend `string`, so it's the short way to set just the placeholder. The plugin adds `labels` and `placeholder` to Sanity's `StringOptions` type, so `defineField` accepts them on `type: 'string'` fields too. The option types are exported as `VariantPickerLabels` and `VariantPickerOptions`.

The defaults don't come from the field's `title`: "Search size" or a guessed plural like "Sizes" reads wrong for many titles (and languages), so set the wording you want.

## Keyboard

| Where      | Key                   | Does                                                         |
| ---------- | --------------------- | ------------------------------------------------------------ |
| Search     | typing                | Filters the list and highlights the first match              |
| Search     | ↓ / ↑                 | Opens the list, then moves the highlight (wrapping)          |
| Search     | Enter                 | Picks the highlighted item (or the first match)              |
| Search     | Escape                | Closes the list and drops the search; the value is unchanged |
| Search     | Tab                   | Leaves the field and closes the list; the value is unchanged |
| Picked row | Enter / Space / ↓ / ↑ | Opens the search with the picked item highlighted            |
| Picked row | a letter              | Opens the search with that letter typed                      |

After a pick, focus moves to the picked row. The search input is a `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant`. The list is a `role="listbox"`, and each item is a `role="option"` with `aria-selected` on the stored value.

## Descriptions, groups and search

Items can add a `description`, a second line under the title, and a `group`, a section header to list them under:

```ts
defineField({
  name: 'size',
  type: 'variantPicker',
  options: {
    list: [
      {title: 'Small', value: 'sm', group: 'Standard', description: 'Fits 2–4'},
      {title: 'Large', value: 'lg', group: 'Standard', description: 'Fits 6–8'},
      {title: 'Café table', value: 'cafe', group: 'Custom'},
      {title: 'Other', value: 'other'}, // no group: listed without a header
    ],
  },
})
```

- `options.list` stays a flat list of `{title, value}` items, so it still works with Sanity's native select, `stringLists` and typegen (the native input ignores `description` and `group`).
- Items with the same `group` are listed together, groups in the order they first appear. Items without a `group` form one section with no header, where the first of them appears.
- The description shows in the list only; the picked row stays one line.
- Search ignores case and accents ("cafe" finds "Café", "creme" finds "Crème") and matches the title, value, description and group name (searching a group's name shows all of its items). Groups with no matches are hidden, and the result count counts items only.

On a `type: 'string'` field, TypeScript rejects extra keys (`icon`, `description`, `group`) in an inline `options.list`, since Sanity types its items as `{title, value}`. Declare the list separately instead (`type: 'variantPicker'` fields accept them inline):

```ts
import type {VariantListItem} from 'sanity-plugin-variant-picker'

const sizes = [{title: 'Small', value: 'sm', group: 'Standard'}] satisfies VariantListItem[]

defineField({name: 'size', type: 'string', options: {list: sizes}})
```

## Custom values

Presets, plus anything else: set `options.allowCustom` to let editors store a value that isn't in the list.

```ts
defineField({
  name: 'scent',
  type: 'variantPicker',
  options: {
    list: ['Coconut', 'Vanilla'],
    allowCustom: true,
  },
})
```

- When the search text doesn't name an item (its title or value, ignoring case and accents), the list ends with a `Use “…”` row. Picking it stores the trimmed text.
- Matches still come first, so Enter picks the first match; when nothing matches, Enter picks the `Use “…”` row. Arrow down to it to pick it over a partial match.
- A stored value missing from the list shows as its raw value, without the "Not in list" badge.
- Change the row's wording with `labels.useCustom` (a template with `{query}`, or a function); default `Use “{query}”`.

## Existing string fields

To use the picker on the `string` fields you already have, turn on `stringLists`:

```ts
plugins: [variantPicker({stringLists: true})]
```

Every `string` field with a non-empty `options.list` then gets the picker, with no schema changes. The field keeps `type: 'string'`, so `sanity typegen` still generates its literal union (`'sm' | 'md'`). With `type: 'variantPicker'` it generates `string`. Stored values don't change.

It skips:

- **Radio groups** (`options.layout: 'radio'`): every option is visible and one click away, so they stay native. Set `layout: 'dropdown'` (or drop `layout`) to switch one over.
- **Fields with their own input** (`components.input`, on the field or on a type it extends): those always win.

For a single field instead, keep `type: 'string'` and set the input yourself:

```ts
import {VariantPickerInput} from 'sanity-plugin-variant-picker'

defineField({
  name: 'size',
  type: 'string',
  options: {list: ['small', 'large']},
  components: {input: VariantPickerInput},
})
```

## Stored value

The picked item's `value`, as a string:

```groq
*[_type == "product"][0]{size}
// {"size": "sm"}
```

The value changes only when you pick an item, or clear it. The row and the pencil open the search over the current value. Escape, Tab or a click outside closes it and keeps the old value. The × unsets the value. It only shows when the field isn't required (`validation: (rule) => rule.required()`).

## Development

```sh
bun install
npm run lint && npm run typecheck && npm test && npm run build
```

Component tests (`src/*.test.tsx`) run in jsdom with Testing Library. To re-render the screenshots above into `docs/` (needs Playwright with Chromium installed globally): `npm run docs:screenshots`.

## Releasing

Releases are published to npm by GitHub Actions ([`publish.yml`](.github/workflows/publish.yml)); nobody runs `npm publish` locally. (0.1.0, the first release, was published by hand: npm trusted publishing can only be set up once a package exists.)

1. Bump `version` in `package.json` in your PR.
2. Merge it to `main`. The workflow runs lint, typecheck, tests and build, publishes that version to npm with provenance, then tags `v<version>` and creates a GitHub release. Prerelease versions (e.g. `1.0.0-beta.1`) publish under the `next` dist-tag.

Merges that don't change the version publish nothing. To retry a failed publish, run the workflow from the Actions tab.

## License

MIT © Dennis Regalado
