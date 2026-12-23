import { BaseEntity } from '@/modules/_shared/entity/base.entity';

export interface ITableSetting {
  page_size: number;
  columns: Record<string, boolean>;
}

/**
 * All known settings and their value types.
 *
 * Add a new setting here first, then mirror it in the collection schema.
 */
export interface ISettingValues {
  /** UI color theme. */
  theme?: 'light' | 'dark' | 'system';
  /** Interface language. */
  language?: 'en' | 'id';
  /** Whether notifications are enabled. */
  notifications?: boolean;

  master_examples_list_table?: ITableSetting
  master_examples_audit_table?: ITableSetting
  master_examples_history_table?: ITableSetting
  users_list_table?: ITableSetting
  users_audit_table?: ITableSetting
  users_history_table?: ITableSetting
  roles_list_table?: ITableSetting
  roles_audit_table?: ITableSetting
  roles_history_table?: ITableSetting
  audit_logs_list_table?: ITableSetting
  audit_logs_audit_table?: ITableSetting
  audit_logs_history_table?: ITableSetting
}

/** Union of all valid setting keys, e.g. 'theme' | 'language' | 'notifications'. */
export type SettingKey = keyof ISettingValues;

/**
 * Settings entity data structure.
 *
 * Holds all settings for one user, or the global app-wide settings
 * when `user_id` is omitted.
 */
export interface ISetting {
  /** Unique identifier of the settings document. */
  _id?: string;
  /** Owner of the settings. Omit for global (app-wide) settings. */
  user_id?: string;
  /** Settings as key-value pairs. */
  values?: ISettingValues;
  /** Date when the settings were created. */
  created_at?: Date;
  /** User who created the settings. */
  created_by_id?: string;
  /** Date when the settings were last updated. */
  updated_at?: Date;
  /** User who last updated the settings. */
  updated_by_id?: string;
}

export class SettingEntity extends BaseEntity<ISetting> {
  /**
   * Create a settings entity.
   *
   * @param data - Settings data to initialize the entity with.
   */
  constructor(public data: ISetting) {
    super();

    this.data = this.normalize(data);
  }
}