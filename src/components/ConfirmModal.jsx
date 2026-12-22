import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "./ui/index.js";

export default function ConfirmModal({ isOpen, title, message, confirmText = "確定刪除", cancelText = "取消", onConfirm, onCancel, isDanger = true }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">
          <AlertTriangle size={18} className={isDanger ? "icon-danger" : "icon-warning"} />
          <span>{title}</span>
        </div>
        {message && <div className="modal-desc">{message}</div>}
        <div className="modal-actions">
          <Button variant="ghost" onClick={onCancel}>
            {cancelText}
          </Button>
          <Button variant={isDanger ? "danger" : "primary"} onClick={onConfirm}>
            {confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
