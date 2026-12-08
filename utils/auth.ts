import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { bearer } from "better-auth/plugins";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "./db";
import { configuredAppURL, configuredAuthURL, configuredOrigin } from "./appPath.mjs";
import { sendEmail } from "./email";
import { resetPasswordEmail, verifyEmailEmail } from "./emailTemplates";
import { localeFromRequestHeaders } from "./locale";

// Linkurile din email se construiesc din URL-ul aplicației (include basePath /crama),
// nu din `url` primit de la better-auth, care pornește de la baseURL fără basePath.
const appLink = (path: string) => `${configuredAppURL()}${path}`;

export const auth = betterAuth({
  baseURL: configuredAuthURL(),
  basePath: "/api/auth",
  // bearer: aplicația mobilă (ARCH-008) trimite tokenul de sesiune în Authorization: Bearer <token>
  plugins: [nextCookies(), bearer()],
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  trustedOrigins: ["http://localhost:3000", configuredOrigin()],
  // SEC-009: limite stricte pe endpointurile sensibile (în memorie, o singură instanță)
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "memory",
    customRules: {
      // Citirea sesiunii (la fiecare pagină: meniul, ThemeSync) nu intră în limita globală de 100/min pe IP;
      // altfel utilizatorii din spatele aceluiași IP (sau un tab activ mult) primeau 429 și păreau delogați
      "/get-session": false,
      "/sign-in/email": { window: 60, max: 5 },
      // E2E creează un cont nou pe test; AUTH_SIGNUP_MAX se setează doar în playwright.config.mjs
      "/sign-up/email": { window: 60 * 60, max: Number(process.env.AUTH_SIGNUP_MAX) || 5 },
      "/change-password": { window: 10 * 60, max: 5 },
      "/request-password-reset": { window: 60 * 60, max: 3 },
      "/reset-password": { window: 10 * 60, max: 5 },
    },
  },
  advanced: {
    // În spatele reverse proxy-ului IP-ul real vine din headere. x-real-ip (setat de proxy) e preferat:
    // x-forwarded-for poate fi falsificat de client dacă proxy-ul îl concatenează în loc să-l suprascrie
    ipAddress: { ipAddressHeaders: ["x-real-ip", "x-forwarded-for"] },
  },
  emailAndPassword: {
    enabled: true,
    // Nu blocăm login-ul conturilor neverificate (conturile existente nu au email confirmat)
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    // Limba emailului vine din cont (Setări → Limbă); fără alegere, româna
    sendResetPassword: async ({ user, token }) => {
      const url = appLink(`/reset-password?token=${encodeURIComponent(token)}`);
      await sendEmail({ to: user.email, ...resetPasswordEmail({ name: user.name, url, lang: (user as { locale?: string }).locale ?? undefined }) });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, token }) => {
      const callbackURL = `${new URL(configuredAppURL()).pathname.replace(/\/$/, "")}/dashboard?verified=1`;
      const url = appLink(`/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(callbackURL)}`);
      await sendEmail({ to: user.email, ...verifyEmailEmail({ name: user.name, url, lang: (user as { locale?: string }).locale ?? undefined }) });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 zile
    updateAge: 60 * 60 * 24, // reînnoire la fiecare zi
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minute cache cookie
    },
  },
  // Contul nou primește limba în care a fost creat (cookie-ul dispozitivului sau limba browserului), ca emailul
  // de confirmare și cele programate să plece în limba utilizatorului
  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => ({ data: { ...user, locale: localeFromRequestHeaders(context?.headers) } }),
      },
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "USER",
        input: false,
      },
      // Tema din Setări (DESIGN-011), în sesiune ca să ajungă și pe alte dispozitive
      theme: {
        type: "string",
        required: false,
        input: false,
      },
      // Limba din Setări (I18N), în sesiune ca LocaleSync s-o aplice pe un dispozitiv nou
      locale: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
