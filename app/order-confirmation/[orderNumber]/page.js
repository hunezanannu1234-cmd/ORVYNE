import OrderConfirmation from "../../../components/OrderConfirmation";

export const metadata = { title: "Order Confirmation | ORVYNE" };

export default async function OrderConfirmationRoute({ params }) {
  const { orderNumber } = await params;
  return <OrderConfirmation orderNumber={orderNumber} />;
}
