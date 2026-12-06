import { resolve } from 'node:path';

import { expect, test } from '../../e2e/fixtures/test';
import { battlefieldCard, drawAll, startGame } from '../helpers';

// Real-card mode (RULES_E2E_REAL_CARDS=1: servatrice reads the Forge checkout's cardsfolder, and the browser
// imports the same real card records the L2 scenario tests use). Dragging Valakut Awakening's land face
// (the spell // land modal card) from hand to the stack with an actual pointer drag must cast the front face:
// the card lands on the stack, never on the battlefield as a land. Regression for webatrice c1c0201f4 / #166.
test.skip(process.env.RULES_E2E_REAL_CARDS !== '1', 'needs RULES_E2E_REAL_CARDS=1 (real Forge scripts)');

const CARD_SLICE = resolve(__dirname, '../../src/features/game/scenarios/fixtures/carddb/cards.xml');

test('real pointer drag of Valakut Awakening from hand to the stack casts the front face', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, {
    deck: [['Valakut Awakening', 1], ['Forest', 59]],
  });
  const { page } = host;

  // Load the real card records into the app (User menu > Import cards > Loaded data > add file).
  await page.getByRole('button', { name: host.name, exact: true }).click();
  await page.getByRole('menuitem', { name: /^import cards$/i }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: /card database/i });
  await dialog.getByRole('tab', { name: /^loaded data$/i }).click();
  await dialog.getByTestId('custom-set-input').setInputFiles(CARD_SLICE);
  await expect(dialog.getByRole('cell', { name: 'cards.xml', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: /^close$/i }).click();
  await expect(dialog).toBeHidden();

  await drawAll(host);
  const card = host.game.handCard('Valakut Awakening');
  await card.scrollIntoViewIfNeeded();
  const from = await card.boundingBox();
  if (!from) {
    throw new Error('Valakut Awakening has no bounding box in the hand');
  }
  const sx = from.x + from.width / 2;
  const sy = from.y + from.height / 2;
  // The empty stack's drop zone only exists while a card is being dragged: start the drag, then aim at it.
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 12, sy - 12, { steps: 5 });
  const drop = page.getByTestId('shared-stack-drop');
  await expect(drop).toBeVisible();
  const to = await drop.boundingBox();
  if (!to) {
    throw new Error('stack drop zone has no bounding box');
  }
  const tx = to.x + to.width / 2;
  const ty = to.y + to.height / 2;
  await page.mouse.move(tx, ty, { steps: 15 });
  await page.mouse.move(tx, ty, { steps: 5 });
  await page.mouse.up();

  // Cast, not played as a land: the mana payment prompt for the front face opens. Pay it off (free override).
  const pay = page.getByRole('dialog', { name: /pay mana for valakut awakening/i });
  await expect(pay).toBeVisible();
  await expect(battlefieldCard(host, 'Valakut')).toHaveCount(0);
  await pay.getByRole('button', { name: /cast anyway/i }).click();

  const stack = page.getByTestId('shared-stack');
  await expect(stack.getByRole('option').filter({ hasText: 'Valakut Awakening' })).toHaveCount(1);
  await expect(battlefieldCard(host, 'Valakut')).toHaveCount(0);
});
