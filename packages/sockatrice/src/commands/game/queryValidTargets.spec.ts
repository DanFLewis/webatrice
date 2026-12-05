vi.mock('../../WebClient');

import { WebClient } from '../../WebClient';
import { Command_QueryValidTargets_ext, Response_ValidTargets_ext } from '../../generated';
import { queryValidTargets } from './queryValidTargets';

describe('queryValidTargets', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends Command_QueryValidTargets with the card and zone and a Response_ValidTargets handler', () => {
    queryValidTargets(7, { cardId: 12, zone: 'stack' }, vi.fn());
    expect(WebClient.instance.protobuf.sendGameCommand).toHaveBeenCalledWith(
      7,
      Command_QueryValidTargets_ext,
      expect.objectContaining({ cardId: 12, zone: 'stack' }),
      expect.objectContaining({ responseExt: Response_ValidTargets_ext, onSuccess: expect.any(Function) }),
    );
  });

  it('passes the response to onResult', () => {
    const onResult = vi.fn();
    queryValidTargets(7, { cardId: 12 }, onResult);
    const calls = vi.mocked(WebClient.instance.protobuf.sendGameCommand).mock.calls;
    const options = calls[calls.length - 1][3] as { onSuccess: (resp: unknown) => void };
    const resp = { status: 0, legalCards: [{ playerId: 1, cardId: 3, zone: 'table' }] };
    options.onSuccess(resp);
    expect(onResult).toHaveBeenCalledWith(resp);
  });

  it('forwards failures to onError when provided', () => {
    const onError = vi.fn();
    queryValidTargets(7, { cardId: 12 }, vi.fn(), onError);
    const calls = vi.mocked(WebClient.instance.protobuf.sendGameCommand).mock.calls;
    (calls[calls.length - 1][3] as { onError: () => void }).onError();
    expect(onError).toHaveBeenCalled();
  });
});
