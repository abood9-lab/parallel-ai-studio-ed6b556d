import { Brain, FileCode2, Globe, Sparkles, Terminal, type LucideIcon } from "lucide-react";
import type { AgentAction, AgentActionKind } from "@/lib/agent-activity";

const ICONS: Record<AgentActionKind, LucideIcon> = {
  search: Globe,
  think: Brain,
  file: FileCode2,
  command: Terminal,
  work: Sparkles,
};

const MAX_ICONS = 8;
const CELLS = [0, 1, 2, 1, 2, 3, 2, 3, 4];

/** Animated 3×3 brand mark shown while the assistant is busy. */
export function AgentGlyph() {
  return (
    <span className="agent-glyph" aria-hidden="true">
      {CELLS.map((step, index) => (
        <i key={index} style={{ animationDelay: `${step * 120}ms` }} />
      ))}
    </span>
  );
}

/** Live line under a message: what the assistant is doing right now. */
export function AgentWorking({ activity }: { activity: AgentAction }) {
  const Icon = ICONS[activity.kind];
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="agent-working"
      className="flex min-w-0 items-center gap-2.5 py-1 text-sm"
    >
      {activity.kind !== "work" && <Icon className="size-3.5 shrink-0 text-muted-foreground" />}
      <AgentGlyph />
      <span dir="ltr" className="agent-shimmer min-w-0 truncate font-medium">
        {activity.label}
      </span>
    </div>
  );
}

/** Compact row of the steps taken so far, with their count. */
export function AgentActionsBar({ actions }: { actions: AgentAction[] }) {
  if (actions.length === 0) return null;
  const shown = actions.slice(-MAX_ICONS);
  return (
    <div
      data-testid="agent-actions"
      className="flex items-center gap-2 text-xs text-muted-foreground"
    >
      <span className="flex items-center gap-1.5">
        {shown.map((action, index) => {
          const Icon = ICONS[action.kind];
          return (
            <span key={`${action.label}-${index}`} title={action.label} className="agent-action">
              <Icon className="size-3.5" />
            </span>
          );
        })}
      </span>
      <span className="font-medium tabular-nums">
        {actions.length} action{actions.length === 1 ? "" : "s"}
      </span>
    </div>
  );
}
