/** Toughness from a displayed power/toughness string: the integer after the
 *  slash, or null when it is missing or not a plain number ("*", "1+*"). Matches
 *  the server's lethal check (Server_Card::getPT()), which only trusts an integer. */
export function toughnessOf(pt: string | undefined): number | null {
  if (!pt) {
    return null;
  }
  const slash = pt.indexOf('/');
  if (slash < 0) {
    return null;
  }
  const raw = pt.slice(slash + 1).trim();
  return /^-?\d+$/.test(raw) ? Number.parseInt(raw, 10) : null;
}

/** True when marked damage has reached the displayed toughness. The server
 *  never moves a card outside a resolve, so clients highlight this state and
 *  the controller destroys the card by hand. */
export function isLethalDamage(damage: number | undefined, pt: string | undefined): boolean {
  if (!damage || damage <= 0) {
    return false;
  }
  const toughness = toughnessOf(pt);
  return toughness != null && damage >= toughness;
}
