import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/chat/$id")({
  head: () => ({
    meta: [
      { title: "Conversation — Codzer" },
      { name: "description", content: "Continue your AI coding session in Codzer." },
      { property: "og:title", content: "Conversation — Codzer" },
      { property: "og:description", content: "Continue your AI coding session in Codzer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatDetailPage,
});

// The workspace itself is rendered by the /chat layout, which reads this route's id.
function ChatDetailPage() {
  return null;
}
