/**
 * Container boundary node (`labeledGroup`) with a pinned corner header badge.
 *
 * Groups related services, cloud regions, or team tiers behind a soft dashed
 * border. Reserves its corner label height within the layout script's padding
 * and exposes `data-dmd-group-label="true"` for automated clearance checks.
 */
import type { NodeProps } from '@xyflow/react';
import type { AppNode } from './BaseCardNode';
import { NodeDiagramLink } from './nodeUtilities';
import { getToneStyle } from '../tones';
import type { LabelPosition } from '../types';

const LABEL_POS_CLASSES: Record<LabelPosition, string> = {
  'top-left': 'left-2.5 top-2',
  'top-right': 'right-2.5 top-2',
  'bottom-left': 'left-2.5 bottom-2',
  'bottom-right': 'right-2.5 bottom-2',
};

/**
 * Renders the frame and corner label behind a set of cards.
 *
 * @param props.data - Node specification of the group; React Flow draws the children itself.
 * @param props.selected - Whether the reader selected this group.
 */
export function LabeledGroupNode({ data, selected }: NodeProps<AppNode>) {
  const toneStyle = getToneStyle(data.tone);
  const labelPos = data.labelPosition ?? 'top-left';

  return (
    <div
      data-dmd-node={data.id}
      className={[
        'relative h-full w-full rounded-xl border-2 border-dashed',
        toneStyle.groupBg,
        toneStyle.groupBorder,
        selected ? 'ring-2 ring-slate-900/50 dark:ring-slate-100/70' : '',
      ].join(' ')}
    >
      <div
        data-dmd-group-label="true"
        className={[
          'absolute flex max-w-[90%] items-center gap-2 rounded-md border px-2.5 py-1 shadow-xs',
          toneStyle.border,
          toneStyle.bg,
          LABEL_POS_CLASSES[labelPos],
        ].join(' ')}
      >
        {data.tag ? (
          <span
            className={[
              'shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide',
              toneStyle.badgeBg,
              toneStyle.badgeText,
            ].join(' ')}
          >
            {data.tag}
          </span>
        ) : null}
        <span
          data-dmd-no-truncate="group title"
          className={['truncate text-[12px] font-bold', toneStyle.headerText].join(' ')}
        >
          {data.title}
        </span>
        {data.subtitle ? (
          <span
            data-dmd-no-truncate="group subtitle"
            className="truncate text-[10px] text-slate-600 dark:text-slate-400"
          >
            {data.subtitle}
          </span>
        ) : null}
      </div>
      <NodeDiagramLink diagramId={data.opensDiagram} tone={data.tone} />
    </div>
  );
}
