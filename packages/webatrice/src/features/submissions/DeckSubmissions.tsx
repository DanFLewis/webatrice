import { AuthGuard } from '@app/components';
import { Layout } from '@app/feature-wrappers/layout';

import SubmissionsPage from './SubmissionsPage';

const DeckSubmissions = () => (
  <Layout>
    <AuthGuard />
    <SubmissionsPage page="decks" kinds={['deck']} columns="deck" />
  </Layout>
);

export default DeckSubmissions;
