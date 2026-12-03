import { decode, QRFormatError } from '../services/qrService.js';
import { saveIncident, saveResource } from '../services/storageService.js';
import * as toast from '../components/toast.js';
import {
  el, btn, heading, makeField, errorText
} from './pageHelpers.js';

const RESOURCE_TYPES = ['Water', 'Food', 'Medicine', 'Transportation', 'Shelter'];
const SEVERITIES     = ['Low', 'Medium', 'High', 'Critical'];

export function init(container) {
  let decodedRecord = null;
  let animationFrame = null;
  let cameraStream = null;
  let video = null;
  let scanning = false;

  container.replaceChildren();

  heading(
    container,
    'QR Exchange',
    'Share incidents and resources with other RELAY devices by scanning or generating QR codes.'
  );

  // Two-column layout for import cards
  const qrLayout = el('div');
  qrLayout.className = 'qr-layout';

  // ── Manual import card ───────────────────────────────────────────────────
  const manualCard = el('div');
  manualCard.className = 'qr-card';

  const manualH = el('h2', 'Manual Import');
  const manualDesc = el('p', 'Paste encoded JSON data from a RELAY QR code to import a record.');

  const textarea = el('textarea');
  textarea.rows = 6;
  textarea.placeholder = '{"relay":"1","type":"incident",...}';
  textarea.setAttribute('aria-label', 'QR code JSON data');
  textarea.style.cssText = 'width:100%;padding:var(--sp-3);border:1px solid var(--c-border-strong);border-radius:var(--r-md);background:var(--c-surface-alt);color:var(--c-text);font:inherit;font-size:var(--text-sm);resize:vertical;line-height:1.5;';

  const manualError = el('p');
  manualError.setAttribute('role', 'alert');
  manualError.style.cssText = 'color:var(--c-error);min-height:1.2em;font-size:var(--text-xs);font-weight:600;margin-top:var(--sp-2);';

  const importBtn = btn('Import from JSON', importManual, 'button', 'primary');
  importBtn.style.marginTop = 'var(--sp-3)';

  manualCard.append(manualH, manualDesc, textarea, manualError, importBtn);

  // ── Camera scan card ─────────────────────────────────────────────────────
  const cameraCard = el('div');
  cameraCard.className = 'qr-card';

  const cameraH = el('h2', 'Camera Scan');
  const cameraDesc = el('p', 'Use your device camera to scan a QR code printed or displayed on another device.');

  const cameraBtn = btn('Start Camera Scan', startCamera, 'button', 'primary');

  const cameraStatus = el('p');
  cameraStatus.setAttribute('role', 'status');
  cameraStatus.style.cssText = 'font-size:var(--text-sm);color:var(--c-text-muted);margin-top:var(--sp-3);min-height:1.4em;';

  const cameraArea = el('div');
  cameraArea.style.display = 'none';
  cameraArea.style.marginTop = 'var(--sp-4)';

  cameraCard.append(cameraH, cameraDesc, cameraBtn, cameraStatus, cameraArea);

  qrLayout.append(manualCard, cameraCard);
  container.appendChild(qrLayout);

  // ── Preview area ─────────────────────────────────────────────────────────
  const previewArea = el('section');
  previewArea.setAttribute('aria-live', 'polite');
  container.appendChild(previewArea);

  // ── Helpers ───────────────────────────────────────────────────────────────
  function showError(message) {
    manualError.textContent = message;
  }

  function clearError() {
    manualError.textContent = '';
  }

  function importManual() {
    clearError();
    if (!textarea.value.trim()) {
      showError('Please paste QR code JSON data first.');
      textarea.focus();
      return;
    }
    try {
      const record = decode(textarea.value.trim());
      showPreview(record);
    } catch (error) {
      showError(errorText(error));
    }
  }

  function showPreview(record) {
    decodedRecord = record;
    previewArea.replaceChildren();

    const previewCard = el('div');
    previewCard.className = 'qr-preview-card';

    const previewHeader = el('div');
    previewHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:var(--sp-4);margin-bottom:var(--sp-5);padding-bottom:var(--sp-4);border-bottom:1px solid var(--c-border);flex-wrap:wrap;';

    const previewTitle = el('h2', `Import ${record.type === 'incident' ? 'Incident' : 'Resource'}`);
    previewTitle.style.cssText = 'font-size:var(--text-base);font-weight:700;color:var(--c-navy);';

    const previewNotice = el('p', 'Review the data below. Nothing will be saved until you confirm.');
    previewNotice.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);margin-top:var(--sp-1);';

    const previewText = el('div');
    previewText.append(previewTitle, previewNotice);
    previewHeader.appendChild(previewText);

    previewCard.appendChild(previewHeader);

    const form = el('form');
    form.noValidate = true;

    const fields = {};

    if (record.type === 'incident') {
      fields.title       = makeField(form, 'Incident title', 'title', record.title);
      fields.location    = makeField(form, 'Location', 'location', record.location);
      fields.severity    = makeField(form, 'Severity', 'severity', record.severity, 'text', SEVERITIES);
      fields.category    = makeField(form, 'Category', 'category', record.category);
      fields.description = makeField(form, 'Description', 'description', record.description, 'textarea');
    } else {
      fields.resourceType = makeField(form, 'Resource type', 'resourceType', record.resourceType, 'text', RESOURCE_TYPES);
      fields.quantity     = makeField(form, 'Quantity', 'quantity', record.quantity, 'number');
      fields.unit         = makeField(form, 'Unit', 'unit', record.unit);
      fields.location     = makeField(form, 'Location', 'location', record.location);
      fields.contact      = makeField(form, 'Contact', 'contact', record.contact);
      fields.description  = makeField(form, 'Description', 'description',
        `${record.resourceType} resource imported via QR code.`);
    }

    const importError = el('p');
    importError.setAttribute('role', 'alert');
    importError.style.cssText = 'color:var(--c-error);min-height:1.2em;font-size:var(--text-xs);font-weight:600;';

    const actions = el('div');
    actions.className = 'form-actions';

    const confirmBtn = btn('Confirm Import', async () => {
      if (!decodedRecord) return;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Saving…';
      importError.textContent = '';

      try {
        if (decodedRecord.type === 'incident') {
          await saveIncident({
            title:       fields.title.value.trim(),
            location:    fields.location.value.trim(),
            severity:    fields.severity.value,
            category:    fields.category.value.trim(),
            description: fields.description.value.trim()
          });
          toast.show('Incident imported successfully.', 'success');
          window.location.hash = '#incidents';
        } else {
          await saveResource({
            type:        fields.resourceType.value,
            quantity:    Number(fields.quantity.value),
            unit:        fields.unit.value.trim(),
            location:    fields.location.value.trim(),
            contact:     fields.contact.value.trim(),
            description: fields.description.value.trim()
          });
          toast.show('Resource imported successfully.', 'success');
          window.location.hash = '#resources';
        }
        decodedRecord = null;
      } catch (error) {
        importError.textContent = errorText(error);
        toast.show(errorText(error), 'error');
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Confirm Import';
      }
    }, 'button', 'primary');

    const cancelBtn = btn('Cancel', () => {
      decodedRecord = null;
      previewArea.replaceChildren();
    }, 'button', 'secondary');

    actions.append(confirmBtn, cancelBtn);
    form.append(importError, actions);
    previewCard.appendChild(form);
    previewArea.appendChild(previewCard);

    previewCard.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }

  async function startCamera() {
    stopCamera();
    cameraArea.replaceChildren();
    cameraStatus.textContent = 'Requesting camera access…';
    cameraArea.style.display = 'block';
    cameraBtn.disabled = true;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported by this browser.');
      }
      if (typeof globalThis.jsQR !== 'function') {
        throw new Error('The QR scanner library is not available.');
      }

      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });

      video = document.createElement('video');
      video.autoplay    = true;
      video.muted       = true;
      video.playsInline = true;
      video.setAttribute('aria-label', 'Live QR code camera preview');
      video.style.cssText = 'display:block;width:100%;max-width:400px;border-radius:var(--r-lg);background:#000;border:1px solid var(--c-border);';

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });

      if (!context) throw new Error('Could not initialize camera image processing.');

      cameraArea.appendChild(video);
      video.srcObject = cameraStream;
      await video.play();

      scanning = true;
      cameraStatus.textContent = 'Camera active. Point it at a RELAY QR code.';

      const stopBtn = btn('Stop Camera', stopCamera, 'button', 'secondary');
      stopBtn.style.marginTop = 'var(--sp-3)';
      cameraArea.appendChild(stopBtn);

      function scanFrame() {
        if (!scanning || !video) return;

        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
            video.videoWidth > 0 && video.videoHeight > 0) {
          canvas.width  = video.videoWidth;
          canvas.height = video.videoHeight;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);

          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = globalThis.jsQR(imageData.data, imageData.width, imageData.height);

          if (result?.data) {
            stopCamera();
            cameraStatus.textContent = 'QR code detected.';
            try {
              showPreview(decode(result.data));
            } catch (error) {
              toast.show(errorText(error), 'error');
              cameraStatus.textContent = 'The scanned code was not a valid RELAY QR code.';
              const retryBtn = btn('Try Again', startCamera, 'button', 'secondary');
              retryBtn.style.marginTop = 'var(--sp-3)';
              cameraArea.replaceChildren(retryBtn);
            }
            return;
          }
        }

        if (scanning) animationFrame = requestAnimationFrame(scanFrame);
      }

      animationFrame = requestAnimationFrame(scanFrame);
    } catch (error) {
      stopCamera();
      cameraArea.style.display = 'none';
      cameraStatus.textContent = '';
      toast.show(`Camera unavailable: ${error.message} Use Manual Import instead.`, 'error');
    } finally {
      cameraBtn.disabled = false;
    }
  }

  function stopCamera() {
    scanning = false;

    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }

    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      cameraStream = null;
    }

    if (video) {
      video.pause();
      video.srcObject = null;
      video = null;
    }
  }

  return () => {
    stopCamera();
    decodedRecord = null;
  };
}
