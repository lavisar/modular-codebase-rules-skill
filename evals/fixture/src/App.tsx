import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { OrdersPageView } from '@/modules/orders/views/orders-page-view';

const queryClient = new QueryClient();

export function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<BrowserRouter>
				<Routes>
					<Route path="/orders" element={<OrdersPageView />} />
				</Routes>
			</BrowserRouter>
		</QueryClientProvider>
	);
}
