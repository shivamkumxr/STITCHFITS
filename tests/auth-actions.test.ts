import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockSignInWithPassword,
  mockSignUp,
  mockSignInWithOAuth,
  mockResetPasswordForEmail,
  mockSignOut,
  mockAdminCreateUser,
  mockRedirect,
} = vi.hoisted(() => ({
  mockSignInWithPassword: vi.fn(),
  mockSignUp: vi.fn(),
  mockSignInWithOAuth: vi.fn(),
  mockResetPasswordForEmail: vi.fn(),
  mockSignOut: vi.fn(),
  mockAdminCreateUser: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`) as Error & { digest?: string };
    err.digest = `NEXT_REDIRECT;replace;${url};307;`;
    throw err;
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(
    new Headers({
      host: "localhost:3001",
    })
  ),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockResolvedValue({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      signInWithOAuth: mockSignInWithOAuth,
      resetPasswordForEmail: mockResetPasswordForEmail,
      signOut: mockSignOut,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { code: "PGRST205" } }),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn().mockImplementation(() => ({
    auth: {
      admin: {
        createUser: mockAdminCreateUser,
      },
    },
  })),
}));

vi.mock("@/lib/supabase/profile", () => ({
  ensureUserProfile: vi.fn().mockResolvedValue(undefined),
  getUserRoleSafe: vi.fn().mockResolvedValue(null),
}));

import {
  loginWithEmailPassword,
  signUpWithEmailPassword,
  loginWithGoogle,
} from "@/server/actions/auth";

describe("authentication server actions (password auth)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ncndbdtsrdsimgkyvwbb.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "real-anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "real-service-key";
  });

  it("maps invalid credentials cleanly on login", async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: "Invalid login credentials" },
    });
    const fd = new FormData();
    fd.set("email", "Test@Example.com");
    fd.set("password", "wrongpass");

    const res = await loginWithEmailPassword(fd);
    expect(res).toMatchObject({ code: "invalid_credentials" });
    expect(res?.error).toContain("Incorrect email or password");
  });

  it("redirects non-admin authenticated user cleanly even when profiles table is absent", async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u-1", email: "user@example.com" }, session: {} },
      error: null,
    });
    const fd = new FormData();
    fd.set("email", "user@example.com");
    fd.set("password", "secret123");
    fd.set("next", "/account");

    await expect(loginWithEmailPassword(fd)).rejects.toThrow("NEXT_REDIRECT:/account");
  });

  it("creates password-hashed user directly without sending confirmation email and signs in", async () => {
    mockAdminCreateUser.mockResolvedValueOnce({
      data: { user: { id: "u-new", email: "newuser@example.com" } },
      error: null,
    });
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u-new", email: "newuser@example.com" }, session: {} },
      error: null,
    });

    const fd = new FormData();
    fd.set("email", "NewUser@Example.com");
    fd.set("fullName", "New User");
    fd.set("password", "secret123");

    await expect(signUpWithEmailPassword(fd)).rejects.toThrow("NEXT_REDIRECT:/account");

    expect(mockAdminCreateUser).toHaveBeenCalledWith({
      email: "newuser@example.com",
      password: "secret123",
      email_confirm: true,
      user_metadata: { full_name: "New User" },
    });
    expect(mockSignUp).not.toHaveBeenCalled();
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: "newuser@example.com",
      password: "secret123",
    });
  });

  it("returns friendly error when email is already registered during signup", async () => {
    mockAdminCreateUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "A user with this email address has already been registered" },
    });
    const fd = new FormData();
    fd.set("email", "existing@example.com");
    fd.set("fullName", "Existing User");
    fd.set("password", "secret123");

    const res = await signUpWithEmailPassword(fd);
    expect(res?.error).toContain("already exists");
  });

  it("returns friendly error when Google OAuth is disabled in Supabase settings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ external: { google: false } }),
      })
    );

    const res = await loginWithGoogle("/account");
    expect(res?.error).toContain("Google sign-in is not enabled");
    vi.unstubAllGlobals();
  });
});
