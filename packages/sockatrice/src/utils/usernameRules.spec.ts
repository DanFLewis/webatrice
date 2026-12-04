import { parseUsernameRules } from './usernameRules';

describe('parseUsernameRules', () => {
  it('parses the 9-field policy current servers send', () => {
    // Servatrice's defaults with allowedpunctuation=_.- and disallowedwords=admin
    expect(parseUsernameRules('6|12|1|1|1|0|_.-|admin|')).toEqual({
      minLength: 6,
      maxLength: 12,
      allowLowercase: true,
      allowUppercase: true,
      allowNumerics: true,
      allowPunctuationPrefix: false,
      allowedPunctuation: '_.-',
      disallowedWords: ['admin'],
      serverRules: [],
      disallowedPatterns: [],
    });
  });

  it('parses the 7-field policy older servers send', () => {
    expect(parseUsernameRules('3|20|0|1|0|1|_')).toEqual({
      minLength: 3,
      maxLength: 20,
      allowLowercase: false,
      allowUppercase: true,
      allowNumerics: false,
      allowPunctuationPrefix: true,
      allowedPunctuation: '_',
      disallowedWords: [],
      serverRules: [],
      disallowedPatterns: [],
    });
  });

  it('splits comma-separated disallowed words and patterns, dropping blanks', () => {
    const rules = parseUsernameRules('6|12|1|1|1|0|_|admin, mod,,root|^bot.*, .*bot$');
    expect(rules?.disallowedWords).toEqual(['admin', 'mod', 'root']);
    expect(rules?.disallowedPatterns).toEqual(['^bot.*', '.*bot$']);
  });

  it('reads display rules, one per line, when the words field starts with a newline', () => {
    const rules = parseUsernameRules('6|12|1|1|1|0|_|\nno impersonating staff\nno slurs\n|');
    expect(rules?.serverRules).toEqual(['no impersonating staff', 'no slurs']);
    expect(rules?.disallowedWords).toEqual([]);
  });

  it('keeps an empty punctuation list when the server allows none', () => {
    expect(parseUsernameRules('6|12|1|1|1|0||admin|')?.allowedPunctuation).toBe('');
  });

  it.each([
    ['an empty string', ''],
    ['undefined', undefined],
    ['a free-text reason', 'Username is invalid'],
    ['the wrong number of fields', '6|12|1|1|1|0|_|admin'],
    ['a non-numeric length', 'six|12|1|1|1|0|_|admin|'],
  ])('returns null for %s', (_label, reasonStr) => {
    expect(parseUsernameRules(reasonStr)).toBeNull();
  });
});
