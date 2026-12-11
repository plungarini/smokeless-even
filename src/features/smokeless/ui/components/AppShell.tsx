import type { ReactNode } from 'react';

/** The page background and the phone-width column every screen sits in. */
export function AppShell({ children }: { children: ReactNode }) {
	return (
		<div className="smoke-app-shell h-dvh">
			<div className="smoke-app-ornament smoke-app-ornament-top" />
			<div className="smoke-app-ornament smoke-app-ornament-bottom" />
			<div className="relative flex h-full flex-col max-w-md mx-auto overflow-x-visible overflow-y-hidden">
				{children}
			</div>
		</div>
	);
}
