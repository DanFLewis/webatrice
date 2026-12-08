vi.mock('../../WebClient');

import { create, fromBinary, getExtension, setExtension, toBinary } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  CommandContainerSchema,
  Command_ListSubmissions_ext,
  Command_ListSubmissions_StatusFilter,
  Event_ServerIdentificationSchema,
  Event_ServerIdentification_ext,
  ResponseSchema,
  Response_ListSubmissions_ext,
  Response_ListSubmissions_Kind,
  Response_ListSubmissions_Status,
  Response_ListSubmissionsSchema,
  Response_ResponseCode,
  ServerMessage_MessageType,
  ServerMessageSchema,
  SessionEventSchema,
} from '../../generated';
import {
  buildListSubmissions,
  listSubmissions,
  listSubmissionsPublic,
  toListSubmissionsFailure,
  toListSubmissionsResult,
} from './listSubmissions';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastOptions = () => send().mock.calls[send().mock.calls.length - 1][2] as unknown as Options;

describe('listSubmissions', () => {
  const OriginalWebSocket = globalThis.WebSocket;

  beforeEach(() => send().mockReset());

  afterEach(() => {
    globalThis.WebSocket = OriginalWebSocket;
    vi.useRealTimers();
  });

  it('builds an empty command by default and a paged, filtered one on request', () => {
    const bare = buildListSubmissions();
    expect(Object.hasOwn(bare, 'limit')).toBe(false);
    expect(Object.hasOwn(bare, 'offset')).toBe(false);
    expect(Object.hasOwn(bare, 'kind')).toBe(false);
    expect(Object.hasOwn(bare, 'after')).toBe(false);
    expect(Object.hasOwn(buildListSubmissions({ after: '   ' }), 'after')).toBe(false);
    const cmd = buildListSubmissions({
      limit: 50,
      offset: 100,
      kind: 'gap',
      status: 'any',
      since: 1000,
      after: ' 1700000000:deck-1 ',
    });
    expect(cmd).toMatchObject({
      limit: 50,
      offset: 100,
      kind: Response_ListSubmissions_Kind.GAP_REPORT,
      status: Command_ListSubmissions_StatusFilter.ANY,
      since: 1000n,
      after: '1700000000:deck-1',
    });
  });

  it('clamps the limit to the server maximum (50)', () => {
    expect(buildListSubmissions({ limit: 9999 }).limit).toBe(50);
    expect(buildListSubmissions({ limit: 0 }).limit).toBe(1);
  });

  it('sends extension 1041 and resolves from the 1114 response', async () => {
    const p = listSubmissions({ kind: 'deck' });
    expect(send().mock.calls[0][0]).toBe(Command_ListSubmissions_ext);
    expect(lastOptions().responseExt).toBe(Response_ListSubmissions_ext);
    lastOptions().onSuccess(create(Response_ListSubmissionsSchema, { items: [], more: 0, total: 0 }));
    await expect(p).resolves.toEqual({ kind: 'ok', items: [], more: 0, total: 0, nextCursor: null });
  });

  it('maps items and cursors; moderator-only fields stay null when omitted and falls back when cursors absent', () => {
    const result = toListSubmissionsResult(
      create(Response_ListSubmissionsSchema, {
        total: 3,
        more: 1,
        nextCursor: '5:deck-2',
        items: [
          { id: 'issue-1', kind: Response_ListSubmissions_Kind.ISSUE_REPORT, created: 1700000000n, payloadJson: '{}' },
          {
            id: 'deck-2',
            kind: Response_ListSubmissions_Kind.PRIORITY_DECK,
            created: 5n,
            cursor: '5:deck-2',
            submitter: 'alice',
            payloadJson: '{"a":1}',
            status: Response_ListSubmissions_Status.HANDLED,
            handledBy: 'mod',
            handledAt: 9n,
          },
        ],
      }),
    );
    expect(result).toEqual({
      kind: 'ok',
      total: 3,
      more: 1,
      nextCursor: '5:deck-2',
      items: [
        {
          id: 'issue-1', kind: 'issue', created: 1700000000, cursor: '1700000000:issue-1', submitter: null,
          payloadJson: '{}', status: 'pending', handledBy: null, handledAt: null,
        },
        {
          id: 'deck-2', kind: 'deck', created: 5, cursor: '5:deck-2', submitter: 'alice', payloadJson: '{"a":1}',
          status: 'handled', handledBy: 'mod', handledAt: 9,
        },
      ],
    });
  });

  it('maps RespFunctionNotAllowed to unavailable and others to failed', async () => {
    const p = listSubmissions();
    lastOptions().onError(Response_ResponseCode.RespFunctionNotAllowed);
    await expect(p).resolves.toEqual({ kind: 'unavailable' });
    expect(toListSubmissionsFailure(Response_ResponseCode.RespLoginNeeded)).toEqual({
      kind: 'failed',
      responseCode: Response_ResponseCode.RespLoginNeeded,
    });
  });

  it('listSubmissionsPublic sends a transient unauthenticated WebSocket query and ignores ident frames', async () => {
    const sockets: MockSocket[] = [];
    class MockSocket {
      static readonly CONNECTING = 0;
      static readonly OPEN = 1;
      static readonly CLOSING = 2;
      static readonly CLOSED = 3;
      readyState = MockSocket.OPEN;
      binaryType = 'blob';
      sent: Uint8Array[] = [];
      onopen: (() => void) | null = null;
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      closed = false;
      constructor(public url: string) {
        sockets.push(this);
      }
      send(data: Uint8Array) {
        this.sent.push(data);
      }
      close() {
        this.closed = true;
        this.readyState = MockSocket.CLOSED;
      }
    }
    globalThis.WebSocket = MockSocket as unknown as typeof WebSocket;

    const promise = listSubmissionsPublic({ host: 'cockatrice.example', port: '4748' }, { kind: 'deck', after: '1:d0' });
    expect(sockets).toHaveLength(1);
    const sock = sockets[0];
    expect(sock.url).toBe('wss://cockatrice.example:4748');

    sock.onopen?.();
    expect(sock.sent).toHaveLength(1);
    const container = fromBinary(CommandContainerSchema, sock.sent[0]);
    expect(container.cmdId).toBe(1n);
    expect(getExtension(container.sessionCommand[0], Command_ListSubmissions_ext).after).toBe('1:d0');

    // Server identification event is ignored.
    const se = create(SessionEventSchema);
    setExtension(se, Event_ServerIdentification_ext, create(Event_ServerIdentificationSchema, { protocolVersion: 22 }));
    const identMsg = create(ServerMessageSchema, {
      messageType: ServerMessage_MessageType.SESSION_EVENT,
      sessionEvent: se,
    });
    sock.onmessage?.({ data: toBinary(ServerMessageSchema, identMsg).buffer } as MessageEvent);
    expect(sock.closed).toBe(false);

    // Matching response resolves and closes socket.
    const resp = create(ResponseSchema, { cmdId: 1n, responseCode: Response_ResponseCode.RespOk });
    setExtension(
      resp,
      Response_ListSubmissions_ext,
      create(Response_ListSubmissionsSchema, {
        total: 1,
        more: 0,
        nextCursor: '2:d1',
        items: [{ id: 'd1', kind: Response_ListSubmissions_Kind.PRIORITY_DECK, created: 2n, cursor: '2:d1', payloadJson: '{}' }],
      }),
    );
    const respMsg = create(ServerMessageSchema, { messageType: ServerMessage_MessageType.RESPONSE, response: resp });
    sock.onmessage?.({ data: toBinary(ServerMessageSchema, respMsg).buffer } as MessageEvent);

    await expect(promise).resolves.toEqual({
      kind: 'ok',
      total: 1,
      more: 0,
      nextCursor: '2:d1',
      items: [
        {
          id: 'd1', kind: 'deck', created: 2, cursor: '2:d1', submitter: null, payloadJson: '{}',
          status: 'pending', handledBy: null, handledAt: null,
        },
      ],
    });
    expect(sock.closed).toBe(true);
  });

  it('listSubmissionsPublic maps server errors, socket errors, and timeouts cleanly', async () => {
    vi.useFakeTimers();
    const sockets: Array<{
      readyState: number;
      onopen: (() => void) | null;
      onmessage: ((e: MessageEvent) => void) | null;
      onerror: (() => void) | null;
      close: () => void;
    }> = [];
    class MockSocket {
      static readonly CONNECTING = 0;
      static readonly OPEN = 1;
      readyState = MockSocket.OPEN;
      binaryType = 'blob';
      onopen: (() => void) | null = null;
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      onclose: (() => void) | null = null;
      constructor() {
        sockets.push(this);
      }
      send() {}
      close() {}
    }
    globalThis.WebSocket = MockSocket as unknown as typeof WebSocket;

    const pUnavail = listSubmissionsPublic({ host: '127.0.0.1', port: '4748' });
    const unavailResp = create(ResponseSchema, { cmdId: 1n, responseCode: Response_ResponseCode.RespFunctionNotAllowed });
    sockets[0].onmessage?.({
      data: toBinary(ServerMessageSchema, create(ServerMessageSchema, {
        messageType: ServerMessage_MessageType.RESPONSE,
        response: unavailResp,
      })).buffer,
    } as MessageEvent);
    await expect(pUnavail).resolves.toEqual({ kind: 'unavailable' });

    const pBad = listSubmissionsPublic({ host: '127.0.0.1', port: '4748' });
    const badResp = create(ResponseSchema, { cmdId: 1n, responseCode: Response_ResponseCode.RespInvalidCommand });
    sockets[1].onmessage?.({
      data: toBinary(ServerMessageSchema, create(ServerMessageSchema, {
        messageType: ServerMessage_MessageType.RESPONSE,
        response: badResp,
      })).buffer,
    } as MessageEvent);
    await expect(pBad).resolves.toEqual({ kind: 'failed', responseCode: Response_ResponseCode.RespInvalidCommand });

    const pErr = listSubmissionsPublic({ host: '127.0.0.1', port: '4748' });
    sockets[2].onerror?.();
    await expect(pErr).resolves.toEqual({ kind: 'failed', responseCode: Response_ResponseCode.RespInternalError });

    const pTimeout = listSubmissionsPublic({ host: '127.0.0.1', port: '4748' }, {}, 500);
    await vi.advanceTimersByTimeAsync(500);
    await expect(pTimeout).resolves.toEqual({ kind: 'failed', responseCode: Response_ResponseCode.RespInternalError });
  });
});
