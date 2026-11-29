export function formatPrice(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return `Rs. ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(number)}`;
}
