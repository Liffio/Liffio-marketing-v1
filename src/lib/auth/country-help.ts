/** Under every country field at signup: what the pick does, and that it is final. */
export function countryHelp(country: string): string {
  if (!country) return "Your country sets the prices you see and pay. You can't change it later.";
  return `You'll see prices in ${country === 'IN' ? 'rupees, GST included' : 'US dollars'}. You can't change your country later, only our support team can.`;
}
