// Confirm and notice dialogs (web: react-native-web's Alert does nothing, so the browser's own).
export function confirmDialog(title: string, message: string, _okText: string, onOk: () => void) {
  if (window.confirm(`${title}\n\n${message}`)) onOk();
}
export function noticeDialog(title: string, message: string) { window.alert(`${title}\n\n${message}`); }
