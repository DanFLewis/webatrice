import type { UsernameRules } from '../types/UsernameRules';

const splitList = (value: string): string[] =>
  value.split(',').map((entry) => entry.trim()).filter((entry) => entry.length > 0);

const isFlagSet = (value: string): boolean => Number.parseInt(value, 10) > 0;

/**
 * Parses the username policy Servatrice packs into `denied_reason_str` when it
 * answers a login or registration with `RespUsernameInvalid`:
 *
 * `min|max|lowercase|uppercase|numerics|punctuationPrefix|punctuation[|words|regexps]`
 *
 * The flags are `0`/`1`. `words` is a comma-separated list, or the server's
 * display rules (one per line) when it starts with a newline; `regexps` is a
 * comma-separated list. Mirrors desktop's
 * `ConnectionController::extractInvalidUsernameMessage`, which accepts the
 * 7-field form of older servers and the 9-field form of current ones.
 *
 * Returns `null` for anything else, including an empty string, so callers fall
 * back to a generic "invalid username" message as desktop does.
 */
export function parseUsernameRules(reasonStr: string | undefined): UsernameRules | null {
  if (!reasonStr) {
    return null;
  }

  const fields = reasonStr.split('|');
  if (fields.length !== 7 && fields.length !== 9) {
    return null;
  }

  const minLength = Number.parseInt(fields[0], 10);
  const maxLength = Number.parseInt(fields[1], 10);
  if (!Number.isFinite(minLength) || !Number.isFinite(maxLength)) {
    return null;
  }

  const words = fields[7] ?? '';
  const showsServerRules = words.startsWith('\n');

  return {
    minLength,
    maxLength,
    allowLowercase: isFlagSet(fields[2]),
    allowUppercase: isFlagSet(fields[3]),
    allowNumerics: isFlagSet(fields[4]),
    allowPunctuationPrefix: isFlagSet(fields[5]),
    allowedPunctuation: fields[6],
    disallowedWords: showsServerRules ? [] : splitList(words),
    serverRules: showsServerRules
      ? words.split('\n').map((line) => line.trim()).filter((line) => line.length > 0)
      : [],
    disallowedPatterns: splitList(fields[8] ?? ''),
  };
}
