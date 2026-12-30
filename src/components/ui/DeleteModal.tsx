import type { MouseEventHandler } from "react";
import { Trash2 } from "lucide-react";
import Button from "./Button";
import Modal, { ModalActions } from "./Modal";

interface DeleteModalProps {
  itemName: string;
  itemType: string;
  deleteFunction: MouseEventHandler<HTMLButtonElement>;
  setActive: (active: boolean) => void;
}

export default function DeleteModal({ itemName, itemType, deleteFunction, setActive }: DeleteModalProps) {
  const close = () => setActive(false);

  return (
    <Modal
      title="¿Eliminar elemento?"
      description={<>Se eliminará <strong>{itemName}</strong> ({itemType}). Esta acción no se puede deshacer.</>}
      icon={<Trash2 size={20} />}
      size="sm"
      onClose={close}
      closeOnBackdrop
    >
      <ModalActions>
        <Button variant="secondary" onClick={close}>Cancelar</Button>
        <Button variant="danger" onClick={deleteFunction}>Eliminar</Button>
      </ModalActions>
    </Modal>
  );
}