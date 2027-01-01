/** Letters and digits that can't be mistaken for each other when read out by phone. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
/** Ten random characters in three groups, e.g. "Tq8-mW2-4LxR" (architecture §6.2). */
const GROUPS = [3, 3, 4];
const BYTE_VALUES = 256;
const USABLE_VALUES = BYTE_VALUES - (BYTE_VALUES % ALPHABET.length);

function randomCharacter(): string {
  const [value] = crypto.getRandomValues(new Uint8Array(1));
  // The few highest values would make some letters likelier than others, so try again.
  return value !== undefined && value < USABLE_VALUES
    ? ALPHABET.charAt(value % ALPHABET.length)
    : randomCharacter();
}

/** For a new or reset account; it has to be changed at the next sign-in. */
export function createTemporaryPassword(): string {
  return GROUPS.map((length) => Array.from({ length }, randomCharacter).join("")).join("-");
}
