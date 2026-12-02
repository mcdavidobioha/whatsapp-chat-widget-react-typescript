export interface WhatsAppChatLabels {
  name: string;
  subject: string;
  message: string;
  /** Accessible name of the close button. */
  close: string;
  /** Shown when a required field is empty. */
  fillAll: string;
  /** Shown when the phone number is invalid. */
  invalidNumber: string;
  /** Status text for an open business. */
  online: string;
  /** Status text for a closed business. */
  offline: string;
  /** Default notice shown outside business hours. */
  offlineMessage: string;
  /** Legend of the agent picker. */
  chooseAgent: string;
}

export const defaultLabels: WhatsAppChatLabels = {
  name: 'Name',
  subject: 'Subject',
  message: 'Message',
  close: 'Close WhatsApp form',
  fillAll: 'Please fill in every field.',
  invalidNumber: 'WhatsApp contact is unavailable: the phone number is invalid.',
  online: 'Online',
  offline: 'Offline',
  offlineMessage: "We're offline right now. Leave a message and we'll reply when we're back.",
  chooseAgent: 'Who would you like to chat with?',
};
