import { page } from 'vitest/browser'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-svelte'
import TakeASeat from './TakeASeat.svelte'
import type { ClaimRow } from './claims'

const row = (name: string, claim: ClaimRow['claim'], extra: Partial<ClaimRow> = {}): ClaimRow => ({
  kind: 'character',
  id: `c-${name.toLowerCase()}`,
  name,
  claim,
  ...extra
})

const handlers = () => ({
  onclaim: vi.fn(),
  onletgo: vi.fn(),
  ondepart: vi.fn(),
  onrejoin: vi.fn(),
  onrelease: vi.fn()
})

function show(rows: ClaimRow[], h = handlers()) {
  render(TakeASeat, { open: true, rows, createHref: '/party', closeHref: '/', ...h })
  return h
}

const item = (name: string) =>
  page.getByRole('list', { name: 'Party' }).getByRole('listitem').filter({ hasText: name })

describe('TakeASeat', () => {
  it('Claims a free Character', async () => {
    const h = show([row('Wren', 'free')])
    await item('Wren').getByRole('button', { name: 'Claim' }).click()
    expect(h.onclaim).toHaveBeenCalledWith('c-wren')
  })

  it('lets go of your own Character', async () => {
    const h = show([row('Wren', 'yours')])
    await item('Wren').getByRole('button', { name: 'Let go' }).click()
    expect(h.onletgo).toHaveBeenCalledWith('c-wren')
  })

  it('shows a taken Character as taken, never by whom, with no Release for a guest', async () => {
    show([row('Bram', 'taken')])
    await expect.element(item('Bram')).toHaveTextContent(/^Bram\s*taken$/)
    await expect.element(item('Bram').getByRole('button')).not.toBeInTheDocument()
  })

  it('offers the Host Release on a taken Character or Draft', async () => {
    const h = show([
      row('Bram', 'taken', { releasable: true }),
      row('Kael', 'taken', { kind: 'draft', id: 'd-kael', releasable: true })
    ])
    await item('Kael').getByRole('button', { name: 'Release' }).click()
    expect(h.onrelease).toHaveBeenCalledWith('d-kael')
  })

  it('offers no Depart on your own Draft, and does not let it seat you', async () => {
    show([row('Kael', 'yours', { kind: 'draft', id: 'd-kael' })])
    await expect
      .element(item('Kael').getByRole('button', { name: 'Depart' }))
      .not.toBeInTheDocument()
    await expect.element(item('Kael').getByRole('button', { name: 'Let go' })).toBeVisible()
    await expect.element(page.getByRole('button', { name: 'Sit down' })).toBeDisabled()
  })

  it('seats you once you hold a saved Character', async () => {
    show([row('Wren', 'yours')])
    await expect.element(page.getByRole('button', { name: 'Sit down' })).toBeEnabled()
  })
})
