import { execFileSync } from 'node:child_process'
import os from 'node:os'

/**
 * Interfaces that carry no address a Player's device can reach: VPN and other tunnels, AirDrop
 * (AWDL, low-latency WLAN), VM and container bridges and virtual ethernet.
 */
const UNUSABLE_INTERFACE =
  /^(utun|awdl|llw|bridge|docker|br-|veth|vboxnet|vmnet|virbr|tun|tap|wg|tailscale|zt|ppp|ipsec|gif|stf)/i

/** macOS's Bonjour name for this machine, or undefined when it has none. */
function macLocalHostName(): string | undefined {
  try {
    return (
      execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim() || undefined
    )
  } catch {
    return undefined
  }
}

/**
 * The URLs other devices on the network join at: each usable non-internal IPv4 address, plus
 * `<LocalHostName>.local` on macOS, which survives a DHCP change. Once a LAN Campaign is recorded,
 * each points at it.
 */
export function joinUrls({
  port,
  campaign,
  interfaces = os.networkInterfaces(),
  platform = process.platform,
  localHostName = macLocalHostName
}: {
  port: number
  campaign?: string
  interfaces?: NodeJS.Dict<os.NetworkInterfaceInfo[]>
  platform?: NodeJS.Platform
  localHostName?: () => string | undefined
}): string[] {
  const at = campaign ? `/campaigns/${encodeURIComponent(campaign)}` : ''
  const urls: string[] = []
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (UNUSABLE_INTERFACE.test(name)) continue
    for (const info of addresses ?? []) {
      if (info.family !== 'IPv4' || info.internal || info.address.startsWith('169.254.')) continue
      urls.push(`http://${info.address}:${port}${at}`)
    }
  }
  const hostName = platform === 'darwin' ? localHostName() : undefined
  if (hostName) urls.push(`http://${hostName}.local:${port}${at}`)
  return urls
}

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

/** The hostname a Host header or URL host names, or undefined when it doesn't parse. */
function hostnameOf(host: string | null): string | undefined {
  if (!host) return undefined
  try {
    return new URL(`http://${host}`).hostname
  } catch {
    return undefined
  }
}

/** Whether a Host header names this machine. Anyone can send it, so it never proves the Host. */
export function isLocalHost(host: string | null): boolean {
  const name = hostnameOf(host)
  return name !== undefined && LOCAL_HOSTNAMES.has(name)
}

/** Whether a peer address is this machine's own loopback (IPv4, IPv6 or IPv4-mapped). */
export function isLoopback(address: string): boolean {
  const v4 = address.startsWith('::ffff:') ? address.slice(7) : address
  return v4.startsWith('127.') || address === '::1'
}

/**
 * Whether a request comes from the Host's own browser: it reaches the server over loopback and
 * addresses it by a local name. A device on the network can send `Host: localhost`, but it can't
 * connect from loopback.
 */
export function isHostRequest(clientAddress: string, host: string | null): boolean {
  return isLoopback(clientAddress) && isLocalHost(host)
}

/**
 * Whether a write's Origin is this site. A Host request accepts any local name on the same port
 * (`127.0.0.1` for `localhost`); every other request needs an exact match.
 */
export function sameOrigin(origin: string, host: string | null, isHost: boolean): boolean {
  try {
    const from = new URL(origin)
    if (from.host === host) return true
    if (!isHost || !host) return false
    const to = new URL(`http://${host}`)
    return LOCAL_HOSTNAMES.has(from.hostname) && from.port === to.port
  } catch {
    return false
  }
}
