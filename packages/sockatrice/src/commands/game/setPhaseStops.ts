import { create } from '@bufbuild/protobuf';
import { Command_SetPhaseStops_ext, Command_SetPhaseStopsSchema, type SetPhaseStopsParams } from '../../generated';
import type { CommandOptionsWithoutResponse } from '../../services/command-options';
import { WebClient } from '../../WebClient';

/**
 * Replaces the sender's phase stops. `phaseMask` has bit n set for a stop at phase n (the numbers of
 * Event_SetActivePhase). Stops only make the server send a PHASE_STOP notice; they never block anyone,
 * and work with automation off. The new set comes back in Event_GameStateChanged.phase_stops.
 */
export function setPhaseStops(
  gameId: number,
  params: SetPhaseStopsParams,
  options?: Omit<CommandOptionsWithoutResponse, 'judgeTargetId'>,
): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_SetPhaseStops_ext,
    create(Command_SetPhaseStopsSchema, params),
    options,
  );
}
