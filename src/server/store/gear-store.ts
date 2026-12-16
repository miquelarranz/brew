import type { Grinder, GrinderInput, Method } from "./types";

export type GrinderWrite = Grinder | "not_found" | "stale";
export type GrinderDelete = "deleted" | "not_found" | "has_brews";

/** Grinders (editable) and methods (seeded, read only). */
export interface GearStore {
  listGrinders(): Promise<Grinder[]>;
  getGrinder(id: string): Promise<Grinder | null>;
  createGrinder(input: GrinderInput): Promise<Grinder>;
  /** Saves only when the stored `updatedAt` still equals `expectedUpdatedAt`, else "stale". Replaces the hints. */
  updateGrinder(id: string, input: GrinderInput, expectedUpdatedAt: Date): Promise<GrinderWrite>;
  /** Refused with "has_brews" while any brew uses the grinder. */
  deleteGrinder(id: string): Promise<GrinderDelete>;
  listMethods(): Promise<Method[]>;
  getMethod(id: string): Promise<Method | null>;
}
