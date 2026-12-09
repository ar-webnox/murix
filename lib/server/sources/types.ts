import type { Candidate } from "../../types";
import type { Budget } from "../http";
export type Query = { text: string; title?: string; artist?: string };
export type Source = { id: string; name: string; enabled(): boolean; search(q: Query, b: Budget): Promise<Candidate[]> };
