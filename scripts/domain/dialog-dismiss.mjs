/** Pointer is outside the dialog border box. Padding and gaps inside the box are inside. */
export function pointerIsOutsideBox(box, point) {
  return point.x < box.left || point.x > box.right || point.y < box.top || point.y > box.bottom;
}

/** Native closedby handles light dismiss. The fallback needs both ends of the gesture outside. */
export function shouldCloseOnPointerUp({ closedBySupported, pressedOutside, releasedOutside }) {
  if (closedBySupported) return false;
  return pressedOutside && releasedOutside;
}

/** Empty and cancel return values mean the safe dismiss. Only an explicit confirm proceeds. */
export function destructiveConfirmApproved(returnValue) {
  return returnValue === "confirm";
}
