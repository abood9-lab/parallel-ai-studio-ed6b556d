import { describe, expect, it } from "vitest";
import { agentActions, currentActivity, type AgentProgress } from "@/lib/agent-activity";

const base: AgentProgress = {
  searched: false,
  searching: false,
  thought: false,
  thinking: false,
  files: [],
  commands: [],
  livePath: "",
};

describe("agent activity", () => {
  it("says Working until something more specific is happening", () => {
    expect(currentActivity(base).label).toBe("Working");
    expect(currentActivity({ ...base, thought: true, thinking: true }).label).toBe("Thinking");
    expect(currentActivity({ ...base, searched: true, searching: true }).label).toBe(
      "Searching the web",
    );
  });

  it("names the file being written, and only while it is in this message", () => {
    const writing = { ...base, files: ["index.html", "src/App.tsx"], livePath: "src/App.tsx" };
    expect(currentActivity(writing)).toEqual({ kind: "file", label: "Writing src/App.tsx" });
    expect(currentActivity({ ...base, livePath: "src/App.tsx" }).label).toBe("Working");
  });

  it("counts one action per search, plan, file and command", () => {
    const actions = agentActions({
      ...base,
      searched: true,
      thought: true,
      files: ["a.ts", "b.ts"],
      commands: ["npm install\nnpm test"],
    });
    expect(actions.map((a) => a.kind)).toEqual(["search", "think", "file", "file", "command"]);
    expect(actions.at(-1)?.label).toBe("Command: npm install");
  });
});
