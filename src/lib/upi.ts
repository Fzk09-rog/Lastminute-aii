const enc = (s: string) => encodeURIComponent(s).replace(/%40/g, "@")

/** Link that opens the student's UPI app with your UPI ID, the amount and our reference prefilled. */
export function buildUpiLink(p: { upiId: string; name: string; amount: number; reference: string }) {
  return `upi://pay?pa=${enc(p.upiId)}&pn=${enc(p.name)}&am=${p.amount.toFixed(2)}&cu=INR&tn=${enc("LastMinute AI " + p.reference)}`
}

export const isValidUpiId = (s: string) => /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(s.trim())

export const formatINR = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`
