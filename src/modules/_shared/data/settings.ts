import type { ISettingValues } from '@/modules/settings/entities/entity';

export const getSettings = (): ISettingValues[] => {
  return [
    {
      'theme': 'light',
      'language': 'en',
      'master_examples_list_table': {
        page_size: 10,
        columns: {},
      },
      'master_examples_audit_table': {
        page_size: 10,
        columns: {},
      },
      'master_examples_history_table': {
        page_size: 10,
        columns: {},
      },
    },
  ];
};
