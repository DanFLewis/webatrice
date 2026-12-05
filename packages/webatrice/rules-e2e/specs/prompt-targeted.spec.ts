import { test } from '../../e2e/fixtures/test';

// Divide damage and the counter-kind pick both start from a targeted spell, which needs an arrow from the spell to
// its targets. The arrow helper belongs to E2E-B (helpers-arrows); until it lands these stay fixme.
test.fixme('divide damage: the caster splits N among the targets and a bad split is refused', async () => {
  // Test Split (DividedAsYouChoose$ 2): the client dialog for DIVIDE is also "unsupported" today.
});

test.fixme('remove a counter of any kind: the caster picks the counter kind', async () => {
  // Test Strip (RemoveCounter, CounterType$ Any) on a creature that has two counter kinds; needs arrows and counters on a card.
});
