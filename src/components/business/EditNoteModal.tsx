import { Modal, Input } from "antd";
import { useTranslation } from "react-i18next";
import { useState, useEffect } from "react";

const { TextArea } = Input;

interface EditNoteModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (note: string) => void;
  initialNote?: string;
  title?: string;
}

export default function EditNoteModal({
  open,
  onClose,
  onSave,
  initialNote = "",
  title,
}: EditNoteModalProps) {
  const { t } = useTranslation();
  const [note, setNote] = useState(initialNote);

  // 当弹窗打开时，更新初始值
  useEffect(() => {
    if (open) {
      setNote(initialNote);
    }
  }, [open, initialNote]);

  const handleSave = () => {
    onSave(note);
    onClose();
  };

  const handleCancel = () => {
    setNote(initialNote); // 重置为初始值
    onClose();
  };

  return (
    <Modal
      title={title || t("accountValue.editNote")}
      open={open}
      onCancel={handleCancel}
      onOk={handleSave}
      okText={t("accountValue.save")}
      cancelText={t("accountValue.cancel")}
      width={500}
      okButtonProps={{
        style: {
          background: "#e8b36f",
          borderColor: "#e8b36f",
          color: "#181a20",
        },
      }}
    >
      <div className="py-4">
        <TextArea
          value={note}
          onChange={e => setNote(e.target.value)}
          rows={6}
          placeholder={t("accountValue.notePlaceholder")}
          maxLength={500}
          showCount
          className="[&_.ant-input]:bg-bg-secondary [&_.ant-input]:text-text-primary [&_.ant-input]:border-border-primary"
        />
      </div>
    </Modal>
  );
}
