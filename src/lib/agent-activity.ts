/** What the assistant is doing, derived from the message as it streams. */
export type AgentActionKind = "search" | "think" | "file" | "command" | "work";

export interface AgentAction {
  kind: AgentActionKind;
  /** Short description, shown as the icon's tooltip. */
  label: string;
}

export interface AgentProgress {
  /** True once a web search started for this message. */
  searched: boolean;
  /** True while the web search is still running. */
  searching: boolean;
  /** True once the model wrote a reasoning block. */
  thought: boolean;
  /** True while the reasoning block is still open. */
  thinking: boolean;
  files: string[];
  commands: string[];
  /** Path of the file being written right now, or "". */
  livePath: string;
}

/** Every step taken so far, in the order the user sees them. */
export function agentActions(progress: AgentProgress): AgentAction[] {
  const actions: AgentAction[] = [];
  if (progress.searched) actions.push({ kind: "search", label: "Searched the web" });
  if (progress.thought) actions.push({ kind: "think", label: "Planned the approach" });
  for (const path of progress.files) actions.push({ kind: "file", label: `Wrote ${path}` });
  for (const command of progress.commands)
    actions.push({ kind: "command", label: `Command: ${command.split("\n")[0] ?? ""}` });
  return actions;
}

/** The single thing happening now; falls back to a plain "Working". */
export function currentActivity(progress: AgentProgress): AgentAction {
  if (progress.searching) return { kind: "search", label: "Searching the web" };
  if (progress.thinking) return { kind: "think", label: "Thinking" };
  if (progress.livePath && progress.files.includes(progress.livePath))
    return { kind: "file", label: `Writing ${progress.livePath}` };
  return { kind: "work", label: "Working" };
}
