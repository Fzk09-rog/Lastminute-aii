import { buildUpiLink, isValidUpiId, formatINR } from "file:///home/claude/lastminute-ai/src/lib/upi.ts"
let bad = 0
const ok = (c: boolean, m: string) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) bad++ }
const l = buildUpiLink({ upiId: "owner.name@okhdfcbank", name: "LastMinute AI", amount: 99, reference: "LM7K3Q9X" })
console.log(l)
ok(l.startsWith("upi://pay?pa=owner.name@okhdfcbank&"), "UPI ID keeps a literal @")
ok(l.includes("&am=99.00&cu=INR"), "amount has 2 decimals and currency INR")
ok(l.includes("pn=LastMinute%20AI") && !l.includes("+"), "spaces are %20 (not +)")
ok(l.includes("tn=LastMinute%20AI%20LM7K3Q9X"), "payment note carries the reference")
ok(!/[&?]tr=|[&?]mc=/.test(l), "no merchant-only parameters (avoids 'merchant' flags on personal IDs)")
ok(buildUpiLink({ upiId: "a@b", name: "X & Y", amount: 249.5, reference: "R" }).includes("pn=X%20%26%20Y&am=249.50"), "special characters in the name are escaped, amount 249.50")
ok(isValidUpiId("name@okaxis") && isValidUpiId("9876543210@ybl") && isValidUpiId("a.b-c_d@paytm"), "valid UPI IDs accepted")
ok(!isValidUpiId("name") && !isValidUpiId("name@") && !isValidUpiId("@bank") && !isValidUpiId("na me@bank") && !isValidUpiId("a@b&am=1"), "invalid / injection-style IDs rejected")
ok(formatINR(99) === "₹99" && formatINR(249.5) === "₹249.50", "price formatting")
Deno.exit(bad)
