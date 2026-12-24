export const ROOM_CODE_LENGTH = 6;

/** What rooms are named with: letters and digits that are not mistaken for each other (no I, O, 0 or 1). */
const NOT_IN_CODES = /[^A-HJ-NP-Z2-9]/g;

/** The characters of a code out of what was typed or pasted, with or without the hyphen. */
export const cleanRoomCode = (typed: string): string => typed.toUpperCase().replace(NOT_IN_CODES, '').slice(0, ROOM_CODE_LENGTH);

/** "ABC234" as rooms are called: "ABC-234". */
export const formatRoomCode = (chars: string): string => `${chars.slice(0, 3)}-${chars.slice(3)}`;
