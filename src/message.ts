export function normalizePhoneNumber(value: string) {
  const number = value.trim().replace(/^\+/, '');
  return /^[1-9]\d{6,14}$/.test(number) ? number : null;
}

export function createWhatsAppUrl(
  phoneNumber: string,
  details: { name: string; subject: string; message: string },
) {
  const number = normalizePhoneNumber(phoneNumber);
  if (!number) throw new TypeError('Expected an international phone number.');
  const text = `Name: ${details.name}\nSubject: ${details.subject}\n\n${details.message}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
