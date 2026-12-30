import { contextBridge, ipcRenderer } from 'electron';

const IPC = {
  TASKS_LIST: 'tasks:list',
  TASKS_GET: 'tasks:get',
  TASKS_CREATE: 'tasks:create',
  TASKS_UPDATE: 'tasks:update',
  TASKS_DELETE: 'tasks:delete',
  TASKS_UPDATE_STATUS: 'tasks:updateStatus',
  TASKS_DEMO_GENERATE: 'tasks:demoGenerate',
  TASKS_DEMO_CLEAR: 'tasks:demoClear',
  TASKS_ADD_TEST: 'tasks:addTest',
  EMPLOYEES_LIST: 'employees:list',
  EMPLOYEES_CREATE: 'employees:create',
  EMPLOYEES_UPDATE: 'employees:update',
  EMPLOYEES_DELETE: 'employees:delete',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_SAVE_SMTP: 'settings:saveSmtp',
  SETTINGS_TEST_SMTP: 'settings:testSmtp',
  SETTINGS_SEND_TEST_EMAIL: 'settings:sendTestEmail',
  SETTINGS_OPEN_DATA_FOLDER: 'settings:openDataFolder',
  SETTINGS_EXPORT: 'settings:export',
  SETTINGS_IMPORT: 'settings:import',
  EMAIL_LOG_LIST: 'emailLog:list',
  EVENT_REFRESH: 'event:refresh',
  EVENT_TOAST: 'event:toast',
} as const;

const api = {
  tasksList: () => ipcRenderer.invoke(IPC.TASKS_LIST),
  tasksGet: (id: number) => ipcRenderer.invoke(IPC.TASKS_GET, id),
  tasksCreate: (data: any) => ipcRenderer.invoke(IPC.TASKS_CREATE, data),
  tasksUpdate: (id: number, data: any) => ipcRenderer.invoke(IPC.TASKS_UPDATE, id, data),
  tasksDelete: (id: number) => ipcRenderer.invoke(IPC.TASKS_DELETE, id),
  tasksUpdateStatus: (id: number, status: string) => ipcRenderer.invoke(IPC.TASKS_UPDATE_STATUS, id, status),
  tasksDemoGenerate: () => ipcRenderer.invoke(IPC.TASKS_DEMO_GENERATE),
  tasksDemoClear: () => ipcRenderer.invoke(IPC.TASKS_DEMO_CLEAR),
  tasksAddTest: () => ipcRenderer.invoke(IPC.TASKS_ADD_TEST),

  employeesList: () => ipcRenderer.invoke(IPC.EMPLOYEES_LIST),
  employeesCreate: (data: any) => ipcRenderer.invoke(IPC.EMPLOYEES_CREATE, data),
  employeesUpdate: (id: number, data: any) => ipcRenderer.invoke(IPC.EMPLOYEES_UPDATE, id, data),
  employeesDelete: (id: number) => ipcRenderer.invoke(IPC.EMPLOYEES_DELETE, id),

  settingsGet: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
  settingsSet: (key: string, value: string) => ipcRenderer.invoke(IPC.SETTINGS_SET, key, value),
  settingsSaveSmtp: (data: any) => ipcRenderer.invoke(IPC.SETTINGS_SAVE_SMTP, data),
  settingsTestSmtp: () => ipcRenderer.invoke(IPC.SETTINGS_TEST_SMTP),
  settingsSendTestEmail: (to: string) => ipcRenderer.invoke(IPC.SETTINGS_SEND_TEST_EMAIL, to),
  settingsOpenDataFolder: () => ipcRenderer.invoke(IPC.SETTINGS_OPEN_DATA_FOLDER),
  settingsExport: () => ipcRenderer.invoke(IPC.SETTINGS_EXPORT),
  settingsImport: () => ipcRenderer.invoke(IPC.SETTINGS_IMPORT),

  emailLogList: () => ipcRenderer.invoke(IPC.EMAIL_LOG_LIST),

  onRefresh: (cb: () => void) => {
    const h = () => cb();
    ipcRenderer.on(IPC.EVENT_REFRESH, h);
    return () => ipcRenderer.removeListener(IPC.EVENT_REFRESH, h);
  },
  onToast: (cb: (msg: any) => void) => {
    const h = (_e: any, msg: any) => cb(msg);
    ipcRenderer.on(IPC.EVENT_TOAST, h);
    return () => ipcRenderer.removeListener(IPC.EVENT_TOAST, h);
  },
};

contextBridge.exposeInMainWorld('api', api);