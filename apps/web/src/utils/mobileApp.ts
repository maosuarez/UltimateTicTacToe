/** Where Android players ask to join the closed test, until the app is public on Google Play. */
export const ANDROID_BETA_EMAIL = 'maosuarezbarrer+ultimate@gmail.com';

/** Opens the visitor's mail app with the request started. The + must be encoded or some apps read a space. */
export const androidBetaMailto = (subject: string, body: string): string =>
  `mailto:${ANDROID_BETA_EMAIL.replace('+', '%2B')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
