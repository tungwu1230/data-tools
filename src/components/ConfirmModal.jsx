import { Modal } from "./WorkspacePanels.jsx";
import { Button } from "./ui/index.js";

// Asks before something that can't be undone. Mount it to open it; the shared
// Modal keeps focus inside, closes on Escape and gives focus back afterwards.
export default function ConfirmModal({ title, message, confirmText = "確定刪除", onConfirm, onCancel }) {
  return (
    <Modal title={title} close={onCancel}>
      <p className="break">{message}</p>
      <div className="modal-actions">
        <Button onClick={onCancel}>取消</Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmText}
        </Button>
      </div>
    </Modal>
  );
}
