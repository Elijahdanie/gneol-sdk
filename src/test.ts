import z from "zod";
import { ClientModule } from "./toolClient.js";

// Frontend test harness for src/toolClient.ts
// Registers a few tools, then starts the client bridge with this agent's id.

const AGENT_ID = "gneol_soul_5133bea4-e263-4575-9a3c-261fb13e2943";
const SERVER_URL = "http://localhost:3999";

const module = new ClientModule("testing", SERVER_URL);

module.tool({
    name: "create",
    description: "Create a record from the given payload",
    parameters: z.object({
        title: z.string(),
        count: z.number().optional()
    }),
    output: z.object({
        ok: z.boolean(),
        id: z.string()
    }),
    action: async (data) => `creating "${data.title}"`,
    func: async (data, id, apiKeys) => {
        console.log("create called", { data, id, apiKeys });
        return { ok: true, id: id ?? "" };
    },
});

module.tool({
    name: "echo",
    description: "Echo back the provided message",
    parameters: z.object({ message: z.string() }),
    output: z.object({ message: z.string() }),
    func: async (data) => ({ message: data.message }),
});

module.tool({
    name: "fail",
    description: "Always throws — exercises the error path",
    func: async () => {
        console.log('calling fail endpoibt')
        throw new Error("intentional test failure");
    },
});

module.parse(AGENT_ID);