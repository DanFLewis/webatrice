import { AuthGuard } from '@app/components';
import { Layout } from '@app/feature-wrappers/layout';

import SubmissionsPage from './SubmissionsPage';

const ReportSubmissions = () => (
  <Layout>
    <AuthGuard />
    <SubmissionsPage page="reports" kinds={['issue', 'gap']} columns="report" />
  </Layout>
);

export default ReportSubmissions;
