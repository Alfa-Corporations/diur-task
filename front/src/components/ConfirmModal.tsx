import { Button, Modal } from "react-bootstrap";

/** Muestra un diálogo de confirmación y expone las acciones de cancelar o aceptar. */
export function ConfirmModal({
  show,
  title,
  message,
  confirmLabel = "Eliminar",
  busy = false,
  onCancel,
  onConfirm,
}: {
  show: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal show={show} onHide={onCancel} centered>
      <Modal.Header closeButton>
        <Modal.Title className="h5">{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{message}</Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? "Procesando..." : confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
