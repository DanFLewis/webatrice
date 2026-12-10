import {
  getCurrentUndercityRoom,
  getPlayerUndercityState,
  getReachableRooms,
  isDungeonCommandCard,
  parseDungeonOptionLabel,
  roomIdFromName,
} from './undercityData';

describe('undercityData', () => {
  it('detects dungeon command cards without mistaking regular commanders', () => {
    expect(isDungeonCommandCard({ name: 'Undercity' })).toBe(true);
    expect(isDungeonCommandCard({ name: 'Test Tomb', annotation: 'Room: Door' })).toBe(true);
    expect(isDungeonCommandCard({ name: 'Atraxa, Praetors Voice' })).toBe(false);
  });

  it('resolves room id from room counter first and annotation fallback second', () => {
    expect(
      getCurrentUndercityRoom({
        counters: [{ id: 1, counterType: 'room', value: 5 }],
        annotation: 'Room: Forge',
      }),
    ).toBe(5);
    expect(getCurrentUndercityRoom({ annotation: 'Room: Lost Well' })).toBe(3);
    expect(getCurrentUndercityRoom({ annotation: 'Room: Throne of the Dead Three' })).toBe(9);
    expect(roomIdFromName('Catacombs')).toBe(8);
  });

  it('computes downstream reachable rooms along Undercity edges', () => {
    expect([...getReachableRooms(2)].sort((a, b) => a - b)).toEqual([2, 4, 5, 7, 8, 9]);
    expect([...getReachableRooms(3)].sort((a, b) => a - b)).toEqual([3, 5, 6, 7, 8, 9]);
    expect([...getReachableRooms(9)]).toEqual([9]);
  });

  it('parses room option labels with optional effect descriptions', () => {
    expect(parseDungeonOptionLabel('Forge \u2014 Put two +1/+1 counters on target creature.')).toEqual({
      roomName: 'Forge',
      description: 'Put two +1/+1 counters on target creature.',
    });
    expect(parseDungeonOptionLabel('Lost Well')).toEqual({ roomName: 'Lost Well' });
  });

  it('hides Undercity tracker when player has never taken the initiative or completed a dungeon', () => {
    expect(
      getPlayerUndercityState([], { initiative: false, dungeonsCompletedCount: 0, completedDungeons: [] }).visible,
    ).toBe(false);

    expect(
      getPlayerUndercityState([], { initiative: true, dungeonsCompletedCount: 0, completedDungeons: [] }).visible,
    ).toBe(true);

    expect(
      getPlayerUndercityState(
        [{ id: '1', name: 'Undercity', scryfallId: '', annotation: 'Room: Arena', counters: [{ id: 1, counterType: 'room', value: 5 }] }],
        { initiative: false, dungeonsCompletedCount: 0, completedDungeons: [] },
      ),
    ).toMatchObject({ visible: true, activeRoom: 5 });

    expect(
      getPlayerUndercityState([], { initiative: false, dungeonsCompletedCount: 1, completedDungeons: ['Undercity'] }),
    ).toMatchObject({ visible: true, activeRoom: null, completedCount: 1, undercityCompletions: 1 });
  });
});
