import * as server from '../entries/pages/campaigns/_id_/play/_page.server.ts.js';

export const index = 8;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/campaigns/_id_/play/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/campaigns/[id]/play/+page.server.ts";
export const imports = ["_app/immutable/nodes/8.C3zgvDmp.js","_app/immutable/chunks/CdD2JUjj.js","_app/immutable/chunks/D4dlSsLj.js","_app/immutable/chunks/Cyt8LZpN.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/mHOR-MJH.js","_app/immutable/chunks/BKvQugiv.js","_app/immutable/chunks/CA8EWw2a.js","_app/immutable/chunks/MUny-BfI.js","_app/immutable/chunks/y7-QNqSp.js","_app/immutable/chunks/BgAs3rz2.js","_app/immutable/chunks/DLVAlyhN.js","_app/immutable/chunks/DLEQSx1A.js","_app/immutable/chunks/Bqkgm4WQ.js","_app/immutable/chunks/DawHlCGr.js"];
export const stylesheets = [];
export const fonts = [];
