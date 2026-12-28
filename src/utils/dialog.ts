// Confirm and notice dialogs (phone: the system alert).
import { Alert } from 'react-native';

export function confirmDialog(title: string, message: string, okText: string, onOk: () => void) {
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: okText, style: 'destructive', onPress: onOk }]);
}
export function noticeDialog(title: string, message: string) { Alert.alert(title, message); }
