import { createMemoryStores } from "./memory";
import { storesContract } from "./stores.contract";

storesContract("memory", async () => createMemoryStores());
