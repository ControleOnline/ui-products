import { Platform, Share } from 'react-native';
import { buildShipmentHtml, buildShipmentText } from '../../domain/fullSuggestion';
import { tt } from './i18n';

/**
 * Print / copy of the Full shipment list (ui-products#77). There is no backend print job for this list yet,
 * so the web opens a print window and the phone uses the system share sheet (print, WhatsApp, e-mail…).
 * Returns a short message for the toast.
 */
export const printShipment = async (rows, options) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const popup = window.open('', '_blank', 'width=800,height=900');
    if (!popup) return tt('fullPrintBlocked');
    popup.document.open();
    popup.document.write(buildShipmentHtml(rows, options));
    popup.document.close();
    popup.focus();
    popup.print();
    return tt('fullPrintOpened');
  }
  await Share.share({ message: buildShipmentText(rows, options), title: tt('fullShipmentTitle') });
  return '';
};

export const copyShipment = async (rows, options) => {
  const text = buildShipmentText(rows, options);
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return tt('fullCopied');
  }
  await Share.share({ message: text, title: tt('fullShipmentTitle') });
  return '';
};
