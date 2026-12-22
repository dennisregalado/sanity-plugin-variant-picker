// @vitest-environment jsdom
import {MoonIcon} from '@sanity/icons/Moon'
import {studioTheme, ThemeProvider} from '@sanity/ui'
import {isInaccessible, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {type ReactNode, useState} from 'react'
import {set, type StringInputProps, unset} from 'sanity'
import {describe, expect, it, vi} from 'vitest'

import {VariantPickerInput} from './input'

// The real preview needs Studio's workspace context. A stand-in with its title and media is enough
// to assert what the field shows. Studio v7 only exports it from its private `/lazy` entry.
vi.mock('sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy', () => ({
  SanityDefaultPreview: ({title, media}: {title?: string; media?: ReactNode}) => (
    <span>
      {media}
      {title}
    </span>
  ),
}))

const list = [
  {title: 'Small', value: 'sm', icon: MoonIcon},
  {title: 'Medium', value: 'md'},
  'large',
]

type Options = {
  value?: string
  readOnly?: boolean
  options?: Record<string, unknown>
  validation?: unknown
}

/**
 * Renders the input like Studio would: with the theme, and holding the value in state so a
 * `set`/`unset` patch re-renders the field. `onChange` is the spy that sees each patch.
 */
function renderInput({value: initial, readOnly, options = {list}, validation}: Options = {}) {
  const onChange = vi.fn()

  function Harness() {
    const [value, setValue] = useState<string | undefined>(initial)
    const props = {
      value,
      readOnly,
      validation: [],
      validationError: undefined,
      schemaType: {name: 'variantPicker', jsonType: 'string', options, validation},
      elementProps: {
        id: 'field',
        ref: {current: null},
        onFocus: vi.fn(),
        onBlur: vi.fn(),
        value,
        readOnly,
        placeholder: undefined,
      },
      onChange: (patch: {type: string; value?: string}) => {
        onChange(patch)
        setValue(patch.type === 'set' ? patch.value : undefined)
      },
    } as unknown as StringInputProps
    return <VariantPickerInput {...props} />
  }

  const user = userEvent.setup()
  render(
    <ThemeProvider theme={studioTheme}>
      <Harness />
    </ThemeProvider>,
  )
  return {user, onChange}
}

/**
 * The popover can keep its content mounted (hidden) once it has rendered, so "closed" means the
 * list is absent or hidden from the accessibility tree, as role queries see it.
 */
/** Waits for the element to be visible: the popover fades in, so it starts at opacity 0. */
function expectVisible(text: string) {
  return waitFor(() => expect(screen.getByText(text)).toBeVisible())
}

function expectListClosed() {
  const label = screen.queryByText('Variants')
  if (label) expect(isInaccessible(label)).toBe(true)
}

describe('VariantPickerInput', () => {
  it('opens the list when the empty field is focused', async () => {
    const {user} = renderInput()
    const input = screen.getByPlaceholderText('Search a variant')
    expectListClosed()

    await user.click(input)

    await expectVisible('Variants')
    expect(screen.getByRole('option', {name: /Small/})).toBeVisible()
    expect(screen.getByRole('option', {name: /Medium/})).toBeVisible()
    expect(screen.getByRole('option', {name: /Large/})).toBeVisible()
    expect(input).toHaveAttribute('aria-expanded', 'true')
  })

  it('uses options.placeholder', () => {
    renderInput({options: {list, placeholder: 'Pick a size'}})
    expect(screen.getByPlaceholderText('Pick a size')).toBeInTheDocument()
  })

  it('filters the list as you type and counts the results', async () => {
    const {user} = renderInput()

    await user.type(screen.getByPlaceholderText('Search a variant'), 'med')

    await expectVisible('1 result')
    expect(screen.getByRole('option', {name: /Medium/})).toBeVisible()
    expect(screen.queryByRole('option', {name: /Small/})).not.toBeInTheDocument()
  })

  it('says when nothing matches', async () => {
    const {user} = renderInput()

    await user.type(screen.getByPlaceholderText('Search a variant'), 'xyz')

    await expectVisible('0 results')
    expect(screen.getByText('No variants match “xyz”')).toBeVisible()
  })

  it('picks the first match on Enter', async () => {
    const {user, onChange} = renderInput()

    await user.type(screen.getByPlaceholderText('Search a variant'), 'l{Enter}')

    // "l" matches Small and Large; Small comes first.
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(set('sm'))
    await waitFor(expectListClosed)
    expect(screen.getByRole('button', {name: /Small/})).toBeVisible()
  })

  it('picks a clicked item', async () => {
    const {user, onChange} = renderInput()

    await user.click(screen.getByPlaceholderText('Search a variant'))
    await user.click(await screen.findByRole('option', {name: /Medium/}))

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(set('md'))
    // The list closes and the picked value replaces the search input.
    await waitFor(expectListClosed)
    expect(screen.queryByPlaceholderText('Search a variant')).not.toBeInTheDocument()
    // Focus moves to the picked row rather than dropping to the page.
    await waitFor(() => expect(screen.getByRole('button', {name: /Medium/})).toHaveFocus())
  })

  it('shows the picked value with its title and icon', () => {
    renderInput({value: 'sm'})

    expect(screen.getByText('Small')).toBeInTheDocument()
    expect(document.body.querySelector('svg[data-sanity-icon="moon"]')).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Replace variant'})).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Search a variant')).not.toBeInTheDocument()
  })

  it('opens the list from the picked value', async () => {
    const {user} = renderInput({value: 'sm'})

    await user.click(screen.getByRole('button', {name: /Small/}))

    await expectVisible('Variants')
    expect(screen.getByRole('option', {name: /Medium/})).toBeVisible()
    // The picked item is highlighted and marked selected; the search takes focus.
    expect(screen.getByRole('option', {name: /Small/})).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
  })

  it('opens the search with the pencil and keeps the value until another is picked', async () => {
    const {user, onChange} = renderInput({value: 'sm'})

    await user.click(screen.getByRole('button', {name: 'Replace variant'}))

    // The current value stands in as the placeholder; nothing is unset.
    const input = await screen.findByPlaceholderText('Small')
    await waitFor(() => expect(input).toHaveFocus())
    await expectVisible('Variants')
    expect(onChange).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')

    await waitFor(expectListClosed)
    expect(onChange).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole('button', {name: /Small/})).toHaveFocus())
  })

  it('clears the value with the × and goes back to the search', async () => {
    const {user, onChange} = renderInput({value: 'sm'})

    await user.click(screen.getByRole('button', {name: 'Clear'}))

    expect(onChange).toHaveBeenCalledWith(unset())
    const input = await screen.findByPlaceholderText('Search a variant')
    await waitFor(() => expect(input).toHaveFocus())
  })

  it('has no × on a required field', () => {
    renderInput({value: 'sm', validation: (rule: {required: () => unknown}) => rule.required()})

    expect(screen.getByRole('button', {name: 'Replace variant'})).toBeInTheDocument()
    expect(screen.queryByRole('button', {name: 'Clear'})).not.toBeInTheDocument()
  })

  it('moves the highlight with the arrow keys and picks it with Enter', async () => {
    const {user, onChange} = renderInput()
    const input = screen.getByPlaceholderText('Search a variant')

    await user.click(input)
    await user.keyboard('{ArrowDown}{ArrowDown}')

    const medium = screen.getByRole('option', {name: /Medium/})
    expect(input).toHaveAttribute('aria-activedescendant', medium.id)

    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith(set('md'))
  })

  it('closes the list when focus tabs away', async () => {
    const {user} = renderInput()

    await user.click(screen.getByPlaceholderText('Search a variant'))
    await expectVisible('Variants')

    await user.tab()

    await waitFor(expectListClosed)
  })

  it('lists groups under headers and keeps the keyboard order', async () => {
    const {user, onChange} = renderInput({
      options: {
        list: [
          {title: 'Espresso', value: 'espresso', group: 'Coffee'},
          {title: 'Matcha', value: 'matcha', group: 'Tea'},
          {title: 'Café crème', value: 'creme', group: 'Coffee', description: 'With milk'},
        ],
      },
    })

    await user.click(screen.getByPlaceholderText('Search a variant'))

    await expectVisible('Coffee')
    expect(screen.getByText('Tea')).toBeVisible()
    // Grouped: Espresso, Café crème (Coffee), then Matcha (Tea).
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Espresso',
      'Café crème',
      'Matcha',
    ])

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenCalledWith(set('creme'))
  })

  it('searches without accents and hides empty groups', async () => {
    const {user} = renderInput({
      options: {
        list: [
          {title: 'Café crème', value: 'c1', group: 'Coffee'},
          {title: 'Matcha', value: 't1', group: 'Tea'},
        ],
      },
    })

    await user.type(screen.getByPlaceholderText('Search a variant'), 'creme')

    await expectVisible('1 result')
    expect(screen.getByRole('option', {name: /Café crème/})).toBeVisible()
    expect(screen.queryByText('Tea')).not.toBeInTheDocument()
  })

  it('uses options.labels', async () => {
    const {user} = renderInput({
      options: {list, labels: {placeholder: 'Search a size', listTitle: 'Sizes'}},
    })

    await user.click(screen.getByPlaceholderText('Search a size'))

    await expectVisible('Sizes')
  })

  it('hides the controls when read-only', async () => {
    const {user} = renderInput({value: 'md', readOnly: true})

    expect(screen.getByText('Medium')).toBeInTheDocument()
    expect(screen.queryByRole('button', {name: 'Replace variant'})).not.toBeInTheDocument()
    expect(screen.queryByRole('button', {name: 'Clear'})).not.toBeInTheDocument()
    expect(screen.queryByRole('button', {name: /Medium/})).not.toBeInTheDocument()

    await user.click(screen.getByText('Medium'))
    expectListClosed()
  })

  it('does not open the list when empty and read-only', async () => {
    const {user} = renderInput({readOnly: true})

    // A neutral empty field: no search placeholder, no combobox.
    expect(screen.queryByPlaceholderText('Search a variant')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('textbox'))

    expectListClosed()
  })

  it('shows a stored value missing from the list as its raw value, flagged', () => {
    renderInput({value: 'xl'})

    expect(screen.getByText('xl')).toBeInTheDocument()
    expect(screen.getByText('Not in list')).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Replace variant'})).toBeInTheDocument()
  })

  describe('with options.allowCustom', () => {
    const options = {list, allowCustom: true}

    it('offers the search text when it names no item, and stores it trimmed', async () => {
      const {user, onChange} = renderInput({options})

      await user.type(screen.getByPlaceholderText('Search a variant'), '  Extra large ')
      await user.click(await screen.findByRole('option', {name: /Use “Extra large”/}))

      expect(onChange).toHaveBeenCalledWith(set('Extra large'))
      await waitFor(expectListClosed)
      expect(screen.getByRole('button', {name: /Extra large/})).toBeVisible()
      expect(screen.queryByText('Not in list')).not.toBeInTheDocument()
    })

    it('picks the custom row on Enter when nothing else matches', async () => {
      const {user, onChange} = renderInput({options})

      await user.type(screen.getByPlaceholderText('Search a variant'), 'xyz{Enter}')

      expect(onChange).toHaveBeenCalledWith(set('xyz'))
    })

    it('lists matches first, and the custom row last', async () => {
      const {user} = renderInput({options})

      await user.type(screen.getByPlaceholderText('Search a variant'), 'sma')

      await expectVisible('2 results')
      const rows = screen.getAllByRole('option')
      expect(rows[0]).toHaveTextContent('Small')
      expect(rows[1]).toHaveTextContent('Use “sma”')
    })

    it('offers no custom row when the search names an item', async () => {
      const {user} = renderInput({options})

      await user.type(screen.getByPlaceholderText('Search a variant'), 'MEDIUM')

      await expectVisible('1 result')
      expect(screen.queryByRole('option', {name: /Use “/})).not.toBeInTheDocument()
    })

    it('uses labels.useCustom', async () => {
      const {user} = renderInput({
        options: {...options, labels: {useCustom: 'Add “{query}”'}},
      })

      await user.type(screen.getByPlaceholderText('Search a variant'), 'xyz')

      expect(await screen.findByRole('option', {name: /Add “xyz”/})).toBeVisible()
    })

    it('does not flag a stored value missing from the list', () => {
      renderInput({value: 'xl', options})

      expect(screen.getByText('xl')).toBeInTheDocument()
      expect(screen.queryByText('Not in list')).not.toBeInTheDocument()
    })
  })
})
