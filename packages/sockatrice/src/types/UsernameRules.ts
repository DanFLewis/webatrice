/**
 * The username policy a Servatrice server enforces, as it reports it when it
 * rejects a username at login or registration (`RespUsernameInvalid` with the
 * rules packed into `denied_reason_str`). Parse it with `parseUsernameRules`.
 */
export interface UsernameRules {
  minLength: number;
  maxLength: number;
  allowLowercase: boolean;
  allowUppercase: boolean;
  allowNumerics: boolean;
  allowPunctuationPrefix: boolean;
  /** Every punctuation character a username may contain; empty when none is allowed. */
  allowedPunctuation: string;
  /** Words a username may not contain (the server's `disallowedwords`). */
  disallowedWords: string[];
  /**
   * Free-text naming rules the server shows instead of its word list (the
   * server's `displaydisallowedwords`), one rule per entry.
   */
  serverRules: string[];
  /** Regular expressions a username may not match (the server's `disallowedregexp`). */
  disallowedPatterns: string[];
}
