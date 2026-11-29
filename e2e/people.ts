// The made-up people the stand-in for Supabase Auth knows (scripts/stand-in-auth.mjs).
// Keep these in step with its PEOPLE list.
export type Person = { email: string; password: string; name: string; initials: string };

export const PEOPLE = {
  ana: { email: "ana@example.com", password: "stand-in-ana", name: "Ana Ruiz", initials: "AR" },
  ben: { email: "ben@example.com", password: "stand-in-ben", name: "Ben Ode", initials: "BO" },
  // No display name: the app shows their email.
  casey: { email: "casey@example.com", password: "stand-in-casey", name: "casey@example.com", initials: "C" },
} satisfies Record<string, Person>;

export const STAND_IN_URL = "http://127.0.0.1:5300";
