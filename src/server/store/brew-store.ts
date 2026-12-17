import type { Brew, BrewInput } from "./types";

export type BrewWrite = Brew | "not_found" | "stale";

export interface BrewStore {
  /** When input.isBest, clears the flag on other brews of the same bag and method. */
  create(input: BrewInput): Promise<Brew>;
  get(id: string): Promise<Brew | null>;
  /** Newest brewed_at first. */
  list(filter?: { bagId?: string }): Promise<Brew[]>;
  /** Saves only when the stored `updatedAt` still equals `expectedUpdatedAt`, else "stale". Replaces the pour steps. */
  update(id: string, input: BrewInput, expectedUpdatedAt: Date): Promise<BrewWrite>;
  delete(id: string): Promise<boolean>;
}
