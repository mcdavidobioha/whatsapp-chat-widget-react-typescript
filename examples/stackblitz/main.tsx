import React from 'react';
import { createRoot } from 'react-dom/client';
import { WhatsAppChat } from 'whatsapp-chat-widget-react';
import 'whatsapp-chat-widget-react/styles.css';

createRoot(document.getElementById('widget')!).render(
  <WhatsAppChat phoneNumber="+12025550123" title="How can we help?" />,
);
