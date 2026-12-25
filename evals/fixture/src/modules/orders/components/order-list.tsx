import type { Order } from '../types/order.type';
import { calculateOrderTotal } from '../utils/order-total';

interface OrderListProps {
	orders: Order[];
}

export function OrderList({ orders }: OrderListProps) {
	return (
		<ul>
			{orders.map((order) => (
				<li key={order.id} className="flex justify-between text-foreground">
					<span>Khách hàng: {order.customerName}</span>
					<span>Tổng tiền: {calculateOrderTotal(order.items, order.discountPercent)}</span>
				</li>
			))}
		</ul>
	);
}
