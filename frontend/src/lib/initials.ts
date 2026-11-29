/** Initials from a person's name (R-AUTH-6): the first letter of the first and last words,
 * in capitals, such as "AR" for "Ana Ruiz". One word, or an email, gives one letter. */
export function initials(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}
