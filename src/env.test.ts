// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const supabaseUrl = "https://supabase.example.test";
const supabaseServiceRoleKey = "test-service-role-key";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("SKIP_ENV_VALIDATION", "");
  vi.stubEnv("GOOGLE_CLIENT_ID", "test-client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-secret");
  vi.stubEnv("DATABASE_URL", "postgresql://user:pass@localhost:5432/test");
  vi.stubEnv("SUPABASE_URL", supabaseUrl);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", supabaseServiceRoleKey);
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAP_API_KEY", "test-public-key");
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAP_ID", "test-map-id");
  vi.stubEnv("NEXT_PRIVATE_GOOGLE_MAP_API_KEY", "test-private-key");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("MapsキーとMap IDの環境変数検証", () => {
  it("キーとMap IDが設定されていれば読み込める", async () => {
    const { env } = await import("./env.js");
    expect(env.NEXT_PUBLIC_GOOGLE_MAP_API_KEY).toBe("test-public-key");
    expect(env.NEXT_PRIVATE_GOOGLE_MAP_API_KEY).toBe("test-private-key");
    expect(env.NEXT_PUBLIC_GOOGLE_MAP_ID).toBe("test-map-id");
  });
  it.each([
    ["NEXT_PUBLIC_GOOGLE_MAP_API_KEY", undefined],
    ["NEXT_PRIVATE_GOOGLE_MAP_API_KEY", undefined],
    ["NEXT_PUBLIC_GOOGLE_MAP_API_KEY", ""],
    ["NEXT_PRIVATE_GOOGLE_MAP_API_KEY", ""],
    ["NEXT_PUBLIC_GOOGLE_MAP_ID", undefined],
    ["NEXT_PUBLIC_GOOGLE_MAP_ID", ""],
    ["NEXT_PUBLIC_GOOGLE_MAP_ID", "   "],
  ])("%s が %j なら読み込み時にエラーになる", async (name, value) => {
    vi.stubEnv(name, value);
    await expect(import("./env.js")).rejects.toThrow(
      "Invalid environment variables",
    );
  });
});

describe("DATABASE_URLの環境変数検証", () => {
  it("PostgreSQLのURLを受け入れる", async () => {
    const { env } = await import("./env.js");
    expect(env.DATABASE_URL).toBe("postgresql://user:pass@localhost:5432/test");
  });

  it.each([undefined, "", "not-a-url"])(
    "不正なURL %j は読み込み時にエラーになる",
    async (value) => {
      vi.stubEnv("DATABASE_URL", value);
      await expect(import("./env.js")).rejects.toThrow(
        "Invalid environment variables",
      );
    },
  );
});

describe("Supabase Storageの環境変数検証", () => {
  it.each([
    ["development", "SUPABASE_URL"],
    ["development", "SUPABASE_SERVICE_ROLE_KEY"],
    ["test", "SUPABASE_URL"],
    ["test", "SUPABASE_SERVICE_ROLE_KEY"],
  ] as const)(
    "%s で %s が未設定なら読み込み時にエラーになる",
    async (mode, name) => {
      vi.stubEnv("NODE_ENV", mode);
      vi.stubEnv(name, undefined);

      await expect(import("./env.js")).rejects.toThrow(
        "Invalid environment variables",
      );
    },
  );

  describe("production", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_SECRET", "test-auth-secret");
    });

    it("両方が有効なら読み込める", async () => {
      const { env } = await import("./env.js");
      expect(env.SUPABASE_URL).toBe(supabaseUrl);
      expect(env.SUPABASE_SERVICE_ROLE_KEY).toBe(supabaseServiceRoleKey);
    });

    it.each([
      ["SUPABASE_URL", undefined],
      ["SUPABASE_URL", "ftp://supabase.example.test"],
      ["SUPABASE_SERVICE_ROLE_KEY", undefined],
      ["SUPABASE_SERVICE_ROLE_KEY", ""],
    ])("%s が %j なら読み込み時にエラーになる", async (name, value) => {
      vi.stubEnv(name, value);
      await expect(import("./env.js")).rejects.toThrow(
        "Invalid environment variables",
      );
    });
  });
});
