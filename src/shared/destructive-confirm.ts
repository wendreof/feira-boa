import { destructiveConfirmApproved } from "../../scripts/domain/dialog-dismiss.mjs";

const MARKUP = `<form method="dialog">
  <h1 id="destructive-confirm-title"></h1>
  <div class="destructive-confirm-actions">
    <button type="submit" value="cancel" autofocus>Cancelar</button>
    <button type="submit" value="confirm" id="destructive-confirm-accept">Confirmar</button>
  </div>
</form>`;

function ensureDialog(): HTMLDialogElement {
  const existing = document.getElementById("destructive-confirm");
  if (existing instanceof HTMLDialogElement) return existing;
  const dialog = document.createElement("dialog");
  dialog.id = "destructive-confirm";
  dialog.className = "destructive-confirm";
  dialog.setAttribute("aria-labelledby", "destructive-confirm-title");
  dialog.innerHTML = MARKUP;
  document.body.append(dialog);
  return dialog;
}

/** Modal confirm. Cancel is autofocused; only the confirm button resolves true. */
export function confirmDestructive(message: string, confirmLabel: string): Promise<boolean> {
  const dialog = ensureDialog();
  const title = dialog.querySelector("#destructive-confirm-title");
  const accept = dialog.querySelector<HTMLButtonElement>("#destructive-confirm-accept");
  if (title) title.textContent = message;
  if (accept) accept.textContent = confirmLabel;
  dialog.returnValue = "";

  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      const value = dialog.returnValue;
      dialog.returnValue = "";
      resolve(destructiveConfirmApproved(value));
    }, { once: true });
    dialog.showModal();
  });
}
