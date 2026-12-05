import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, startGame } from '../helpers';

// (a) Both players join and the game starts; the rules-automation gate shows on a
// card the server scripts ("Automated" pill in the card info pane).
test('automated game starts for two players and shows the automation gate', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true);
  for (const player of [host, guest]) {
    await expect(player.game.container).toBeVisible();
    await expect(player.page.getByText(/has started/i).first()).toBeVisible();
  }
  await drawAll(host);
  await host.game.handCard('Lightning Bolt').hover();
  const pill = host.page.getByTestId('card-support-pill');
  await expect(pill).toBeVisible();
  await expect(pill).toHaveAttribute('data-status', 'automated');
});
