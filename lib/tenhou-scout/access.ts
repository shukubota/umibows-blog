/**
 * 画面の読み取りを使わせてよいか。
 * 公開環境では、誰でも所有者のキーで Claude を呼べてしまわないよう、Basic認証を通った人だけに限る。
 * サーバーアクションはページを経由せず直接呼べるので、middleware に任せずここでも確かめる。
 */
export function canReadScreen(
  authorization: string | null,
  env: Record<string, string | undefined> = process.env
): boolean {
  const usesClaude =
    !env.OLLAMA_MODEL && Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_VERTEX_PROJECT_ID);
  if (env.NODE_ENV !== "production" || !usesClaude) return true;
  // パスワード未設定のときに middleware が使う既定値は推測できるので、認証とみなさない
  if (env.BASIC_AUTH_ENABLED !== "true" || !env.BASIC_AUTH_PASSWORD) return false;
  const credentials = `${env.BASIC_AUTH_USER || "admin"}:${env.BASIC_AUTH_PASSWORD}`;
  return authorization === `Basic ${Buffer.from(credentials).toString("base64")}`;
}
