export * from './commands';

export { WebClient } from './WebClient';
export type { GameCommandEntry } from './services/ProtobufService';
export { ZoneName, isBuiltinZone } from './zoneNames';
export type { ZoneNameValue } from './zoneNames';
export { moveTargetPlayerId } from './commands/game/bulk';
export type { CardLocation, BulkMoveDestination, JudgeTarget } from './commands/game/bulk';
export type { CardSupport, CardAbility, CardAltCost, CardSupportStatus, QueryCardSupportArgs } from './commands/game/queryCardSupport';
export type { SubmitPriorityDeckArgs, SubmitPriorityDeckResult } from './commands/session/submitPriorityDeck';
export type { SubmitIssueReportArgs, SubmitIssueReportResult } from './commands/session/submitIssueReport';
export type { FetchExternalDeckResult } from './commands/session/fetchExternalDeck';

export { PROTOCOL_VERSION, SOCKATRICE_FEATURES } from './protocol';

export { SessionEvents } from './events/session';
export { RoomEvents } from './events/room';
export { GameEvents } from './events/game';

export { generateSalt, passwordSaltSupported, hashPassword, parseUsernameRules } from './utils';
export {
  setPendingOptions,
  consumePendingOptions,
  getReconnectLoginOptions,
  updateReconnectLoginUser,
  clearReconnectOptions,
} from './utils/connectionState';
