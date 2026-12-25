export function createLogger(scope: string) {
	return {
		warn: (message: string, data?: unknown) => console.warn(`[${scope}] ${message}`, data),
		error: (message: string, data?: unknown) => console.error(`[${scope}] ${message}`, data),
	};
}
