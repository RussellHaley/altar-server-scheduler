import parsePhoneNumber, { getCountryCallingCode } from "libphonenumber-js";
import { inputLimits } from "./input-limits";

const defaultPhoneCountry = "CA";
const localCallingCode = getCountryCallingCode(defaultPhoneCountry);

// Format complete numbers without extracting digits from notes or discarding incomplete input.
export function formatPhoneNumber(value: string) {
  const text = value.trim();
  if (!text) return "";
  const phone = parsePhoneNumber(text, { defaultCountry: defaultPhoneCountry, extract: false });
  if (!phone?.isPossible()) return text;
  const formatted = phone.countryCallingCode === localCallingCode && !text.startsWith("+")
    ? phone.formatNational() : phone.formatInternational();
  // Formatting must not push a previously acceptable value beyond the shared storage limit.
  return formatted.length <= inputLimits.phone ? formatted : text;
}
