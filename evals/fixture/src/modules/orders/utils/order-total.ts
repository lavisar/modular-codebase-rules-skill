import type { OrderItem } from '../types/order.type';

export function calculateOrderTotal(items: OrderItem[], discountPercent: number): number {
	const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
	return subtotal - discountPercent;
}
