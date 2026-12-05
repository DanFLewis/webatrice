import { test, expect } from '../../e2e/fixtures/test';
import { startGame, handCards } from '../helpers';

test('probe', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true);
  await host.page.screenshot({ path: 'probe-host.png' });
  console.log(await handCards(host).count(), await handCards(guest).count());
});
