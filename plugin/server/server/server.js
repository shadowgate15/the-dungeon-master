import { create_server } from './index.js';
const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	app_dir: "_app",
	app_path: "_app",
	assets: new Set(["robots.txt"]),
	mime_types: {".txt":"text/plain"},
	client: {start:"_app/immutable/entry/start.BOy07o82.js",app:"_app/immutable/entry/app.BNb_ekJT.js",imports:["_app/immutable/entry/start.BOy07o82.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/CRzLMJPS.js","_app/immutable/chunks/5eNKj7d6.js","_app/immutable/chunks/BZzsgcU7.js","_app/immutable/chunks/CfxiCzHY.js","_app/immutable/chunks/BORwyWYY.js","_app/immutable/chunks/Cyt8LZpN.js","_app/immutable/entry/app.BNb_ekJT.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
	
	nodes: [
		__memo(() => import('./nodes/0.js')),
		__memo(() => import('./nodes/1.js')),
		__memo(() => import('./nodes/2.js')),
		__memo(() => import('./nodes/3.js')),
		__memo(() => import('./nodes/4.js')),
		__memo(() => import('./nodes/5.js')),
		__memo(() => import('./nodes/6.js')),
		__memo(() => import('./nodes/7.js')),
		__memo(() => import('./nodes/8.js')),
		__memo(() => import('./nodes/9.js')),
		__memo(() => import('./nodes/10.js'))
	],
	remotes: {
		
	},
	routes: [
		{
			id: "/",
			pattern: /^\/$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 2 },
			endpoint: null
		},
		{
			id: "/api/bridge/[...path]",
			pattern: /^\/api\/bridge(?:\/([^]*))?\/?$/,
			params: [{"name":"path","optional":false,"rest":true,"chained":true}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/bridge/_...path_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/calls/[call]/parts/[part]",
			pattern: /^\/api\/campaigns\/([^/]+?)\/calls\/([^/]+?)\/parts\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"call","optional":false,"rest":false,"chained":false},{"name":"part","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/calls/_call_/parts/_part_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/characters/[character]",
			pattern: /^\/api\/campaigns\/([^/]+?)\/characters\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"character","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/characters/_character_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/characters/[character]/level-up",
			pattern: /^\/api\/campaigns\/([^/]+?)\/characters\/([^/]+?)\/level-up\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"character","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/characters/_character_/level-up/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/claims",
			pattern: /^\/api\/campaigns\/([^/]+?)\/claims\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/claims/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/claims/[character]",
			pattern: /^\/api\/campaigns\/([^/]+?)\/claims\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"character","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/claims/_character_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/claims/[character]/depart",
			pattern: /^\/api\/campaigns\/([^/]+?)\/claims\/([^/]+?)\/depart\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"character","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/claims/_character_/depart/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/claims/[character]/rejoin",
			pattern: /^\/api\/campaigns\/([^/]+?)\/claims\/([^/]+?)\/rejoin\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"character","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/claims/_character_/rejoin/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/claims/[character]/release",
			pattern: /^\/api\/campaigns\/([^/]+?)\/claims\/([^/]+?)\/release\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"character","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/claims/_character_/release/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/conversation",
			pattern: /^\/api\/campaigns\/([^/]+?)\/conversation\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/conversation/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/drafts/[draft]",
			pattern: /^\/api\/campaigns\/([^/]+?)\/drafts\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"draft","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/drafts/_draft_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/drafts/[draft]/save",
			pattern: /^\/api\/campaigns\/([^/]+?)\/drafts\/([^/]+?)\/save\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"draft","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/drafts/_draft_/save/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/end-session",
			pattern: /^\/api\/campaigns\/([^/]+?)\/end-session\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/end-session/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/floor",
			pattern: /^\/api\/campaigns\/([^/]+?)\/floor\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/floor/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/floor/declarations",
			pattern: /^\/api\/campaigns\/([^/]+?)\/floor\/declarations\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/floor/declarations/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/floor/declarations/[declaration]",
			pattern: /^\/api\/campaigns\/([^/]+?)\/floor\/declarations\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"declaration","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/floor/declarations/_declaration_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/floor/done",
			pattern: /^\/api\/campaigns\/([^/]+?)\/floor\/done\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/floor/done/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/floor/returned/[returned]",
			pattern: /^\/api\/campaigns\/([^/]+?)\/floor\/returned\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false},{"name":"returned","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/floor/returned/_returned_/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/journal",
			pattern: /^\/api\/campaigns\/([^/]+?)\/journal\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/journal/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/permission",
			pattern: /^\/api\/campaigns\/([^/]+?)\/permission\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/permission/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/scene",
			pattern: /^\/api\/campaigns\/([^/]+?)\/scene\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/scene/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/seed",
			pattern: /^\/api\/campaigns\/([^/]+?)\/seed\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/seed/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/sessions",
			pattern: /^\/api\/campaigns\/([^/]+?)\/sessions\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/sessions/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/sheets",
			pattern: /^\/api\/campaigns\/([^/]+?)\/sheets\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/sheets/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/spotlight",
			pattern: /^\/api\/campaigns\/([^/]+?)\/spotlight\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/spotlight/_server.ts.js'))
		},
		{
			id: "/api/campaigns/[id]/timeline",
			pattern: /^\/api\/campaigns\/([^/]+?)\/timeline\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/campaigns/_id_/timeline/_server.ts.js'))
		},
		{
			id: "/api/dev/report-issue",
			pattern: /^\/api\/dev\/report-issue\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/dev/report-issue/_server.ts.js'))
		},
		{
			id: "/api/events",
			pattern: /^\/api\/events\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/events/_server.ts.js'))
		},
		{
			id: "/api/server/stop",
			pattern: /^\/api\/server\/stop\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/server/stop/_server.ts.js'))
		},
		{
			id: "/api/sessions",
			pattern: /^\/api\/sessions\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/api/sessions/_server.ts.js'))
		},
		{
			id: "/campaigns",
			pattern: /^\/campaigns\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 3 },
			endpoint: null
		},
		{
			id: "/campaigns/[id]",
			pattern: /^\/campaigns\/([^/]+?)\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 4 },
			endpoint: null
		},
		{
			id: "/campaigns/[id]/begin",
			pattern: /^\/campaigns\/([^/]+?)\/begin\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 5 },
			endpoint: null
		},
		{
			id: "/campaigns/[id]/journal",
			pattern: /^\/campaigns\/([^/]+?)\/journal\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 6 },
			endpoint: null
		},
		{
			id: "/campaigns/[id]/party",
			pattern: /^\/campaigns\/([^/]+?)\/party\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 7 },
			endpoint: null
		},
		{
			id: "/campaigns/[id]/play",
			pattern: /^\/campaigns\/([^/]+?)\/play\/?$/,
			params: [{"name":"id","optional":false,"rest":false,"chained":false}],
			page: { layouts: [0,], errors: [1,], leaf: 8 },
			endpoint: null
		},
		{
			id: "/credits",
			pattern: /^\/credits\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 9 },
			endpoint: null
		},
		{
			id: "/theme",
			pattern: /^\/theme\/?$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 10 },
			endpoint: null
		}
	],
	prerendered_routes: new Set([]),
	matchers: async () => {
		return {};
	},
	server_assets: {}
}
})();
export const server = create_server(manifest);