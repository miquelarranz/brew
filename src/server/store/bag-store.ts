import type { Bag, BagInput } from "./types";

export type DeleteBagResult = "deleted" | "not_found" | "has_brews";

export interface BagStore {
  create(input: BagInput): Promise<Bag>;
  get(id: string): Promise<Bag | null>;
  /** Newest first. */
  list(): Promise<Bag[]>;
  update(id: string, input: BagInput): Promise<Bag | null>;
  /** Refuses ("has_brews") when the bag has brews; mark it finished instead (ADR 0002). */
  delete(id: string): Promise<DeleteBagResult>;
}
