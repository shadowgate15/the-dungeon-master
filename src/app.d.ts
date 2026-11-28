// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    interface Locals {
      /** The browser id of this request: the Player it plays as. */
      browser: string
      /** Whether this request is the Host's own browser: loopback and addressed by a local name. */
      isHost: boolean
    }
    // interface PageData {}
    // interface PageState {}
    // interface Platform {}
  }
}

export {}
