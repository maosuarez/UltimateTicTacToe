import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react';
import type { EdgeProps } from '@xyflow/react';
import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { Icon } from '@/components/ui';

/**
 * Canvas connection. Clicking it selects it (wider hit area than the stroke);
 * a selected connection shows a delete button at its midpoint.
 */
export const BuilderEdge: FC<EdgeProps> = ({ id, selected, style, markerEnd, ...geometry }) => {
  const { t } = useTranslation();
  const removeEdge = useAiBuilderStore((s) => s.removeEdge);
  const [path, labelX, labelY] = getBezierPath(geometry);

  return (
    <>
      <BaseEdge
        path={path}
        markerEnd={markerEnd}
        interactionWidth={24}
        style={selected ? { ...style, strokeWidth: 3.5 } : style}
      />
      {selected && (
        <EdgeLabelRenderer>
          <button
            className="builder-edge-delete nodrag nopan"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            aria-label={t('builder.actions.deleteEdge', { defaultValue: 'Delete connection' })}
            title={t('builder.actions.deleteEdge', { defaultValue: 'Delete connection' })}
            onClick={() => removeEdge(id)}
          >
            <Icon name="x" size={12} />
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
};
