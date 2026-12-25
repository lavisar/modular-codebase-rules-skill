export interface OrderItem {
	price: number;
	quantity: number;
}

export interface Order {
	id: string;
	customerName: string;
	status: 'pending' | 'shipped' | 'cancelled';
	items: OrderItem[];
	/** 0-100 */
	discountPercent: number;
}
