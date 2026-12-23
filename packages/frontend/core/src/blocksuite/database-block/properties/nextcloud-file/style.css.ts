import { cssVar } from '@toeverything/theme';
import { cssVarV2 } from '@toeverything/theme/v2';
import { style } from '@vanilla-extract/css';

export const iconPrimary = style({
  color: cssVarV2.icon.primary,
});

export const popoverContent = style({
  padding: '0',
  backgroundColor: cssVarV2.layer.background.overlayPanel,
});

export const popoverContainer = style({
  padding: '8px 0 0 0',
  width: '360px',
});

export const emptyContainer = style({
  padding: '12px',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
});

export const actionButton = style({
  width: '100%',
  fontSize: '12px',
});

export const hint = style({
  color: cssVarV2('text/secondary'),
  fontSize: cssVar('fontXs'),
  lineHeight: '18px',
});

export const fileListContainer = style({
  display: 'flex',
  flexDirection: 'column',
});

export const fileItem = style({
  display: 'flex',
  justifyContent: 'space-between',
  padding: '4px 8px',
  gap: '8px',
  overflow: 'hidden',
});

export const fileItemContent = style({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  overflow: 'hidden',
  cursor: 'pointer',
  flex: 1,
});

export const fileName = style({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '14px',
});

export const menuButton = style({
  display: 'flex',
  height: '20px',
  width: '20px',
  flexShrink: 0,
  justifyContent: 'center',
  alignItems: 'center',
  borderRadius: '2px',
  cursor: 'pointer',
  color: cssVarV2.icon.primary,
  ':hover': {
    backgroundColor: cssVarV2.layer.background.hoverOverlay,
  },
});

export const cellContainer = style({
  width: '100%',
  position: 'relative',
  gap: '6px',
  display: 'flex',
  flexWrap: 'wrap',
  overflow: 'hidden',
});

export const chip = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  maxWidth: '100%',
  height: '24px',
  padding: '1px 6px',
  borderRadius: '4px',
  backgroundColor: cssVarV2.database.attachment.fileSolidBackground,
  cursor: 'pointer',
  overflow: 'hidden',
});

export const chipName = style({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '13px',
  lineHeight: '22px',
});

export const chipMissing = style({
  opacity: 0.72,
  outline: `1px dashed ${cssVarV2.status.error}`,
});

export const chipMissingLabel = style({
  color: cssVarV2.status.error,
  fontSize: '10px',
  lineHeight: '16px',
  flexShrink: 0,
});

export const folderConfig = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  padding: '8px 12px',
  borderTop: `1px solid ${cssVarV2.layer.insideBorder.border}`,
});

export const folderConfigActions = style({
  display: 'flex',
  gap: '8px',
});

export const accountSelect = style({
  width: '100%',
  fontSize: '12px',
  padding: '6px 8px',
  borderRadius: '6px',
  border: `1px solid ${cssVarV2.layer.insideBorder.border}`,
  backgroundColor: cssVarV2.layer.background.primary,
  color: cssVarV2.text.primary,
});

export const missingHint = style({
  color: cssVarV2.status.error,
  fontSize: '12px',
  padding: '0 8px 4px',
});

export const uploadContainer = style({
  display: 'flex',
  flexDirection: 'column',
  borderTop: '1px solid',
  borderColor: cssVarV2.layer.insideBorder.border,
});

export const uploadButtonStyle = style({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px',
  cursor: 'pointer',
});

export const dropZone = style({
  margin: '8px',
  padding: '10px',
  borderRadius: '6px',
  border: `1px dashed ${cssVarV2.layer.insideBorder.border}`,
  color: cssVarV2.text.secondary,
  fontSize: '12px',
  textAlign: 'center',
});

export const errorText = style({
  color: cssVarV2.status.error,
  fontSize: '12px',
  padding: '0 12px 8px',
});

export const pickerBody = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  minHeight: '360px',
});

export const pickerToolbar = style({
  display: 'flex',
  gap: '8px',
  alignItems: 'center',
});

export const pickerList = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  maxHeight: '360px',
  overflow: 'auto',
});

export const pickerRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '6px 8px',
  borderRadius: '6px',
  cursor: 'pointer',
  ':hover': {
    backgroundColor: cssVarV2.layer.background.hoverOverlay,
  },
});

export const pickerRowSelected = style({
  backgroundColor: cssVarV2.layer.background.hoverOverlay,
});

export const pickerFooter = style({
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '8px',
});

export const previewContainer = style({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  height: '100%',
  minHeight: '320px',
  backgroundColor: cssVarV2.layer.background.primary,
});

export const previewHeader = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  padding: '12px 16px',
  borderBottom: `1px solid ${cssVarV2.layer.insideBorder.border}`,
});

export const previewTitle = style({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '14px',
  fontWeight: 500,
});

export const previewBody = style({
  flex: 1,
  overflow: 'auto',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '16px',
});

export const previewImage = style({
  maxWidth: '100%',
  maxHeight: '100%',
  objectFit: 'contain',
});

export const previewFrame = style({
  width: '100%',
  height: '100%',
  minHeight: '480px',
  border: 'none',
});

export const previewText = style({
  width: '100%',
  height: '100%',
  margin: 0,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  fontSize: '13px',
  lineHeight: '20px',
  color: cssVarV2.text.primary,
});

export const previewFallback = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '12px',
  color: cssVarV2.text.secondary,
  textAlign: 'center',
});
