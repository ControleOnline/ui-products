import { Platform, Share } from 'react-native';
import { buildShipmentHtml, buildShipmentText } from '../../domain/fullSuggestion';

/**
 * Print / copy of the Full shipment list (ui-products#77). There is no backend print job for this list yet,
 * so the web opens a print window and the phone uses the system share sheet (print, WhatsApp, e-mail…).
 * Returns a short message for the toast.
 */
export const printShipment = async (rows, options) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const popup = window.open('', '_blank', 'width=800,height=900');
    if (!popup) return 'O navegador bloqueou a janela de impressão. Libere pop-ups e tente de novo.';
    popup.document.open();
    popup.document.write(buildShipmentHtml(rows, options));
    popup.document.close();
    popup.focus();
    popup.print();
    return 'Lista aberta para impressão.';
  }
  await Share.share({ message: buildShipmentText(rows, options), title: 'Envio ao Full' });
  return '';
};

export const copyShipment = async (rows, options) => {
  const text = buildShipmentText(rows, options);
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return 'Lista copiada.';
  }
  await Share.share({ message: text, title: 'Envio ao Full' });
  return '';
};
