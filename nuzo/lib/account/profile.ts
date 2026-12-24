import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { customers, GENDERS, type Gender } from "../db/schema";

export interface Profile {
  readonly firstName: string | null;
  readonly lastName: string | null;
  /** YYYY-MM-DD. */
  readonly birthDate: string | null;
  readonly gender: Gender | null;
  readonly completedAt: Date | null;
}

export type ProfileField = "firstName" | "lastName" | "birthDate" | "gender";
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export type ParsedProfile =
  | { readonly ok: true; readonly profile: Omit<Profile, "completedAt"> }
  | { readonly ok: false; readonly errors: ProfileErrors };

const NAME_PATTERN = /^[\p{L}][\p{L}\p{M}' ’-]*$/u;
const NAME_MAX = 60;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** In France, consent to data processing alone is valid from 15. */
const MIN_AGE = 15;
const MAX_AGE = 120;

/** Answers the form accepts. "unspecified" stays in the database enum for older profiles only. */
const ANSWERED_GENDERS: readonly Gender[] = GENDERS.filter((g) => g !== "unspecified");

const isAnsweredGender = (value: unknown): value is Gender =>
  typeof value === "string" && ANSWERED_GENDERS.some((g) => g === value);

/** Every field is required: a profile saved before that rule, with a gap, is asked again. */
export function isProfileComplete(profile: Profile | null): boolean {
  return Boolean(
    profile?.completedAt && profile.firstName && profile.lastName && profile.birthDate && isAnsweredGender(profile.gender),
  );
}

function text(form: FormData, field: ProfileField): string {
  const value = form.get(field);
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function nameError(value: string): string | null {
  if (!value) return "Renseignez ce champ.";
  if (value.length > NAME_MAX || !NAME_PATTERN.test(value)) return "Lettres, espaces, tirets et apostrophes uniquement.";
  return null;
}

function ageOn(birth: Date, today: Date): number {
  const age = today.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate());
  return beforeBirthday ? age - 1 : age;
}

function birthDateError(value: string): string | null {
  if (!DATE_PATTERN.test(value)) return "Renseignez votre date de naissance.";
  const birth = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(birth.getTime()) || birth.toISOString().slice(0, 10) !== value) return "Date invalide.";
  const age = ageOn(birth, new Date());
  if (age < MIN_AGE) return `Il faut avoir au moins ${MIN_AGE} ans pour créer un compte.`;
  if (age > MAX_AGE) return "Date invalide.";
  return null;
}

/** Reads the profile form. Every field is required. */
export function parseProfile(form: FormData): ParsedProfile {
  const errors: ProfileErrors = {};
  const pick = (field: "firstName" | "lastName" | "birthDate", check: (value: string) => string | null): string | null => {
    const value = text(form, field);
    const error = check(value);
    if (error) errors[field] = error;
    return error ? null : value;
  };
  const firstName = pick("firstName", nameError);
  const lastName = pick("lastName", nameError);
  const birthDate = pick("birthDate", birthDateError);
  const rawGender = form.get("gender");
  const gender = isAnsweredGender(rawGender) ? rawGender : null;
  if (!gender) errors.gender = "Choisissez une réponse.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, profile: { firstName, lastName, birthDate, gender } };
}

export async function getProfile(db: Database, email: string): Promise<Profile | null> {
  const [row] = await db
    .select({
      firstName: customers.firstName,
      lastName: customers.lastName,
      birthDate: customers.birthDate,
      gender: customers.gender,
      completedAt: customers.profileCompletedAt,
    })
    .from(customers)
    .where(eq(customers.email, email));
  return row ?? null;
}

export async function saveProfile(db: Database, email: string, profile: Omit<Profile, "completedAt">): Promise<void> {
  const values = { ...profile, profileCompletedAt: sql`now()` };
  await db
    .insert(customers)
    .values({ email, ...values })
    .onConflictDoUpdate({ target: customers.email, set: values });
}
