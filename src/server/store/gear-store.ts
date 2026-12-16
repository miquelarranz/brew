import type { Grinder, Method } from "./types";

/** Read access to the seeded grinders and methods. */
export interface GearStore {
  listGrinders(): Promise<Grinder[]>;
  getGrinder(id: string): Promise<Grinder | null>;
  listMethods(): Promise<Method[]>;
  getMethod(id: string): Promise<Method | null>;
}
