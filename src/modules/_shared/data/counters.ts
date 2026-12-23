import type { ICounter } from '@/modules/counters/entities/entity';

export const getCounters = (): ICounter[] => {
  return [
    { name: 'examples', template: 'EXAMPLE/<seq>', seq: 0 },
  ];
};
