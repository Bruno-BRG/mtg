import '../css/app.css';
import '../css/screens.css';
import '../css/performance.css';
import '../css/mobile.css';
import { loadLanguage } from './lib/i18n';

// The app's modules read their texts as they load, so the dictionary comes first.
void loadLanguage().then(() => import('./Root'));
