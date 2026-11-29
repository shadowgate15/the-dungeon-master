import { page, userEvent } from 'vitest/browser'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-svelte'
import ConsoleMenu from './ConsoleMenu.svelte'

const base = {
  journalHref: '/campaigns/c1/journal',
  isHost: true,
  endDisabled: false,
  endLabel: 'End Session',
  onseat: () => {},
  onend: () => {}
}

const more = () => page.getByRole('button', { name: 'More' })
const menu = () => page.getByRole('group', { name: 'More actions' })

describe('ConsoleMenu', () => {
  it('opens on More and lists Journal, Your Characters and End Session for the Host', async () => {
    render(ConsoleMenu, base)

    await more().click()

    await expect.element(more()).toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(menu().getByRole('link', { name: 'Journal and Session history' }))
      .toHaveAttribute('href', '/campaigns/c1/journal')
    await expect.element(menu().getByRole('button', { name: 'Your Characters' })).toBeVisible()
    await expect.element(menu().getByRole('button', { name: 'End Session' })).toBeEnabled()
  })

  it('lists no End Session for a Player who is not the Host', async () => {
    render(ConsoleMenu, { ...base, isHost: false })

    await more().click()

    await expect.element(menu().getByRole('button', { name: 'Your Characters' })).toBeVisible()
    await expect
      .element(menu().getByRole('button', { name: 'End Session' }))
      .not.toBeInTheDocument()
  })

  it('shows End Session disabled, or ending, just as the header does', async () => {
    const { rerender } = render(ConsoleMenu, { ...base, endDisabled: true })
    await more().click()
    await expect.element(menu().getByRole('button', { name: 'End Session' })).toBeDisabled()

    await rerender({ endDisabled: true, endLabel: 'Ending the session…' })
    await expect.element(menu().getByRole('button', { name: 'Ending the session…' })).toBeDisabled()
  })

  it('closes on Escape and returns focus to More', async () => {
    render(ConsoleMenu, base)
    await more().click()
    await expect.element(menu()).toBeVisible()

    await userEvent.keyboard('{Escape}')

    await expect.element(menu()).not.toBeInTheDocument()
    await expect.element(more()).toHaveFocus()
  })

  it('closes on a click outside it, but not on a click inside it', async () => {
    render(ConsoleMenu, base)
    await more().click()

    menu()
      .element()
      .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await expect.element(menu()).toBeVisible()

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await expect.element(menu()).not.toBeInTheDocument()
  })

  it('closes and reports each choice', async () => {
    let seat = 0
    let end = 0
    render(ConsoleMenu, { ...base, onseat: () => seat++, onend: () => end++ })

    await more().click()
    await menu().getByRole('button', { name: 'Your Characters' }).click()
    await expect.element(menu()).not.toBeInTheDocument()

    await more().click()
    await menu().getByRole('button', { name: 'End Session' }).click()
    await expect.element(menu()).not.toBeInTheDocument()

    expect([seat, end]).toEqual([1, 1])
  })
})
