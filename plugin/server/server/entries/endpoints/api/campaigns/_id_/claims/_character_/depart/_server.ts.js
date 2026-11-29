import { c as play, d as DmAwayError } from "../../../../../../../../chunks/bridge.js";
import { n as withCampaign } from "../../../../../../../../chunks/http.js";
import { T as ClaimRefusedError, jt as CharacterNotFoundError } from "../../../../../../../../chunks/campaign.js";
// src/routes/api/campaigns/[id]/claims/[character]/depart/+server.ts
/** The browser's Character departs: 204; 409 `{ error }` without the Claim or a live Session. */
var POST = ({ params, locals }) => withCampaign(() => {
	play.depart(params.id, params.character, locals.browser);
	return new Response(null, { status: 204 });
}, [
	[ClaimRefusedError, 409],
	[DmAwayError, 409],
	[CharacterNotFoundError, 404]
]);
export { POST };

//# sourceMappingURL=_server.ts.js.map