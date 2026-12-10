vi.mock('../../WebClient');

import { create, setExtension } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import { Response_DeckValidation_ext, Response_DeckValidationSchema, Response_ResponseCode, ResponseSchema } from '../../generated';
import { deckSelect } from './deckSelect';

type Options = { onError: (code: number, raw?: unknown) => void };

describe('deckSelect in a prerelease game', () => {
  it('reports the server reasons before the failure', () => {
    const game = WebClient.instance.response.game as unknown as Record<string, ReturnType<typeof vi.fn>>;
    const order: string[] = [];
    game.deckRejected = vi.fn(() => order.push('rejected'));
    game.deckSelectFailed = vi.fn(() => order.push('failed'));
    deckSelect(9, { deck: '' });
    const send = vi.mocked(WebClient.instance.protobuf.sendGameCommand);
    const options = send.mock.calls[send.mock.calls.length - 1][3] as unknown as Options;
    const raw = create(ResponseSchema, { responseCode: Response_ResponseCode.RespContextError });
    setExtension(raw, Response_DeckValidation_ext, create(Response_DeckValidationSchema, { problems: ['Sol Ring isn\'t in your pool.'] }));
    options.onError(Response_ResponseCode.RespContextError, raw);
    expect(game.deckRejected).toHaveBeenCalledWith(9, ['Sol Ring isn\'t in your pool.']);
    expect(order).toEqual(['rejected', 'failed']);
  });

  it('stays quiet without reasons', () => {
    const game = WebClient.instance.response.game as unknown as Record<string, ReturnType<typeof vi.fn>>;
    game.deckRejected = vi.fn();
    game.deckSelectFailed = vi.fn();
    deckSelect(9, { deck: '' });
    const send = vi.mocked(WebClient.instance.protobuf.sendGameCommand);
    (send.mock.calls[send.mock.calls.length - 1][3] as unknown as Options).onError(Response_ResponseCode.RespContextError);
    expect(game.deckRejected).not.toHaveBeenCalled();
    expect(game.deckSelectFailed).toHaveBeenCalled();
  });
});
