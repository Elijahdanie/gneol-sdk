export interface IDirective {
  type: string
  data: Record<string, any>
}

export interface IState {
  resourceIds: string[]
  resources: Record<string, IDirective>
}

export interface IResource<T> {
  create: (payload: T) => Promise<string>
  list: () => Promise<T[]>
  delete: (id: string) => Promise<void>
  update: (id: string, payload: Partial<T>) => Promise<void>
}

export interface Database {
  get: (key: string) => Promise<any>
  set: (key: string, value: any) => Promise<any>
  delete: (key: string) => Promise<any>
  list: () => Promise<string[]>
}

export type ConnConfig = {
  store: 'file' | 'redis' | 'sqlite'
  path: string
}

export interface IProgramDirective {
  name: string
  traits?: string
  backstory?: string
  id?: string
  model?: string
  env?: string
  contexts?: { label: string; text?: string; resource?: string }[]
}

export interface IModelDirective {
  name: string
  provider?: string
  modelId?: string
  apiKey?: string
  temperature?: number
  maxTokens?: number
  rateLimit?: number
}

export interface ISentinelDirective {
  name?: string
  model?: string
  id?: string
  description?: string
}

export interface ISummarizationDirective {
  model?: string
  prompt?: string
}

export interface IMcpDirective {
  name: string
  config: string
}

export interface IToolDirective {
  name: string
  script?: string
  description?: string
}

export interface IAtDirective {
  timeExpr: string
  do?: string[]
  if?: string
  ifExec?: string
  resource?: string
  max?: number
  maxSize?: number
  delay?: number
  sentinel?: string
  modify?: boolean
}

export interface IOnDirective {
  eventName: string
  do?: string[]
  if?: string
  resource?: string
  maxSize?: number
  delay?: number
  max?: number
  sentinel?: string
  modify?: boolean
}

export interface IImportDirective {
  path: string
}
