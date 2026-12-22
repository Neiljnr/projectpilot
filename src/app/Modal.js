import { useEffect, useRef } from "react";

export default function Modal({ label, onClick, className, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClick();
      }}
      onClick={onClick}
    >
      {children}
    </dialog>
  );
}
