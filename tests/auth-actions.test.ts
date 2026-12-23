import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockSignInWithPassword,
  mockSignUp,
  mockResend,
  mockSignInWithOAuth,
  mockResetPasswordForEmail,
  mockUpdateUser,
  mockGetUser,
  mockSignOut,
  mockRedirect,
} = vi.hoisted(() => ({
  mockSignInWithPassword: vi.fn(),
  mockSignUp: vi.fn(),
  mockResend: vi.fn(),
  mockSignInWithOAuth: vi.fn(),
  mockResetPasswordForEmail: vi.fn(),
  mockUpdateUser: vi.fn(),
  mockGetUser: vi.fn(),
  mockSignOut: vi.fn(),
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
      resend: mockResend,
      signInWithOAuth: mockSignInWithOAuth,
      resetPasswordForEmail: mockResetPasswordForEmail,
      updateUser: mockUpdateUser,
      getUser: mockGetUser,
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

vi.mock("@/lib/supabase/profile", () => ({
  ensureUserProfile: vi.fn().mockResolvedValue(undefined),
  getUserRoleSafe: vi.fn().mockResolvedValue(null),
}));

import {
  loginWithEmailPassword,
  signUpWithEmailPassword,
  resendConfirmationEmail,
  requestPasswordReset,
  updatePassword,
  loginWithGoogle,
} from "@/server/actions/auth";

describe("authentication server actions (production confirmation & OAuth)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ncndbdtsrdsimgkyvwbb.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "real-anon-key";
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

  it("maps unconfirmed email login with email_unconfirmed code", async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: "Email not confirmed" },
    });
    const fd = new FormData();
    fd.set("email", "unverified@example.com");
    fd.set("password", "secret123");

    const res = await loginWithEmailPassword(fd);
    expect(res).toMatchObject({ code: "email_unconfirmed" });
    expect(res?.error).toContain("confirm your email");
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

  it("sends email confirmation on signup without bypassing email verification", async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u-new", email: "newuser@example.com", identities: [{}] }, session: null },
      error: null,
    });

    const fd = new FormData();
    fd.set("email", "NewUser@Example.com");
    fd.set("fullName", "New User");
    fd.set("password", "secret123");
    fd.set("confirmPassword", "secret123");

    const res = await signUpWithEmailPassword(fd);
    expect(res).toMatchObject({ success: true, requiresConfirmation: true });
    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "newuser@example.com",
        password: "secret123",
      })
    );
  });

  it("rejects mismatched password confirmation on signup", async () => {
    const fd = new FormData();
    fd.set("email", "newuser@example.com");
    fd.set("fullName", "New User");
    fd.set("password", "secret123");
    fd.set("confirmPassword", "different123");

    const res = await signUpWithEmailPassword(fd);
    expect(res?.error).toContain("do not match");
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("resends confirmation email via supabase.auth.resend", async () => {
    mockResend.mockResolvedValueOnce({ error: null });
    const fd = new FormData();
    fd.set("email", "Pending@Example.com");
    const res = await resendConfirmationEmail(fd);
    expect(res?.success).toBe(true);
    expect(mockResend).toHaveBeenCalledWith(
      expect.objectContaining({ type: "signup", email: "pending@example.com" })
    );
  });

  it("returns identical neutral response for existing and new signup emails (no enumeration)", async () => {
    // 1. New email
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u-new", email: "newuser@example.com", identities: [{}] }, session: null },
      error: null,
    });
    const newFd = new FormData();
    newFd.set("email", "newuser@example.com");
    newFd.set("fullName", "New User");
    newFd.set("password", "secret123");
    newFd.set("confirmPassword", "secret123");
    const newRes = await signUpWithEmailPassword(newFd);

    // 2. Existing email masked by Supabase (identities: [])
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "dup", identities: [] }, session: null },
      error: null,
    });
    const dupFd = new FormData();
    dupFd.set("email", "existing@example.com");
    dupFd.set("fullName", "Existing User");
    dupFd.set("password", "secret123");
    dupFd.set("confirmPassword", "secret123");
    const dupRes = await signUpWithEmailPassword(dupFd);

    // 3. Explicit duplicate error from provider
    mockSignUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { code: "user_already_exists", message: "User already registered" },
    });
    const errDupFd = new FormData();
    errDupFd.set("email", "existing2@example.com");
    errDupFd.set("fullName", "Existing User");
    errDupFd.set("password", "secret123");
    errDupFd.set("confirmPassword", "secret123");
    const errDupRes = await signUpWithEmailPassword(errDupFd);

    expect(dupRes).toEqual(newRes);
    expect(errDupRes).toEqual(newRes);
    expect(newRes).toMatchObject({ success: true, requiresConfirmation: true });
    expect(JSON.stringify(dupRes)).not.toMatch(/already exists|already registered|existing@example\.com/i);
  });

  it("updates password, signs out recovery session, and redirects to /login?reset=success", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "u-1" } } });
    mockUpdateUser.mockResolvedValueOnce({ error: null });
    mockSignOut.mockResolvedValueOnce({ error: null });

    const fd = new FormData();
    fd.set("password", "newpass123");
    fd.set("confirmPassword", "newpass123");

    await expect(updatePassword(fd)).rejects.toThrow("NEXT_REDIRECT:/login?reset=success");
    expect(mockSignOut).toHaveBeenCalled();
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

  it("passes identical normalized email and unmodified password on signup and login", async () => {
    const rawEmail = "  MixedCase.User@Example.COM  ";
    const exactPassword = "  Exact Pass 123!  ";

    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "u-cons", email: "mixedcase.user@example.com", identities: [{}] }, session: null },
      error: null,
    });

    const signupFd = new FormData();
    signupFd.set("email", rawEmail);
    signupFd.set("fullName", "Consistency Test");
    signupFd.set("password", exactPassword);
    signupFd.set("confirmPassword", exactPassword);

    const signupRes = await signUpWithEmailPassword(signupFd);
    expect(signupRes?.success).toBe(true);
    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "mixedcase.user@example.com",
        password: exactPassword,
      })
    );

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u-cons", email: "mixedcase.user@example.com" }, session: {} },
      error: null,
    });

    const loginFd = new FormData();
    loginFd.set("email", rawEmail);
    loginFd.set("password", exactPassword);
    loginFd.set("next", "/account");

    await expect(loginWithEmailPassword(loginFd)).rejects.toThrow("NEXT_REDIRECT:/account");
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: "mixedcase.user@example.com",
      password: exactPassword,
    });
  });

  it("logs safe Supabase diagnostics (code/status/host) while redacting email, password, JWT, OTP, and recovery URL", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const secretPassword = "SuperSecretPassword!99";

    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: {
        message:
          "Failed for diag@example.com https://stitchfits.vercel.app/auth/callback?token_hash=abc123&type=recovery Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig otp=654321",
        code: "invalid_credentials",
        status: 400,
      },
    });

    const fd = new FormData();
    fd.set("email", " Diag@Example.com ");
    fd.set("password", secretPassword);

    const res = await loginWithEmailPassword(fd);
    expect(res).toMatchObject({ code: "invalid_credentials" });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const [label, payload] = warnSpy.mock.calls[0];
    expect(label).toBe("[auth]");
    expect(payload).toMatchObject({
      action: "loginWithEmailPassword",
      host: "ncndbdtsrdsimgkyvwbb.supabase.co",
      code: "invalid_credentials",
      status: 400,
    });
    expect(payload).not.toHaveProperty("email");
    const serialized = JSON.stringify(warnSpy.mock.calls);
    expect(serialized).not.toContain(secretPassword);
    expect(serialized).not.toContain("diag@example.com");
    expect(serialized).not.toContain("token_hash=abc123");
    expect(serialized).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(serialized).not.toContain("654321");
    expect(serialized).toContain("[EMAIL_REDACTED]");
    expect(serialized).toContain("[AUTH_URL_REDACTED]");
    warnSpy.mockRestore();
  });

  it("returns identical neutral responses for resend verification and password reset when account does not exist", async () => {
    mockResend.mockResolvedValueOnce({ error: null });
    const resendOkFd = new FormData();
    resendOkFd.set("email", "user@example.com");
    const resendOk = await resendConfirmationEmail(resendOkFd);

    mockResend.mockResolvedValueOnce({
      error: { code: "user_not_found", message: "User not found" },
    });
    const resendMissingFd = new FormData();
    resendMissingFd.set("email", "missing@example.com");
    const resendMissing = await resendConfirmationEmail(resendMissingFd);
    expect(resendMissing).toEqual(resendOk);

    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null });
    const resetOkFd = new FormData();
    resetOkFd.set("email", "user@example.com");
    const resetOk = await requestPasswordReset(resetOkFd);

    mockResetPasswordForEmail.mockResolvedValueOnce({
      error: { code: "user_not_found", message: "User not found" },
    });
    const resetMissingFd = new FormData();
    resetMissingFd.set("email", "missing@example.com");
    const resetMissing = await requestPasswordReset(resetMissingFd);
    expect(resetMissing).toEqual(resetOk);
  });

  it("sends password recovery link targeting /auth/callback?next=/reset-password", async () => {
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null });
    const fd = new FormData();
    fd.set("email", "  RecoverMe@Example.COM ");

    const res = await requestPasswordReset(fd);
    expect(res?.success).toBe(true);
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith("recoverme@example.com", {
      redirectTo: "http://localhost:3001/auth/callback?next=/reset-password",
    });
  });
});
