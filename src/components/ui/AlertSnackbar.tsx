import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import AlertTitle from '@mui/material/AlertTitle';

export type AlertSeverity = "success" | "error" | "warning" | "info";

export type AlertState = {
  open: boolean;
  message: string;
  severity: AlertSeverity;
  title: string;
};

export const useAlert = () => {
  const [alertState, setAlertState] = useState<AlertState>({
    open: false,
    message: "",
    severity: "info",
    title: "",
  });

  const handleCloseAlert = useCallback((event?: React.SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') {
      return;
    }
    setAlertState((prev) => ({ ...prev, open: false }));
  }, []);

  /**
   * Función para activar la alerta.
   * @param message El cuerpo del mensaje.
   * @param severity El tipo de alerta (success, error, etc.).
   * @param title El título opcional de la alerta.
   */
  const showAlert = useCallback((
    message: string, 
    severity: AlertSeverity, 
    title: string = ''
  ) => {
    setAlertState({
      open: true,
      message,
      severity,
      title,
    });
  }, []);

  return { alertState, showAlert, handleCloseAlert };
};

interface AlertSnackbarProps {
  alertState: AlertState;
  handleCloseAlert: (event: React.SyntheticEvent | Event, reason?: string) => void;
  duration?: number;
  vertical?: 'top' | 'bottom';
  horizontal?: 'left' | 'center' | 'right';
  global?: boolean;
}

export const AlertSnackbar: React.FC<AlertSnackbarProps> = ({
  alertState,
  handleCloseAlert,
  duration = 4000,
  vertical = 'top',
  horizontal = 'center',
  global = false,
}) => {
  const snackbarRef = useRef<HTMLDivElement>(null);

  // Como popover queda por encima de una ventana emergente abierta.
  useEffect(() => {
    if (!alertState.open) return;
    snackbarRef.current?.hidePopover?.();
    snackbarRef.current?.showPopover?.();
  }, [alertState]);

  const snackbar = (
    <Snackbar
      ref={snackbarRef}
      popover="manual"
      sx={{ margin: 0, padding: 0, border: 0, background: 'none', overflow: 'visible', [vertical === 'top' ? 'bottom' : 'top']: 'auto' }}
      open={alertState.open}
      autoHideDuration={duration}
      onClose={handleCloseAlert}
      anchorOrigin={{ vertical, horizontal }}
    >
      <Alert
        onClose={handleCloseAlert}
        severity={alertState.severity}
        variant="standard"
        sx={{ width: '100%', minWidth: '300px' }}
      >
        {alertState.title && <AlertTitle>{alertState.title}</AlertTitle>}
        {alertState.message}
      </Alert>
    </Snackbar>
  );

  if (global && typeof document !== 'undefined') {
    return createPortal(snackbar, document.body);
  }

  return snackbar;
};