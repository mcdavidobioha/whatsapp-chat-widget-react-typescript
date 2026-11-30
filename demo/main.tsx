import { createRoot } from 'react-dom/client';
import { WhatsAppChat } from '../src/index.js';
import '../src/styles.css';

createRoot(document.getElementById('widget')!).render(
  <WhatsAppChat phoneNumber="+12025550123" title="How can we help?" />,
);
