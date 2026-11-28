import { useQueryClient } from '@tanstack/svelte-query'
import { claimsQueryKey } from '#lib/live/messages.ts'
import { campaignPath, campaignQuery, refusal } from './floor-client'

/** One Party Character as a browser sees its Claim: never by whom, only whether it is its own. */
export type ClaimRow = {
  kind: 'character' | 'draft'
  id: string
  name: string
  claim: 'yours' | 'taken' | 'free'
  /** Present, and true, only for the Host on a taken Character or Draft: the Host may Release it. */
  releasable?: true
  /** True for a Character that has departed the Party: it can Rejoin, not be Claimed. */
  departed?: true
}

/**
 * Whether a browser is seated: it Claims a saved Character. A Draft Claim lets it keep building
 * but seats no one, as the server's per-Player reads count only Characters.
 */
export const isSeated = (rows: readonly ClaimRow[]): boolean =>
  rows.some((r) => r.kind === 'character' && r.claim === 'yours')

/** The Party's Claims as this browser sees them; a `claims` live message refreshes them. */
export const createClaimsQuery = (campaign: () => string, initial: () => ClaimRow[]) =>
  campaignQuery(claimsQueryKey, 'claims', 'The Claims could not be loaded', campaign, initial)

/** Claim and Let go from the Take a seat dialog; throws the server's refusal. */
export function claimActions(campaign: () => string) {
  const queryClient = useQueryClient()
  async function change(url: string, init: RequestInit) {
    const res = await fetch(url, init)
    // A refused Claim (taken meanwhile) still needs the fresh listing.
    await queryClient.invalidateQueries({ queryKey: claimsQueryKey(campaign()) })
    if (!res.ok) throw await refusal(res, 'The Claim could not be changed')
  }
  return {
    claim: (character: string) =>
      change(campaignPath(campaign(), 'claims'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ character })
      }),
    letGo: (character: string) =>
      change(campaignPath(campaign(), `claims/${encodeURIComponent(character)}`), {
        method: 'DELETE'
      }),
    depart: (character: string) =>
      change(campaignPath(campaign(), `claims/${encodeURIComponent(character)}/depart`), {
        method: 'POST'
      }),
    rejoin: (character: string) =>
      change(campaignPath(campaign(), `claims/${encodeURIComponent(character)}/rejoin`), {
        method: 'POST'
      }),
    /** The Host frees a Character another browser holds. */
    release: (character: string) =>
      change(campaignPath(campaign(), `claims/${encodeURIComponent(character)}/release`), {
        method: 'POST'
      })
  }
}
