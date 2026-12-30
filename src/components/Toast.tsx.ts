export interface ToastMsg {
  type: 'success' | 'error' | 'warning' | 'info' | string;
  text: string;
}

export default function Toast({ msg, onClose }: { msg: ToastMsg; onClose: () => void }) {
  return (
    <div className={`toast toast-${msg.type}`} onClick={onClose}>
      <span>{msg.text}</span>
      <button className="toast-close">✕</button>
    </div>
  );
}