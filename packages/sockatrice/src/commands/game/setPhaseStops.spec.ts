vi.mock('../../WebClient');

import type { Mock } from 'vitest';
import { WebClient } from '../../WebClient';
import { Command_SetPhaseStops_ext, Command_SetPhaseStopsSchema } from '../../generated';
import { setPhaseStops } from './setPhaseStops';

const send = WebClient.instance.protobuf.sendGameCommand as Mock;

describe('setPhaseStops', () => {
  it('sends Command_SetPhaseStops with the whole mask', () => {
    const options = { onError: vi.fn() };
    setPhaseStops(4, { phaseMask: 0b101 }, options);
    expect(send).toHaveBeenCalledWith(4, Command_SetPhaseStops_ext, expect.any(Object), options);
    const message = send.mock.calls.at(-1)![2];
    expect(message.$typeName).toBe(Command_SetPhaseStopsSchema.typeName);
    expect(message.phaseMask).toBe(5);
  });

  it('sends an empty mask to clear every stop', () => {
    setPhaseStops(4, { phaseMask: 0 });
    expect(send.mock.calls.at(-1)![2].phaseMask).toBe(0);
  });
});
