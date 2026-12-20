import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import PaletteIcon from '@mui/icons-material/Palette';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';

interface StatusMenuProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  /** Opens the dialog for name and colour (both menu entries lead there). Without it and `onDelete`: no managing entries. */
  onEdit?: () => void;
  onDelete?: () => void;
  /** Hides the column for this person only; without it the entry is not offered (the last column stays). */
  onHide?: () => void;
}

/** Column menu: "Hide status" for everyone, the other entries only for people who may manage the statuses. */
export function StatusMenu({
  anchorEl,
  onClose,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
  onEdit,
  onDelete,
  onHide,
}: StatusMenuProps) {
  const canManage = Boolean(onEdit && onDelete);

  return (
    <Menu
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { sx: { width: 204, mt: 0.5 } }, list: { dense: false, sx: { py: 0.5 } } }}
    >
      {canManage && (
        <MenuItem
          onClick={() => {
            onEdit?.();
            onClose();
          }}
          sx={{ minHeight: 36 }}
        >
          <ListItemIcon>
            <EditIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Rename status</ListItemText>
        </MenuItem>
      )}
      {canManage && (
        <MenuItem
          onClick={() => {
            onEdit?.();
            onClose();
          }}
          sx={{ minHeight: 36 }}
        >
          <ListItemIcon>
            <PaletteIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Colour</ListItemText>
        </MenuItem>
      )}
      {canManage && <Divider />}
      {canManage && (
        <MenuItem
          disabled={!canMoveLeft}
          onClick={() => {
            onMoveLeft();
            onClose();
          }}
          sx={{ minHeight: 36 }}
        >
          <ListItemIcon>
            <ArrowBackIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Move left</ListItemText>
        </MenuItem>
      )}
      {canManage && (
        <MenuItem
          disabled={!canMoveRight}
          onClick={() => {
            onMoveRight();
            onClose();
          }}
          sx={{ minHeight: 36 }}
        >
          <ListItemIcon>
            <ArrowForwardIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Move right</ListItemText>
        </MenuItem>
      )}
      {canManage && onHide && <Divider />}
      {onHide && (
        <MenuItem
          onClick={() => {
            onHide();
            onClose();
          }}
          sx={{ minHeight: 36 }}
        >
          <ListItemIcon>
            <VisibilityOffIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Hide status</ListItemText>
        </MenuItem>
      )}
      {canManage && <Divider />}
      {canManage && (
        <MenuItem
          onClick={() => {
            onDelete?.();
            onClose();
          }}
          sx={{ minHeight: 36, color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'error.main' }}>
            <DeleteIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Remove status</ListItemText>
        </MenuItem>
      )}
    </Menu>
  );
}
