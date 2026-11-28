import os from "node:os";
import { execFileSync } from "node:child_process";
// src/lib/server/lan.ts
/**
* Interfaces that carry no address a Player's device can reach: VPN and other tunnels, AirDrop
* (AWDL, low-latency WLAN), VM and container bridges and virtual ethernet.
*/
var UNUSABLE_INTERFACE = /^(utun|awdl|llw|bridge|docker|br-|veth|vboxnet|vmnet|virbr|tun|tap|wg|tailscale|zt|ppp|ipsec|gif|stf)/i;
/** macOS's Bonjour name for this machine, or undefined when it has none. */
function macLocalHostName() {
	try {
		return execFileSync("scutil", ["--get", "LocalHostName"], { encoding: "utf8" }).trim() || void 0;
	} catch {
		return;
	}
}
/**
* The URLs other devices on the network join at: each usable non-internal IPv4 address, plus
* `<LocalHostName>.local` on macOS, which survives a DHCP change. Once a LAN Campaign is recorded,
* each points at it.
*/
function joinUrls({ port, campaign, interfaces = os.networkInterfaces(), platform = process.platform, localHostName = macLocalHostName }) {
	const at = campaign ? `/campaigns/${encodeURIComponent(campaign)}` : "";
	const urls = [];
	for (const [name, addresses] of Object.entries(interfaces)) {
		if (UNUSABLE_INTERFACE.test(name)) continue;
		for (const info of addresses ?? []) {
			if (info.family !== "IPv4" || info.internal || info.address.startsWith("169.254.")) continue;
			urls.push(`http://${info.address}:${port}${at}`);
		}
	}
	const hostName = platform === "darwin" ? localHostName() : void 0;
	if (hostName) urls.push(`http://${hostName}.local:${port}${at}`);
	return urls;
}
var LOCAL_HOSTNAMES = /* @__PURE__ */ new Set([
	"localhost",
	"127.0.0.1",
	"[::1]"
]);
/** The hostname a Host header or URL host names, or undefined when it doesn't parse. */
function hostnameOf(host) {
	if (!host) return void 0;
	try {
		return new URL(`http://${host}`).hostname;
	} catch {
		return;
	}
}
/** Whether a Host header names this machine. Anyone can send it, so it never proves the Host. */
function isLocalHost(host) {
	const name = hostnameOf(host);
	return name !== void 0 && LOCAL_HOSTNAMES.has(name);
}
/** Whether a peer address is this machine's own loopback (IPv4, IPv6 or IPv4-mapped). */
function isLoopback(address) {
	return (address.startsWith("::ffff:") ? address.slice(7) : address).startsWith("127.") || address === "::1";
}
/**
* Whether a request comes from the Host's own browser: it reaches the server over loopback and
* addresses it by a local name. A device on the network can send `Host: localhost`, but it can't
* connect from loopback.
*/
function isHostRequest(clientAddress, host) {
	return isLoopback(clientAddress) && isLocalHost(host);
}
/**
* Whether a write's Origin is this site. A Host request accepts any local name on the same port
* (`127.0.0.1` for `localhost`); every other request needs an exact match.
*/
function sameOrigin(origin, host, isHost) {
	try {
		const from = new URL(origin);
		if (from.host === host) return true;
		if (!isHost || !host) return false;
		const to = new URL(`http://${host}`);
		return LOCAL_HOSTNAMES.has(from.hostname) && from.port === to.port;
	} catch {
		return false;
	}
}
// src/lib/server/lan-access.ts
var state = {
	lan: false,
	campaign: void 0
};
var lanAccess = {
	get lan() {
		return state.lan;
	},
	get campaign() {
		return state.campaign;
	},
	set(next) {
		state = {
			...state,
			...next
		};
	},
	reset() {
		state = {
			lan: false,
			campaign: void 0
		};
	}
};
/** Whether a remote browser may reach this path: the LAN Campaign's pages and APIs, and the shell they need. */
function remoteMayReach(pathname, campaign, method = "GET") {
	if (hostOnly(pathname, campaign, method)) return false;
	if ([`/campaigns/${campaign}`, `/api/campaigns/${campaign}`].some((root) => pathname === root || pathname.startsWith(`${root}/`))) return true;
	return pathname === "/api/events" || pathname === "/api/sessions" || pathname === "/theme" || pathname.startsWith("/_app/");
}
/**
* The acts only the Host may do, even inside the LAN Campaign: Begin and Start over (form actions
* on the begin page), the Seed card (its form action and API), End Session, and the DM's permission
* prompts. Reading the begin page and the creation chat stay open to everyone.
*/
function hostOnly(pathname, campaign, method) {
	const page = `/campaigns/${campaign}`;
	const api = `/api/campaigns/${campaign}`;
	if (method !== "GET" && method !== "HEAD" && (pathname === page || pathname === `${page}/begin`)) return true;
	return [
		`${api}/end-session`,
		`${api}/seed`,
		`${api}/permission`
	].includes(pathname);
}
export { sameOrigin as a, joinUrls as i, remoteMayReach as n, isHostRequest as r, lanAccess as t };

//# sourceMappingURL=lan-access.js.map