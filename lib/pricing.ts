export const PS5_BILLING_RATES = {
  single: {
    20: 80,
    30: 120,
    40: 170,
    60: 200,
  },
  dual: {
    20: 120,
    30: 160,
    40: 220,
    60: 250,
  },
} as const;

export type ControllerMode = 'single' | 'dual';
export type Ps5Duration = 20 | 30 | 40 | 60;

export function getPs5Rate(controller: ControllerMode | string, duration: Ps5Duration | number): number {
  const c = (controller.toLowerCase() === 'dual' ? 'dual' : 'single') as ControllerMode;
  const numDur = Number(duration);
  const d = (numDur === 30 || numDur === 40 || numDur === 60 ? numDur : 20) as Ps5Duration;
  return PS5_BILLING_RATES[c][d] || 0;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
