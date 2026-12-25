/**
 * Stands in for the OpenAI API in the browser tests. It refuses a request
 * that the real API would refuse, and answers what the photo asks for: a
 * photo that ends in "sem-texto" has nothing to read, one that ends in
 * "avaria" makes it fail, and any other, such as one from the camera, gets
 * the translation below.
 */
import { createServer } from "node:http";
import { z } from "zod";
import { TRANSLATION } from "./book.ts";

const requestSchema = z.object({
  model: z.literal("gpt-6-luna"),
  store: z.literal(false),
  instructions: z.string().min(1),
  input: z.tuple([
    z.object({
      role: z.literal("user"),
      content: z.tuple([
        z.object({
          type: z.literal("input_image"),
          image_url: z.string().startsWith("data:image/jpeg;base64,"),
          detail: z.string(),
        }),
      ]),
    }),
  ]),
  text: z.object({ format: z.object({ type: z.literal("json_schema"), strict: z.literal(true) }) }),
});

/** Long enough to see the "translating" screen. */
const ANSWER_DELAY_MS = 600;

const server = createServer((request, response) => {
  const answer = (status: number, body: unknown) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (request.url === "/health") return answer(200, { status: "ok" });
  if (request.url !== "/v1/responses" || request.method !== "POST") return answer(404, {});
  if (request.headers.authorization !== `Bearer ${process.env["OPENAI_API_KEY"]}`) return answer(401, {});

  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const parsed = requestSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    if (!parsed.success) return answer(400, { error: { message: parsed.error.message } });

    const [, base64 = ""] = parsed.data.input[0].content[0].image_url.split(",");
    const ending = Buffer.from(base64, "base64").subarray(-20).toString("latin1");
    if (ending.endsWith("avaria")) return answer(500, { error: { message: "Internal error" } });

    const paragraphs = ending.endsWith("sem-texto") ? [] : TRANSLATION;
    setTimeout(
      () =>
        answer(200, {
          status: "completed",
          output: [
            { type: "reasoning", summary: [] },
            {
              type: "message",
              role: "assistant",
              content: [{ type: "output_text", text: JSON.stringify({ paragraphs }), annotations: [] }],
            },
          ],
        }),
      ANSWER_DELAY_MS,
    );
  });
});

server.listen(Number(process.env["PORT"]));
