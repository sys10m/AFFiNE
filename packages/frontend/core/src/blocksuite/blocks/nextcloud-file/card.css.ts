import { cssVar } from '@toeverything/theme';
import { cssVarV2 } from '@toeverything/theme/v2';
import { style } from '@vanilla-extract/css';

export const card = style({
  width: '100%',
  boxSizing: 'border-box',
  borderRadius: '8px',
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  padding: '8px 10px',
  backgroundColor: cssVarV2.layer.background.primary,
  border: `0.5px solid ${cssVarV2.layer.insideBorder.border}`,
  cursor: 'pointer',
  margin: '8px 0',
});

export const header = style({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
});

export const icon = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '16px',
  height: '16px',
  color: cssVarV2.icon.primary,
  flexShrink: 0,
});

export const title = style({
  flex: 1,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: cssVarV2.text.primary,
  fontSize: cssVar('fontSm'),
  fontWeight: 500,
  lineHeight: '22px',
});

export const badge = style({
  flexShrink: 0,
  borderRadius: '999px',
  padding: '0 8px',
  background: cssVarV2.layer.background.secondary,
  color: cssVarV2.text.secondary,
  fontSize: '10px',
  lineHeight: '18px',
  fontWeight: 500,
});

export const meta = style({
  color: cssVarV2.text.secondary,
  fontSize: cssVar('fontXs'),
  lineHeight: '20px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const actions = style({
  display: 'flex',
  gap: '8px',
  alignItems: 'center',
});

export const actionButton = style({
  border: 'none',
  background: 'transparent',
  color: cssVarV2.text.secondary,
  fontSize: cssVar('fontXs'),
  padding: 0,
  cursor: 'pointer',
});

export const hint = style({
  color: cssVarV2.text.secondary,
  fontSize: cssVar('fontXs'),
  lineHeight: '18px',
});

export const missing = style({
  color: cssVarV2.status.error,
  fontSize: cssVar('fontXs'),
  lineHeight: '18px',
});
