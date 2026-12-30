export type TaskStatus = 'new' | 'in_progress' | 'review' | 'done';
export type Priority = 'low' | 'normal' | 'urgent';

export const IPC = {
  // tasks
  TASKS_LIST: 'tasks:list',
  TASKS_GET: 'tasks:get',
  TASKS_CREATE: 'tasks:create',
  TASKS_UPDATE: 'tasks:update',
  TASKS_DELETE: 'tasks:delete',
  TASKS_UPDATE_STATUS: 'tasks:updateStatus',
  TASKS_DEMO_GENERATE: 'tasks:demoGenerate',
  TASKS_DEMO_CLEAR: 'tasks:demoClear',
  TASKS_ADD_TEST: 'tasks:addTest',
  // employees
  EMPLOYEES_LIST: 'employees:list',
  EMPLOYEES_CREATE: 'employees:create',
  EMPLOYEES_UPDATE: 'employees:update',
  EMPLOYEES_DELETE: 'employees:delete',
  // settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_SAVE_SMTP: 'settings:saveSmtp',
  SETTINGS_TEST_SMTP: 'settings:testSmtp',
  SETTINGS_SEND_TEST_EMAIL: 'settings:sendTestEmail',
  SETTINGS_OPEN_DATA_FOLDER: 'settings:openDataFolder',
  SETTINGS_EXPORT: 'settings:export',
  SETTINGS_IMPORT: 'settings:import',
  // email log
  EMAIL_LOG_LIST: 'emailLog:list',
  // events main -> renderer
  EVENT_REFRESH: 'event:refresh',
  EVENT_TOAST: 'event:toast',
} as const;