/**
 * S-AUDIT 2a · A stand-in for GitHub, for tests only: just enough of its API to keep backup files as releases and to
 * list and delete artifacts. Used by tests/unit/backup-store.test.ts and by CI's "Backup path (local database)".
 * By hand: node scripts/backup-store-standin.mjs 4599   (token "good", repo "me/aangan-backups")
 */
import { createServer } from "node:http";

export function standIn({ token = "good", repo = "me/aangan-backups", isPrivate = true, expires = "", publicRepo = "me/app", publicToken = "job" } = {}) {
  const s = { releases: [], tags: new Set(), artifacts: [], next: 1, isPrivate, expires, failNext: 0, log: [] };
  const json = (res, code, body, headers = {}) => {
    res.writeHead(code, { "content-type": "application/json", ...headers });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };
  const view = (r, base) => ({
    id: r.id, tag_name: r.tag_name, name: r.name, prerelease: r.prerelease,
    upload_url: `${base}/uploads/${r.id}/assets{?name,label}`,
    assets: r.assets.map((a) => ({ id: a.id, name: a.name, size: a.data.length })),
  });
  const page = (list, url) => {
    const per = Number(url.searchParams.get("per_page") ?? 30);
    const n = Number(url.searchParams.get("page") ?? 1);
    return list.slice((n - 1) * per, n * per);
  };
  const server = createServer(async (req, res) => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const url = new URL(req.url, base);
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    s.log.push(`${req.method} ${url.pathname}`);
    if (s.failNext > 0) {
      s.failNext -= 1;
      return json(res, 502, { message: "Bad gateway" });
    }
    const auth = (req.headers.authorization ?? "").replace("Bearer ", "");
    const path = url.pathname;
    // The public repository's artifacts (the job's own token).
    const art = path.match(new RegExp(`^/repos/${publicRepo}/actions/artifacts(?:/(\\d+))?$`));
    if (art) {
      if (auth !== publicToken) return json(res, 403, { message: "Resource not accessible" });
      if (req.method === "GET") return json(res, 200, { total_count: s.artifacts.length, artifacts: page(s.artifacts, url) });
      s.artifacts = s.artifacts.filter((a) => a.id !== Number(art[1]));
      return json(res, 204);
    }
    if (auth !== token) return json(res, 401, { message: "Bad credentials" });
    const exp = s.expires ? { "github-authentication-token-expiration": s.expires } : {};
    const up = path.match(/^\/uploads\/(\d+)\/assets$/);
    if (up) {
      const r = s.releases.find((x) => x.id === Number(up[1]));
      const a = { id: s.next++, name: url.searchParams.get("name"), data: raw };
      r.assets.push(a);
      return json(res, 201, { id: a.id, name: a.name, size: raw.length });
    }
    if (!path.startsWith(`/repos/${repo}`)) return json(res, 404, { message: "Not Found" });
    const rest = path.slice(`/repos/${repo}`.length);
    if (rest === "") return json(res, 200, { full_name: repo, private: s.isPrivate }, exp);
    if (rest === "/releases" && req.method === "GET") return json(res, 200, page(s.releases, url).map((r) => view(r, base)));
    if (rest === "/releases" && req.method === "POST") {
      const b = JSON.parse(raw.toString());
      if (s.tags.has(b.tag_name)) return json(res, 422, { message: "Validation Failed" });
      const r = { id: s.next++, tag_name: b.tag_name, name: b.name, prerelease: !!b.prerelease, assets: [] };
      s.releases.unshift(r);
      s.tags.add(b.tag_name);
      return json(res, 201, view(r, base));
    }
    const byTag = rest.match(/^\/releases\/tags\/(.+)$/);
    if (byTag) {
      const r = s.releases.find((x) => x.tag_name === decodeURIComponent(byTag[1]));
      return r ? json(res, 200, view(r, base)) : json(res, 404, { message: "Not Found" });
    }
    const asset = rest.match(/^\/releases\/assets\/(\d+)$/);
    if (asset) {
      const id = Number(asset[1]);
      if (req.method === "DELETE") {
        for (const r of s.releases) r.assets = r.assets.filter((a) => a.id !== id);
        return json(res, 204);
      }
      const a = s.releases.flatMap((r) => r.assets).find((x) => x.id === id);
      res.writeHead(200, { "content-type": "application/octet-stream" });
      return res.end(a.data);
    }
    const one = rest.match(/^\/releases\/(\d+)$/);
    if (one) {
      const r = s.releases.find((x) => x.id === Number(one[1]));
      if (req.method === "DELETE") {
        s.releases = s.releases.filter((x) => x !== r);
        return json(res, 204);
      }
      Object.assign(r, JSON.parse(raw.toString()));
      return json(res, 200, view(r, base));
    }
    const ref = rest.match(/^\/git\/refs\/tags\/(.+)$/);
    if (ref && req.method === "DELETE") {
      s.tags.delete(decodeURIComponent(ref[1]));
      return json(res, 204);
    }
    return json(res, 404, { message: "Not Found" });
  });
  const seed = (tag, { prerelease = false } = {}) => {
    s.releases.push({ id: s.next++, tag_name: tag, name: tag, prerelease, assets: [{ id: s.next++, name: `${tag}.tar.gz.gpg`, data: Buffer.from("old") }] });
    s.tags.add(tag);
  };
  return {
    state: s,
    seed,
    start: (port = 0) => new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}`))),
    stop: () => new Promise((ok) => { server.closeAllConnections?.(); server.close(ok); }),
  };
}

if (process.argv[1]?.endsWith("backup-store-standin.mjs")) {
  const s = standIn();
  // One file far past its 30 days, so CI can see it go.
  s.seed("db-backup-20260101T2100Z-0000000");
  console.log(await s.start(Number(process.argv[2] ?? 4599)));
}
