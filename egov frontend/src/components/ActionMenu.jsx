import { useEffect, useRef, useState } from "react";

export default function ActionMenu({ items = [], label = "Actions" }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0, openUp: false });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const visibleItems = items.filter((item) => item && !item.hidden);

  useEffect(() => {
    if (!open) return undefined;

    function handleOutsideClick(event) {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyOrScroll(event) {
      if (event.type === "keydown" && event.key !== "Escape") return;
      setOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyOrScroll);
    window.addEventListener("scroll", handleKeyOrScroll, true);
    window.addEventListener("resize", handleKeyOrScroll);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyOrScroll);
      window.removeEventListener("scroll", handleKeyOrScroll, true);
      window.removeEventListener("resize", handleKeyOrScroll);
    };
  }, [open]);

  if (visibleItems.length === 0) return null;

  function handleToggle() {
    if (open) {
      setOpen(false);
      return;
    }

    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const estimatedHeight = visibleItems.length * 38 + 14;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(12, window.innerWidth - rect.right),
        openUp,
      });
    }
    setOpen(true);
  }

  return (
    <div className="action-menu-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="action-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={handleToggle}
      >
        <span>{label}</span>
        <span className="action-caret" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          className={`action-menu-dropdown ${coords.openUp ? "open-up" : ""}`}
          style={{
            top: `${coords.top}px`,
            right: `${coords.right}px`,
          }}
        >
          {visibleItems.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={`action-menu-item ${item.danger ? "danger" : ""}`}
              onClick={() => {
                setOpen(false);
                item.onClick?.();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
