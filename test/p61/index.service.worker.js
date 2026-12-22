/* Palov service worker (v0.61): only keeps the page itself for playing without internet.
 * The game's files are kept by the page (web/loader.js, cache "palov-files").
 * It replaces Godot's own worker, which kept index.pck under one name for all versions: a player with the
 * 0.53 copy got the new page with the OLD game in it, for good. */
const PAGE = "palov-page";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
	e.waitUntil(caches.keys()
		.then((ks) => Promise.all(ks.filter((k) => k.startsWith("Plov Cooking Sim")).map((k) => caches.delete(k))))
		.then(() => self.registration.navigationPreload && self.registration.navigationPreload.disable())
		.then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
	const u = new URL(e.request.url);
	const scope = new URL(self.registration.scope).pathname;
	if (e.request.mode !== "navigate" || (u.pathname !== scope && u.pathname !== scope + "index.html")) return;
	e.respondWith((async () => {
		const cache = await caches.open(PAGE);
		const old = await cache.match("page");
		const net = fetch(u.pathname + u.search, { cache: "no-cache" }).then(async (r) => {
			if (r.ok) await cache.put("page", r.clone());
			return r;
		});
		if (!old) return net;
		// With a very bad connection the kept page opens after 5 s; it then looks for a new version itself.
		const slow = new Promise((ok) => setTimeout(() => ok(old), 5000));
		return Promise.race([net.catch(() => old), slow]);
	})());
});
