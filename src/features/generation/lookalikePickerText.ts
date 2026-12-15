import type { LookalikeLevelPickerProps } from '@sudobility/characterbuilder_ui';

export const lookalikePickerText = {
  label: 'Resemblance level',
  labels: { low: 'Low', medium: 'Medium', high: 'High' },
  descriptions: {
    low: 'Faint resemblance, with several features changed.',
    medium: 'Clear resemblance, with a few visible differences.',
    high: 'Strong resemblance, with small but visible differences.',
  },
} satisfies Pick<LookalikeLevelPickerProps, 'label' | 'labels' | 'descriptions'>;
