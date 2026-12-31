export function digits(input: string) {
  return input.replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) % 16));
}

export function mobile(input: string) {
  const phone = digits(input.trim()).replace(/^(?:\+98|0098)/, '0');
  if (!/^09[0-9]{9}$/.test(phone)) throw Object.assign(new Error('Invalid mobile'), { statusCode: 400 });
  return phone;
}

export function normalizeEmail(input: string) {
  return input.trim().toLowerCase();
}
