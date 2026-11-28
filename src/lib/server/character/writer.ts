/** Who writes a Character or Draft: a browser, which must hold its Claim, or the DM's own code. */
export const AS_DM = Symbol('the DM')
export type Writer = string | typeof AS_DM
