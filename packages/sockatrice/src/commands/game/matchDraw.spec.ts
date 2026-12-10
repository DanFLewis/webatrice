vi.mock('../../WebClient');

import { WebClient } from '../../WebClient';
import { Command_AcceptDraw_ext, Command_OfferDraw_ext } from '../../generated';
import { acceptDraw, offerDraw } from './matchDraw';

describe('match draw commands', () => {
  it('offers and accepts a draw in the game', () => {
    const send = vi.mocked(WebClient.instance.protobuf.sendGameCommand);
    offerDraw(12);
    acceptDraw(12);
    expect(send.mock.calls.map((c) => [c[0], c[1]])).toEqual([
      [12, Command_OfferDraw_ext],
      [12, Command_AcceptDraw_ext],
    ]);
  });
});
