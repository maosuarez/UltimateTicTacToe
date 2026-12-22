// Shared touch-target sizes. Real size (min*) is preferred over hitSlop, which
// Android ignores outside the parent's bounds.
// 48 is the Android minimum; it also covers the 44 points of iOS.
export const MIN_TOUCH = 48;

/** Spread into a style that must be a full-size touch target. */
export const touchBox = { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center' } as const;

/** Spread into text-field styles: fields are tapped, too. */
export const touchField = { minHeight: MIN_TOUCH } as const;

/** Inline text links: full row height, centered text. */
export const touchLink = { ...touchBox, alignItems: 'center', paddingHorizontal: 8 } as const;
