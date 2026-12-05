/** Телефон приводим к виду +7XXXXXXXXXX, а показываем как +7 999 123-45-67. */

export function normalizePhone(input: string): string | null {
  const digits = String(input ?? "").replace(/\D/g, "");

  if (digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))) {
    return `+7${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith("9")) {
    return `+7${digits}`;
  }
  return null;
}

export function formatPhone(value: string): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length !== 11) return value;

  return `+${digits[0]} ${digits.slice(1, 4)} ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9, 11)}`;
}

export function maskPhone(value: string): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length < 6) return "***";
  return `+${digits[0]} ${digits.slice(1, 4)} ***-**-${digits.slice(9, 11)}`;
}
