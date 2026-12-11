vi.mock('../../WebClient');

import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_QueryCardSupportBatch_ext,
  Response_CardSupport_SupportStatus as Status,
  Response_CardSupportBatch_EntrySchema,
  Response_CardSupportBatch_ext,
  Response_CardSupportBatchSchema,
} from '../../generated';
import { CARD_SUPPORT_BATCH_LIMIT, queryCardSupportBatch } from './queryCardSupportBatch';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastCall = () => send().mock.calls[send().mock.calls.length - 1];
const lastOptions = () => lastCall()[2] as unknown as Options;

describe('queryCardSupportBatch', () => {
  beforeEach(() => send().mockReset());

  it('asks once per distinct name and maps each verdict by name', async () => {
    const p = queryCardSupportBatch(['Sol Ring', ' Sol Ring ', 'Fire // Ice', '']);
    expect(lastCall()[0]).toBe(Command_QueryCardSupportBatch_ext);
    expect((lastCall()[1] as { cardNames: string[] }).cardNames).toEqual(['Sol Ring', 'Fire // Ice']);
    expect(lastOptions().responseExt).toBe(Response_CardSupportBatch_ext);
    lastOptions().onSuccess(create(Response_CardSupportBatchSchema, {
      entries: [
        create(Response_CardSupportBatch_EntrySchema, { cardName: 'Sol Ring', status: Status.AUTOMATED, summary: 'all' }),
        create(Response_CardSupportBatch_EntrySchema, { cardName: 'Fire // Ice', status: Status.PARTIAL, reasons: ['api:Tap'] }),
      ],
    }));
    const result = await p;
    expect(result?.get('Sol Ring')).toEqual({ status: 'automated', summary: 'all', reasons: [] });
    expect(result?.get('Fire // Ice')).toEqual({ status: 'partial', summary: '', reasons: ['api:Tap'] });
  });

  it('resolves null when the server cannot answer, and sends nothing for no names', async () => {
    const p = queryCardSupportBatch(['Sol Ring']);
    lastOptions().onError(2);
    await expect(p).resolves.toBeNull();
    send().mockReset();
    await expect(queryCardSupportBatch([' '])).resolves.toEqual(new Map());
    expect(send()).not.toHaveBeenCalled();
  });

  it('caps the list at the server limit', () => {
    void queryCardSupportBatch(Array.from({ length: CARD_SUPPORT_BATCH_LIMIT + 5 }, (_, i) => `Card ${i}`));
    expect((lastCall()[1] as { cardNames: string[] }).cardNames).toHaveLength(CARD_SUPPORT_BATCH_LIMIT);
  });
});
