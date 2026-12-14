import { Outlet, createFileRoute, useParams, useSearch } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/ChatWorkspace";

// The workspace lives on this layout so it stays mounted when a new chat's address changes from
// /chat to /chat/<id> mid-reply; mounting it per child route dropped the running generation.
export const Route = createFileRoute("/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  const { id } = useParams({ strict: false });
  const { prompt, provider, model, mode, appPlatform } = useSearch({ strict: false });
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
