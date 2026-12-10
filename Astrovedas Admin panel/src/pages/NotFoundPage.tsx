import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/Controls';
import { PageHeader } from '../components/common/PageHeader';
import { navigate } from '../routes/router';

/** Not in Figma — built in code with the shared card and empty-state styles. */
export default function NotFoundPage() {
  return (
    <div className="stack">
      <PageHeader title="Page not found" subtitle="This address does not match any admin screen." />
      <Card>
        <EmptyState
          title="Nothing here"
          body="The link may be old or mistyped."
          action={
            <Button variant="primary" onClick={() => navigate('/')}>
              Go to dashboard
            </Button>
          }
        />
      </Card>
    </div>
  );
}
