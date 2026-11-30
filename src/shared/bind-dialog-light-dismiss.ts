import { pointerIsOutsideBox, shouldCloseOnPointerUp } from "../../scripts/domain/dialog-dismiss.mjs";

function closedBySupported(): boolean {
  return typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;
}

/** Light-dismiss via closedby="any", with a pointer-position fallback where closedBy is missing. */
export function bindDialogLightDismiss(dialog: HTMLDialogElement): void {
  dialog.setAttribute("closedby", "any");
  if (closedBySupported()) return;

  let pressedOutside = false;
  const outside = (event: PointerEvent) => pointerIsOutsideBox(dialog.getBoundingClientRect(), {
    x: event.clientX,
    y: event.clientY,
  });

  dialog.addEventListener("pointerdown", (event) => {
    pressedOutside = outside(event);
  });
  dialog.addEventListener("pointerup", (event) => {
    if (shouldCloseOnPointerUp({
      closedBySupported: false,
      pressedOutside,
      releasedOutside: outside(event),
    })) dialog.close();
  });
}
