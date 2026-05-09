interface ConfirmOptions {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

let overlay: HTMLDivElement | null = null;

function ensureOverlay(): HTMLDivElement {
  if (overlay) return overlay;
  const el = document.createElement('div');
  el.className = 'dialog-overlay';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <div class="dialog" role="dialog" aria-modal="true">
      <h3 class="dialog-title"></h3>
      <p class="dialog-message"></p>
      <div class="dialog-actions">
        <button type="button" class="dialog-cancel ghost-btn"></button>
        <button type="button" class="dialog-ok primary-btn">
          <span class="dialog-ok-label"></span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
  overlay = el;
  return el;
}

export function confirmDialog(message: string, options: ConfirmOptions = {}): Promise<boolean> {
  return new Promise(resolve => {
    const el = ensureOverlay();
    const titleEl = el.querySelector<HTMLElement>('.dialog-title')!;
    const messageEl = el.querySelector<HTMLElement>('.dialog-message')!;
    const okBtn = el.querySelector<HTMLButtonElement>('.dialog-ok')!;
    const okLabel = el.querySelector<HTMLElement>('.dialog-ok-label')!;
    const cancelBtn = el.querySelector<HTMLButtonElement>('.dialog-cancel')!;

    titleEl.textContent = options.title ?? 'Are you sure?';
    titleEl.style.display = options.title === '' ? 'none' : '';
    messageEl.textContent = message;
    okLabel.textContent = options.confirmLabel ?? 'Confirm';
    cancelBtn.textContent = options.cancelLabel ?? 'Cancel';
    okBtn.classList.toggle('is-danger', !!options.danger);

    const cleanup = (result: boolean) => {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      el.removeEventListener('click', onBackdrop);
      document.removeEventListener('keydown', onKey);
      resolve(result);
    };
    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdrop = (e: MouseEvent) => {
      if (e.target === el) cleanup(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cleanup(false);
      if (e.key === 'Enter') cleanup(true);
    };

    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    el.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKey);

    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    // Focus the safe option (Cancel) to avoid an accidental Enter destroying things.
    requestAnimationFrame(() => cancelBtn.focus());
  });
}

export function alertDialog(message: string, title = 'Heads up'): Promise<void> {
  return confirmDialog(message, {
    title,
    confirmLabel: 'OK',
    cancelLabel: 'Close',
  }).then(() => undefined);
}
