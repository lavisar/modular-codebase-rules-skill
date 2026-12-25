import { OrderList } from '../components/order-list';
import type { Order } from '../types/order.type';

const sampleOrders: Order[] = [
	{ id: 'o1', customerName: 'Nguyễn Văn An', status: 'pending', items: [{ price: 100, quantity: 2 }], discountPercent: 10 },
];

export function OrdersPageView() {
	return (
		<main>
			<h1 className="text-primary">Danh sách đơn hàng</h1>
			<OrderList orders={sampleOrders} />
		</main>
	);
}
