import { registerRootComponent } from 'expo';

// The background task must be defined when the JavaScript bundle loads (also when the
// system starts the app only to run it), so it is imported here first.
import './src/services/notifications';
import App from './App';

registerRootComponent(App);
