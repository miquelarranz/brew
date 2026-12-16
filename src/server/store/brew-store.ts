import type { Brew, BrewInput } from "./types";

export interface BrewStore {
  /** When input.isBest, clears the flag on other brews of the same bag and method. */
  create(input: BrewInput): Promise<Brew>;
  get(id: string): Promise<Brew | null>;
  /** Newest brewed_at first. */
  list(filter?: { bagId?: string }): Promise<Brew[]>;
  update(id: string, input: BrewInput): Promise<Brew | null>;
  delete(id: string): Promise<boolean>;
}
