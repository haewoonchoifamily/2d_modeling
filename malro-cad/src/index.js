// Cloudflare Workers 진입점: POST /api/draw 는 Claude로 도면 생성, 나머지는 정적 파일(public)
import Anthropic from "@anthropic-ai/sdk";
import { RULES } from "./rules.js";

const MODEL = "claude-opus-5-5";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX_BODY = 8 * 1024 * 1024;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });
const fail = (status, code, message) => json(status, { code, message });

// 모델 답에서 JSON 객체만 꺼냅니다(혹시 코드펜스가 붙어 와도 처리).
function extractJson(text) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no json");
  return JSON.parse(text.slice(start, end + 1));
}

// 화면에서 넣은 사용자 키(x-anthropic-key)가 있으면 그 키로, 없으면 서버에 저장된 키로 부릅니다.
const userKeyOf = (request) => (request.headers.get("x-anthropic-key") || "").trim();

async function draw(request, env) {
  const userKey = userKeyOf(request);
  const apiKey = userKey || env.ANTHROPIC_API_KEY;
  if (!apiKey) return fail(401, "no_key", "API 키가 없습니다");
  // PIN은 서버 키를 빌려 쓸 때만 확인합니다(자기 키를 넣은 사람은 자기 비용으로 씀).
  if (!userKey && env.APP_PIN && request.headers.get("x-app-pin") !== env.APP_PIN) return fail(401, "bad_pin", "PIN이 맞지 않습니다");
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return fail(413, "too_large", "요청이 너무 큽니다");

  let body;
  try { body = await request.json(); } catch { return fail(400, "bad_request", "JSON 본문이 필요합니다"); }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 4000) : "";
  if (!prompt) return fail(400, "bad_request", "prompt가 비어 있습니다");

  let text = RULES + "\n\n";
  text += body.current
    ? "현재 도면:\n" + JSON.stringify(body.current) + "\n\n수정 요청:\n" + prompt
    : "그릴 도면:\n" + prompt;

  const content = [];
  const img = body.image;
  if (img && typeof img.data === "string" && IMAGE_TYPES.includes(img.media_type)) {
    content.push({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } });
    text += "\n\n(첨부한 손스케치 이미지를 참고해 형상과 배치를 해석하세요. 글로 적은 치수가 스케치보다 우선합니다.)";
  }
  content.push({ type: "text", text });

  const client = new Anthropic({ apiKey });
  let message;
  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 64000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content }],
    });
    message = await stream.finalMessage();
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return fail(401, "bad_key", "API 키가 올바르지 않습니다");
    if (err instanceof Anthropic.RateLimitError) return fail(429, "rate_limited", "요청이 많습니다");
    if (err instanceof Anthropic.BadRequestError) return fail(400, "too_large", err.message);
    if (err instanceof Anthropic.APIError) return fail(502, "upstream", `Claude API 오류 (${err.status ?? "?"})`);
    throw err;
  }

  if (message.stop_reason === "refusal") return fail(422, "refused", "요청을 처리할 수 없습니다");
  const answer = message.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try {
    return json(200, { drawing: extractJson(answer) });
  } catch {
    return fail(502, "invalid_json", message.stop_reason === "max_tokens" ? "도면이 너무 길어 잘렸습니다" : "도면 JSON을 읽지 못했습니다");
  }
}

// 화면에서 넣은 키가 유효한지 확인합니다(모델 목록 조회: 토큰을 쓰지 않음).
async function checkKey(request) {
  const key = userKeyOf(request);
  if (!key) return fail(400, "no_key", "API 키가 없습니다");
  try {
    await new Anthropic({ apiKey: key }).models.list({ limit: 1 });
    return json(200, { ok: true });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return fail(401, "bad_key", "API 키가 올바르지 않습니다");
    if (err instanceof Anthropic.APIError) return fail(502, "upstream", `Claude API 오류 (${err.status ?? "?"})`);
    throw err;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/status") return json(200, { serverKey: !!env.ANTHROPIC_API_KEY, pin: !!env.APP_PIN });
    if (url.pathname === "/api/check-key") {
      if (request.method !== "POST") return fail(405, "method", "POST만 지원합니다");
      return checkKey(request);
    }
    if (url.pathname === "/api/draw") {
      if (request.method !== "POST") return fail(405, "method", "POST만 지원합니다");
      return draw(request, env);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  },
};
