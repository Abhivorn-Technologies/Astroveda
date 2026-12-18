import { useState } from 'react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Dropdown, Tabs } from '../../components/common/Controls';
import { KpiCard, KpiRow } from '../../components/common/KpiCard';
import { PageHeader } from '../../components/common/PageHeader';
import { Pill } from '../../components/common/Pill';
import { DataTable, RowActions, TwoLine } from '../../components/tables/DataTable';
import { navigate } from '../../routes/router';
import { db } from '../../services/db';
import { useStore } from '../../utils/store';
import { ContentTabs } from './ContentTabs';
import { VideoThumb } from './VideoThumb';

type Filter = 'all' | 'Live' | 'Draft';

function parseLengthSeconds(length: string): number {
  const parts = length.split(':').map(Number);
  if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) return 0;
  return parts[0] * 60 + parts[1];
}

function formatTotalDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 m';
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.round((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours} h ${mins} m` : `${mins} m`;
}

/** Figma: A33 Content – Partner app videos */
export default function PartnerVideosPage() {
  const videos = useStore(db.videos).filter((v) => v.app === 'Partner');
  const [filter, setFilter] = useState<Filter>('all');
  const [topic, setTopic] = useState('all');

  const count = (f: Filter) => videos.filter((v) => f === 'all' || v.status === f).length;
  const liveCount = count('Live');
  const draftCount = count('Draft');
  const totalViews = videos.reduce((sum, v) => sum + (v.views ?? 0), 0);
  const totalSeconds = videos.reduce((sum, v) => sum + parseLengthSeconds(v.length), 0);
  const topics = Array.from(new Set(videos.map((v) => v.topic)));
  const rows = videos.filter((v) => (filter === 'all' || v.status === filter) && (topic === 'all' || v.topic === topic)).sort((a, b) => a.order - b.order);

  return (
    <div className="stack">
      <PageHeader
        title="Content"
        subtitle="Videos astrologers watch in the Partner app Learn section. Always free."
        actions={
          <Button variant="primary" onClick={() => navigate('/content/upload?app=partner')}>
            + Upload video
          </Button>
        }
      />
      <ContentTabs current="/content/partner-videos" />

      <KpiRow cols={4}>
        <KpiCard label="Partner videos" value={videos.length} hint={`${liveCount} live · ${draftCount} draft${draftCount === 1 ? '' : 's'}`} />
        <KpiCard label="Views" value={totalViews.toLocaleString('en-IN')} hint={totalViews > 0 ? 'Across partner videos' : 'No views recorded yet'} />
        <KpiCard label="Topics" value={topics.length} valueTone="primary" hint={topics.length ? topics.slice(0, 3).join(' · ') : 'No topics yet'} />
        <KpiCard label="Total length" value={formatTotalDuration(totalSeconds)} hint={`${liveCount} live`} />
      </KpiRow>

      <div className="row-wrap">
        <Tabs<Filter>
          ariaLabel="Video status"
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: `All · ${count('all')}` },
            { key: 'Live', label: `Live · ${count('Live')}` },
            { key: 'Draft', label: `Drafts · ${count('Draft')}` },
          ]}
        />
        <span className="spacer" />
        <Dropdown ariaLabel="Topic" prefix="Topic: " value={topic} onChange={setTopic} align="right" options={[{ key: 'all', label: 'All' }, ...topics.map((t) => ({ key: t, label: t }))]} />
      </div>

      <Card>
        <DataTable
          rows={rows}
          rowKey={(v) => v.id}
          minWidth={860}
          onRowClick={(v) => navigate(`/content/videos/${v.id}/edit`)}
          empty={{ title: 'No videos here', action: <Button size="sm" onClick={() => navigate('/content/upload?app=partner')}>+ Upload video</Button> }}
          columns={[
            {
              key: 'v',
              header: 'Video',
              width: 380,
              render: (v) => (
                <div className="row" style={{ gap: 12 }}>
                  <VideoThumb />
                  <TwoLine main={v.title} sub={v.description} />
                </div>
              ),
            },
            { key: 't', header: 'Topic', width: 130, render: (v) => v.topic },
            { key: 'l', header: 'Length', width: 80, render: (v) => v.length },
            { key: 'vw', header: 'Views', width: 80, align: 'right', render: (v) => (v.views === null ? '—' : v.views.toLocaleString('en-IN')) },
            { key: 'a', header: 'Added', width: 80, render: (v) => v.added },
            { key: 's', header: 'Status', width: 80, render: (v) => <Pill tone={v.status === 'Live' ? 'success' : 'muted'}>{v.status}</Pill> },
            {
              key: 'e',
              header: 'Actions',
              srHeader: true,
              align: 'right',
              render: (v) => (
                <RowActions>
                  <Button size="sm" onClick={() => navigate(`/content/videos/${v.id}/edit`)}>
                    Edit
                  </Button>
                </RowActions>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
