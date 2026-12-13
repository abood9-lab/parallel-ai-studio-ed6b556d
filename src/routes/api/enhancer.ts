import { createFileRoute } from "@tanstack/react-router";
import { generateChatCompletion, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const EnhancerSchema = z.object({
  message: z.string().min(1).max(8000),
});

export const Route = createFileRoute("/api/enhancer")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateApiRequest } = await import("@/lib/request-auth.server");
        const caller = await authenticateApiRequest(request);
        if (!caller) return Response.json({ error: "Authentication required" }, { status: 401 });
        const userRes = { user: { id: caller.userId } };

        let body: z.infer<typeof EnhancerSchema>;
        try {
          body = EnhancerSchema.parse(await request.json());
        } catch {
          return Response.json({ error: "Invalid prompt" }, { status: 400 });
        }

        const { consumeUsage } = await import("@/lib/billing.server");
        const allowance = await consumeUsage(userRes.user.id, "ai");
        if (!allowance.ok) {
          return Response.json({ error: allowance.message, limit: true }, { status: 429 });
        }

        try {
          const completion = await generateChatCompletion({
            model: "openai/gpt-6.1-terra",
            messages: [
              {
                role: "system",
                content:
                  "Improve the user's software-building prompt so it is clear, specific, and actionable. Respond ONLY with the improved prompt in the same language, with no preamble.",
              },
              { role: "user", content: body.message },
            ],
          });
          const improved = completion.choices?.[0]?.message?.content ?? body.message;
          return Response.json({ enhanced: improved.trim() });
        } catch (err) {
          const msg = err instanceof GatewayError ? err.message : "Enhancement failed";
          return Response.json({ error: msg }, { status: 500 });
        }
      },
    },
  },
});
