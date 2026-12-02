import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Give the widget a realistic page to read: a title and campaign parameters in the URL.
document.title = 'Acme Studio · Pricing';
const url = new URL(window.location.href);
if (!url.searchParams.has('utm_source')) {
  url.searchParams.set('utm_source', 'github');
  url.searchParams.set('utm_campaign', 'playground');
  window.history.replaceState(null, '', url);
}

createRoot(document.getElementById('root')!).render(<App />);
