import { i as parseTheme, t as THEME_COOKIE } from "../../chunks/theme.js";
// src/routes/+layout.server.ts
var load = async ({ cookies, locals }) => {
	const { isHost } = locals;
	const { lan, joinUrls } = isHost ? await import("../../chunks/bridge2.js").then((m) => m.lanStatus()) : {
		lan: false,
		joinUrls: []
	};
	return {
		theme: parseTheme(cookies.get(THEME_COOKIE)),
		isHost,
		lan,
		joinUrls
	};
};
export { load };

//# sourceMappingURL=_layout.server.ts.js.map