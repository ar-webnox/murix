import type { LinkKind } from "./url";
export type TrackMeta = { kind: LinkKind; id: string; url: string; title: string; artist?: string; durationSec?: number; artworkUrl?: string; via: "spotify-webapi" | "spotify-oembed"; /** Set when the Web API was configured but failed, so matching fell back to title-only oEmbed. */ degraded?: { code: string; message: string } };
export type Candidate = { id: string; source: string; sourceName: string; title: string; artist?: string; durationSec?: number; artworkUrl?: string; license: string; licenseUrl?: string; landingUrl?: string; fileUrl: string };
export type Verdict = "exact" | "similar" | "alternative";
export type VerifiedTrack = Candidate & { verified: true; mime: string; bytes?: number; score?: number; verdict?: Verdict; fileSig?: string; artSig?: string };
export type SourceStatus = { id: string; name: string; ok: boolean; count: number; error?: string };
export type ResolveResult = { meta: TrackMeta; status: "available" | "possible" | "unavailable" | "unsupported"; message: string; matches: VerifiedTrack[]; alternatives: VerifiedTrack[]; sources: SourceStatus[] };
export type SearchResult = { query: string; results: VerifiedTrack[]; sources: SourceStatus[] };
