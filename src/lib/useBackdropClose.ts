import { useRef, type MouseEvent, type PointerEvent } from 'react';

export function useBackdropClose(onClose: () => void) {
  const pressedOnBackdropRef = useRef(false);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
    pressedOnBackdropRef.current = isPrimary && e.target === e.currentTarget;
  };

  const onClick = (e: MouseEvent<HTMLElement>) => {
    const shouldClose = pressedOnBackdropRef.current && e.target === e.currentTarget;
    pressedOnBackdropRef.current = false;
    if (shouldClose) {
      onClose();
    }
  };

  return { onPointerDown, onClick };
}
