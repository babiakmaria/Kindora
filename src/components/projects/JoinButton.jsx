import React from 'react';
import Button from '../common/Button';

// Inline colors keep the hover style from making a disabled button look clickable
const CLOSED = { cursor: 'default', color: 'var(--text2)', borderColor: 'var(--border)' };

// Button for someone who is not in the project yet. Its label follows the application status.
const JoinButton = ({ project, onApply, variant = 'primary', style }) => {
  if (project.applicationStatus === 'pending') {
    return <Button variant="ghost" sm disabled style={{ ...style, ...CLOSED }}>Очікується підтвердження</Button>;
  }
  if (project.applicationStatus === 'rejected') {
    return <Button variant="ghost" sm disabled style={{ ...style, ...CLOSED }}>Заявку відхилено</Button>;
  }
  return (
    <Button
      variant={variant}
      sm
      style={style}
      onClick={(e) => { e.stopPropagation(); onApply && onApply(project.id); }}
    >
      Приєднатись
    </Button>
  );
};

export default JoinButton;
