/*
 * Indian mobile number input with a fixed +91 prefix.
 * Stores only the 10-digit number; the backend adds the 91 country code.
 */
function sanitizeIndianMobile(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  // If the user pasted a number with the country code (e.g. +91 98765 43210 or 919876543210), drop it.
  if (digits.length > 10 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
}

export default function PhoneInput({ id, value, onChange, ...props }) {
  return (
    <div className="phone-input">
      <span className="phone-prefix" aria-hidden="true">+91</span>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        maxLength={10}
        value={value}
        onChange={(e) => onChange(sanitizeIndianMobile(e.target.value))}
        placeholder="98765 43210"
        {...props}
      />
    </div>
  );
}
