import { Outlet, createFileRoute, useParams, useSearch } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/ChatWorkspace";

// The workspace lives on this layout so it stays mounted when a new chat's address changes from
// /chat to /chat/<id> mid-reply; mounting it per child route dropped the running generation.
export const Route = createFileRoute("/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  const { id } = useParams({ strict: false });
  const { prompt, provider, model, mode: searchMode, appPlatform } = useSearch({ strict: false });
  // The loose search type also carries the sign-in page's own "mode" values; only workspace modes apply here.
  const mode = searchMode === "signin" || searchMode === "signup" ? undefined : searchMode;
  return (
    <>
      <ChatWorkspace
        {...(id ? { chatId: id } : {})}
        {...(prompt ? { initialPrompt: prompt } : {})}
        {...(provider ? { initialProvider: provider } : {})}
        {...(model ? { initialModel: model } : {})}
        {...(mode ? { initialMode: mode } : {})}
        {...(appPlatform ? { initialPlatform: appPlatform } : {})}
      />
      <Outlet />
    </>
  );
}
