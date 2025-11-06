import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";
import { db } from "./db";
import { users, invitations } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000;
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  const claims = typeof tokens.claims === 'function' ? tokens.claims() : tokens.claims;
  user.claims = claims;
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = claims?.exp;
}

async function upsertUser(
  claims: any,
  inviteToken?: string,
) {
  // Check if user already exists by email (since email is the conflict target in storage.upsertUser)
  const existingUser = await db.query.users.findFirst({
    where: eq(users.email, claims["email"]),
  });

  // If user doesn't exist, validate and consume invitation token
  if (!existingUser) {
    // Check if this is admin@admin.com (first admin user)
    if (claims["email"] === "admin@admin.com") {
      // Allow admin registration without invitation
      await storage.upsertUser({
        id: claims["sub"],
        email: claims["email"],
        firstName: claims["first_name"],
        lastName: claims["last_name"],
        profileImageUrl: claims["profile_image_url"],
      });
      
      // Set as admin
      await db.update(users)
        .set({ isAdmin: true })
        .where(eq(users.id, claims["sub"]));
      
      return;
    }

    // For non-admin new users, require valid invitation
    if (!inviteToken) {
      throw new Error("Invitation required");
    }

    // Validate and atomically consume invitation token
    const invitation = await db.query.invitations.findFirst({
      where: eq(invitations.token, inviteToken),
    });

    if (!invitation) {
      throw new Error("Invalid invitation");
    }

    if (invitation.usedAt) {
      throw new Error("Invitation already used");
    }

    if (new Date() > new Date(invitation.expiresAt)) {
      throw new Error("Invitation expired");
    }

    // If invitation has specific email, verify it matches
    if (invitation.email && invitation.email !== claims["email"]) {
      throw new Error("Invitation email mismatch");
    }

    // Atomically mark invitation as used BEFORE creating user
    // This prevents replay attacks - if this succeeds, no other process can use it
    // The AND usedAt IS NULL ensures only one concurrent login can succeed
    const updateResult = await db.update(invitations)
      .set({ 
        usedAt: new Date(), 
        usedById: claims["sub"]
      })
      .where(
        sql`${invitations.token} = ${inviteToken} AND ${invitations.usedAt} IS NULL`
      )
      .returning();

    if (!updateResult || updateResult.length === 0) {
      throw new Error("Invitation already consumed or invalid");
    }
  }

  // Create or update user
  await storage.upsertUser({
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  });
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify = async (
    req: any,
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    done: passport.AuthenticateCallback
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    
    try {
      const claims = typeof tokens.claims === 'function' ? tokens.claims() : tokens.claims;
      const inviteToken = req?.session?.inviteToken;
      await upsertUser(claims, inviteToken);
      
      done(null, user);
    } catch (error) {
      done(error as Error, false);
    } finally {
      // Always clear invite token from session (success or failure)
      // This prevents token reuse and lingering stale tokens
      if (req?.session?.inviteToken) {
        delete req.session.inviteToken;
      }
    }
  };

  const registeredStrategies = new Set<string>();

  const ensureStrategy = (domain: string) => {
    const strategyName = `replitauth:${domain}`;
    if (!registeredStrategies.has(strategyName)) {
      const strategy = new Strategy(
        {
          name: strategyName,
          config,
          scope: "openid email profile offline_access",
          callbackURL: `https://${domain}/api/callback`,
          passReqToCallback: true,
        },
        verify,
      );
      passport.use(strategy);
      registeredStrategies.add(strategyName);
    }
  };

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    ensureStrategy(req.hostname);
    
    // Save invitation token in session if provided
    if (req.query.invite) {
      (req.session as any).inviteToken = req.query.invite;
    }
    
    passport.authenticate(`replitauth:${req.hostname}`, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      successReturnToOrRedirect: "/",
      failureRedirect: "/invitation-required",
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};
