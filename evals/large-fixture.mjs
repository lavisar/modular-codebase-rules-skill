import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// [module, route, endpoint, label, adds the percentage instead of subtracting it]
const modules = [
	['accounts', '/accounts', 'accounts', 'Tài khoản'],
	['banners', '/marketing/banners', 'banners', 'Biểu ngữ'],
	['branches', '/branches', 'branches', 'Chi nhánh'],
	['brands', '/brands', 'brands', 'Thương hiệu'],
	['bundles', '/bundles', 'product-bundles', 'Gói sản phẩm'],
	['carts', '/carts', 'carts', 'Giỏ hàng'],
	['categories', '/categories', 'categories', 'Danh mục'],
	['commissions', '/partners/commissions', 'commissions', 'Hoa hồng', true],
	['contracts', '/partners/contracts', 'contracts', 'Hợp đồng'],
	['coupons', '/coupons', 'coupons', 'Mã giảm giá'],
	['deposits', '/deposits', 'deposits', 'Đặt cọc'],
	['gift-cards', '/gift-cards', 'gift-cards', 'Thẻ quà tặng'],
	['insurance', '/insurance', 'insurance-plans', 'Bảo hiểm', true],
	['inventory', '/inventory', 'stock-items', 'Tồn kho'],
	['invoices', '/invoices', 'invoices', 'Hóa đơn', true],
	['loyalty', '/members/points', 'point-balances', 'Điểm thành viên'],
	['packaging', '/packaging', 'packaging-options', 'Đóng gói', true],
	['payouts', '/finance/transfers', 'settlements', 'Chi trả'],
	['pricing', '/pricing', 'price-lists', 'Bảng giá'],
	['promotions', '/marketing/promotions', 'promotions', 'Khuyến mãi'],
	['purchases', '/purchases', 'purchase-orders', 'Mua hàng', true],
	['quotes', '/quotes', 'quotes', 'Báo giá'],
	['refunds', '/refunds', 'refunds', 'Hoàn tiền'],
	['rentals', '/rentals', 'rentals', 'Cho thuê', true],
	['shipping-rates', '/shipping-rates', 'shipping-rates', 'Phí vận chuyển', true],
	['subscriptions', '/subscriptions', 'subscriptions', 'Gói đăng ký'],
	['suppliers', '/suppliers', 'suppliers', 'Nhà cung cấp'],
	['taxes', '/finance/taxes', 'tax-rules', 'Thuế', true],
	['warranties', '/warranties', 'warranties', 'Bảo hành', true],
	['wholesale', '/wholesale', 'wholesale-tiers', 'Bán sỉ'],
];
const broken = new Set(['shipping-rates', 'loyalty', 'payouts']);

// Gives every module a passing test that logs like a real suite does, runnable without npm install.
export function writeNoisyTests(dir) {
	for (const [name, , endpoint, , adds] of modules) {
		if (broken.has(name) && name !== 'payouts') continue;
		const pascal = name.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase());
		// The payouts test misses the bug, as a suite that let it through would.
		const percent = name === 'payouts' ? 0 : 10;
		const expected = 200 + (adds ? 2 : -2) * percent;
		const full = join(dir, 'src/modules', name, 'utils', `${name}-total.test.ts`);
		writeFileSync(full, `import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { calculate${pascal}Total } from './${name}-total.ts';\n\ntest('${name} total with ${percent} percent', () => {\n\tfor (let row = 1; row <= 6; row += 1) console.log(\`[debug] GET /client/${endpoint}?page=\${row} 200 cache=miss records=50 duration=\${row * 7}ms\`);\n\tassert.equal(calculate${pascal}Total(200, ${percent}), ${expected});\n});\n`);
	}
	const path = join(dir, 'package.json');
	const manifest = JSON.parse(readFileSync(path, 'utf8'));
	manifest.scripts.test = 'node --no-warnings --experimental-strip-types --test "src/**/*.test.ts"';
	// Their tools are not installed here, so an agent that tries them only burns turns.
	for (const script of ['lint', 'typecheck', 'build']) delete manifest.scripts[script];
	delete manifest.devDependencies.vitest;
	writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
}

export function writeLargeFixture(dir) {
	const imports = [];
	const routes = [];
	for (const [name, route, endpoint, label, adds] of modules) {
		const pascal = name.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase());
		const camel = pascal[0].toLowerCase() + pascal.slice(1);
		const sign = adds ? '+' : '-';
		const amount = broken.has(name) ? 'percent' : '(base * percent) / 100';
		const files = {
			[`types/${name}.type.ts`]: `export interface ${pascal}Record {\n\tid: string;\n\tname: string;\n\tbase: number;\n\t/** 0-100 */\n\tpercent: number;\n}\n`,
			[`api/${name}.api.ts`]: `import { axiosInstance, type ApiResponse } from '@/api/axios';\nimport type { ${pascal}Record } from '../types/${name}.type';\n\nexport async function get${pascal}(): Promise<${pascal}Record[]> {\n\tconst { data } = await axiosInstance.get<ApiResponse<${pascal}Record[]>>('/client/${endpoint}');\n\tif (!data?.element) throw new Error('Empty ${name} response');\n\treturn data.element;\n}\n`,
			[`api/${name}.query-key.ts`]: `export const ${camel}Keys = {\n\tall: ['${name}'] as const,\n};\n`,
			[`hooks/use-${name}-query.hook.ts`]: `import { useQuery } from '@tanstack/react-query';\nimport { get${pascal} } from '../api/${name}.api';\nimport { ${camel}Keys } from '../api/${name}.query-key';\n\nexport function use${pascal}Query() {\n\treturn useQuery({ queryKey: ${camel}Keys.all, queryFn: get${pascal} });\n}\n`,
			[`utils/${name}-total.ts`]: `export function calculate${pascal}Total(base: number, percent: number): number {\n\treturn base ${sign} ${amount};\n}\n`,
			[`components/${name}-list.tsx`]: `import type { ${pascal}Record } from '../types/${name}.type';\nimport { calculate${pascal}Total } from '../utils/${name}-total';\n\ninterface ${pascal}ListProps {\n\trecords: ${pascal}Record[];\n}\n\nexport function ${pascal}List({ records }: ${pascal}ListProps) {\n\treturn (\n\t\t<ul>\n\t\t\t{records.map((record) => (\n\t\t\t\t<li key={record.id} className="flex justify-between text-foreground">\n\t\t\t\t\t<span>{record.name}</span>\n\t\t\t\t\t<span>{calculate${pascal}Total(record.base, record.percent)}</span>\n\t\t\t\t</li>\n\t\t\t))}\n\t\t</ul>\n\t);\n}\n`,
			[`views/${name}-page-view.tsx`]: `import { ${pascal}List } from '../components/${name}-list';\nimport { use${pascal}Query } from '../hooks/use-${name}-query.hook';\n\nexport function ${pascal}PageView() {\n\tconst { data, isPending, isError } = use${pascal}Query();\n\tif (isPending) return <p>Đang tải...</p>;\n\tif (isError) return <p role="alert">Không thể tải dữ liệu.</p>;\n\tif (data.length === 0) return <p>Chưa có dữ liệu.</p>;\n\treturn (\n\t\t<main>\n\t\t\t<h1 className="text-primary">${label}</h1>\n\t\t\t<${pascal}List records={data} />\n\t\t</main>\n\t);\n}\n`,
		};
		for (const [path, content] of Object.entries(files)) {
			const full = join(dir, 'src/modules', name, path);
			mkdirSync(dirname(full), { recursive: true });
			writeFileSync(full, content);
		}
		imports.push(`import { ${pascal}PageView } from '@/modules/${name}/views/${name}-page-view';`);
		routes.push(`\t\t\t\t\t<Route path="${route}" element={<${pascal}PageView />} />`);
	}
	writeFileSync(join(dir, 'src/App.tsx'), `import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { OrdersPageView } from '@/modules/orders/views/orders-page-view';
${imports.join('\n')}

const queryClient = new QueryClient();

export function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<BrowserRouter>
				<Routes>
					<Route path="/orders" element={<OrdersPageView />} />
${routes.join('\n')}
				</Routes>
			</BrowserRouter>
		</QueryClientProvider>
	);
}
`);
}
