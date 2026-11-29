import { c as play } from "../../../../../../../../chunks/bridge.js";
import { n as withCampaign } from "../../../../../../../../chunks/http.js";
import { T as ClaimRefusedError, jt as CharacterNotFoundError } from "../../../../../../../../chunks/campaign.js";
// src/routes/api/campaigns/[id]/claims/[character]/rejoin/+server.ts
/** A departed Character rejoins and this browser Claims it, session or not: 204; 409 `{ error }`. */
var POST = ({ params, locals }) => withCampaign(() => {
	play.rejoin(params.id, params.character, locals.browser);
	return new Response(null, { status: 204 });
}, [[ClaimRefusedError, 409], [CharacterNotFoundError, 404]]);
export { POST };

//# sourceMappingURL=_server.ts.js.map