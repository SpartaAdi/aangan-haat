type Asset = { id: number; name: string; data: Uint8Array };
type Release = { id: number; tag_name: string; name: string; prerelease: boolean; assets: Asset[] };
export function standIn(options?: { token?: string; repo?: string; isPrivate?: boolean; expires?: string; publicRepo?: string; publicToken?: string }): {
  state: { releases: Release[]; tags: Set<string>; artifacts: { id: number; name: string }[]; isPrivate: boolean; expires: string; failNext: number; log: string[] };
  seed: (tag: string, options?: { prerelease?: boolean }) => void;
  start: (port?: number) => Promise<string>;
  stop: () => Promise<void>;
};
