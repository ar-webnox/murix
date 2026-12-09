import { proxyAudio } from "@/lib/server/proxy";
export const runtime = "nodejs";
export const maxDuration = 60; // Vercel Hobby maximum without paid upgrades
export const dynamic = "force-dynamic";
export const GET = (req: Request) => proxyAudio(req);
