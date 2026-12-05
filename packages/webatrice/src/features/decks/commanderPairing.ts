export interface PairingCard {
  name: string;
  /** Oracle text, when it could be fetched; undefined means unknown. */
  text?: string | undefined;
  typeLine?: string | undefined;
}

const PARTNER = /^partner(?!\s+with)\b/im;
const PARTNER_WITH = /^partner with ([^\n(]+)/im;
const FRIENDS_FOREVER = /^friends forever\b/im;
const DOCTORS_COMPANION = /^doctor's companion\b/im;
const CHOOSE_BACKGROUND = /choose a background/i;

function isBackground(card: PairingCard): boolean {
  return /\bbackground\b/i.test(card.typeLine ?? '');
}

function isDoctor(card: PairingCard): boolean {
  return /\bdoctor\b/i.test(card.typeLine ?? '');
}

/** Whether this commander's own text allows any second commander. Unknown text answers true so we never claim otherwise. */
export function canTakeSecondCommander(card: PairingCard): boolean {
  if (card.text === undefined) {
    return true;
  }
  return PARTNER.test(card.text) || PARTNER_WITH.test(card.text) || FRIENDS_FOREVER.test(card.text)
    || DOCTORS_COMPANION.test(card.text) || CHOOSE_BACKGROUND.test(card.text);
}

/**
 * 'legal' or 'unknown' (oracle text not available, so no warning) or 'illegal' for a commander pair.
 * Covers Partner, Partner with, Friends forever, Choose a Background and Doctor's companion.
 */
export function commanderPairStatus(a: PairingCard, b: PairingCard): 'legal' | 'illegal' | 'unknown' {
  if (a.text === undefined || b.text === undefined) {
    return 'unknown';
  }
  if (PARTNER.test(a.text) && PARTNER.test(b.text)) {
    return 'legal';
  }
  const names = (x: PairingCard, y: PairingCard) => PARTNER_WITH.exec(x.text ?? '')?.[1]?.trim().toLowerCase() === y.name.toLowerCase();
  if (names(a, b) && names(b, a)) {
    return 'legal';
  }
  if (FRIENDS_FOREVER.test(a.text) && FRIENDS_FOREVER.test(b.text)) {
    return 'legal';
  }
  if ((CHOOSE_BACKGROUND.test(a.text) && isBackground(b)) || (CHOOSE_BACKGROUND.test(b.text) && isBackground(a))) {
    return 'legal';
  }
  if ((DOCTORS_COMPANION.test(a.text) && isDoctor(b)) || (DOCTORS_COMPANION.test(b.text) && isDoctor(a))) {
    return 'legal';
  }
  return 'illegal';
}
