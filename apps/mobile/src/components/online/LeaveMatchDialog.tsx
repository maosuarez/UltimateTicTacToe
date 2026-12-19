import type { FC } from 'react';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface Props {
  visible: boolean;
  // True when the server tracks the match: leaving then ends it as a loss via abandonment.
  authoritative: boolean;
  onLeave: () => void;
  onStay: () => void;
}

export const LeaveMatchDialog: FC<Props> = ({ visible, authoritative, onLeave, onStay }) => (
  <ConfirmDialog
    visible={visible}
    title="Leave this match?"
    message={authoritative
      ? 'Leaving counts as a loss: your opponent is awarded the win if you stay away for 30 seconds.'
      : 'The match will end and you will disconnect from your opponent.'}
    confirmLabel="Leave match"
    cancelLabel="Keep playing"
    onConfirm={onLeave}
    onCancel={onStay}
  />
);
