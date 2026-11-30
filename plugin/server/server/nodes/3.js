import * as server from '../entries/pages/campaigns/_page.server.ts.js';

export const index = 3;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/campaigns/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/campaigns/+page.server.ts";
export const imports = ["_app/immutable/nodes/3.CpRop2NH.js","_app/immutable/chunks/CdD2JUjj.js","_app/immutable/chunks/CWrnGbnn.js","_app/immutable/chunks/Cyt8LZpN.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/Cfn_iaSr.js","_app/immutable/chunks/Cp-h9dFV.js","_app/immutable/chunks/D4dlSsLj.js","_app/immutable/chunks/BKvQugiv.js","_app/immutable/chunks/mHOR-MJH.js","_app/immutable/chunks/DawHlCGr.js","_app/immutable/chunks/bdL4XG4X.js","_app/immutable/chunks/DLVAlyhN.js","_app/immutable/chunks/DLEQSx1A.js","_app/immutable/chunks/MUny-BfI.js","_app/immutable/chunks/Qul4LMJ6.js"];
export const stylesheets = [];
export const fonts = [];
