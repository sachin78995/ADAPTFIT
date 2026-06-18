import { Session, User } from '@supabase/supabase-js'

const fs = typeof window === 'undefined' ? eval("require('fs')") : null
const path = typeof window === 'undefined' ? eval("require('path')") : null

const MOCK_USER_ID = '00000000-0000-0000-0000-000000000000'

const getMockUser = (fullName = 'Demo User', email = 'demo@adaptfit.ai'): User => ({
  id: MOCK_USER_ID,
  email: email,
  user_metadata: {
    full_name: fullName,
  },
  app_metadata: {},
  aud: 'authenticated',
  created_at: new Date().toISOString(),
  role: 'authenticated',
  updated_at: new Date().toISOString(),
})

const getMockSession = (fullName = 'Demo User', email = 'demo@adaptfit.ai'): Session => ({
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  token_type: 'bearer',
  user: getMockUser(fullName, email),
})

const getDbPath = () => {
  if (!path) return ''
  return path.join(process.cwd(), 'scratch', 'mock_db.json')
}

const initializeDb = () => {
  if (!fs || !path) return
  const dbPath = getDbPath()
  const dir = path.dirname(dbPath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  if (!fs.existsSync(dbPath)) {
    const defaultDb = {
      profiles: [],
      onboarding_data: [],
      ai_plans: [],
      workouts: [],
      user_stats: [],
      completed_workouts: []
    }
    fs.writeFileSync(dbPath, JSON.stringify(defaultDb, null, 2), 'utf8')
  }
}

const readDb = async () => {
  if (typeof window === 'undefined') {
    initializeDb()
    const dbPath = getDbPath()
    const content = fs.readFileSync(dbPath, 'utf8')
    return JSON.parse(content)
  } else {
    try {
      const res = await fetch('/api/mock-db')
      if (!res.ok) throw new Error('API failed')
      return await res.json()
    } catch {
      // Fallback if API is not loaded yet
      return {
        profiles: [],
        onboarding_data: [],
        ai_plans: [],
        workouts: [],
        user_stats: [],
        completed_workouts: []
      }
    }
  }
}

const writeDb = async (data: any) => {
  if (typeof window === 'undefined') {
    initializeDb()
    const dbPath = getDbPath()
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8')
  } else {
    try {
      await fetch('/api/mock-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
    } catch (e) {
      console.warn('Could not write to mock-db API:', e)
    }
  }
}

class MockQueryBuilder {
  private table: string
  private filters: Record<string, any> = {}
  private orderCol: string | null = null
  private orderAsc = true
  private limitCount: number | null = null
  private action: 'select' | 'insert' | 'upsert' | null = null
  private actionData: any = null

  constructor(table: string) {
    this.table = table
  }

  select(columns = '*') {
    this.action = 'select'
    return this
  }

  insert(data: any) {
    this.action = 'insert'
    this.actionData = data
    return this
  }

  upsert(data: any, options?: any) {
    this.action = 'upsert'
    this.actionData = data
    return this
  }

  eq(column: string, value: any) {
    this.filters[column] = value
    return this
  }

  order(column: string, { ascending = true } = {}) {
    this.orderCol = column
    this.orderAsc = ascending
    return this
  }

  limit(n: number) {
    this.limitCount = n
    return this
  }

  private async execute() {
    try {
      const db = await readDb()
      let tableData = db[this.table] || []

      // Handle Select / Filters
      if (this.action === 'select' || !this.action) {
        // Apply filters
        for (const [key, val] of Object.entries(this.filters)) {
          tableData = tableData.filter((row: any) => row[key] === val)
        }

        // Apply ordering
        if (this.orderCol) {
          tableData.sort((a: any, b: any) => {
            const valA = a[this.orderCol!]
            const valB = b[this.orderCol!]
            if (valA < valB) return this.orderAsc ? -1 : 1
            if (valA > valB) return this.orderAsc ? 1 : -1
            return 0
          })
        }

        // Apply limit
        if (this.limitCount !== null) {
          tableData = tableData.slice(0, this.limitCount)
        }

        return { data: tableData, error: null }
      }

      // Handle Insert
      if (this.action === 'insert') {
        const rowsToInsert = Array.isArray(this.actionData) ? this.actionData : [this.actionData]
        const newRows = rowsToInsert.map((row: any) => ({
          id: row.id || Math.random().toString(36).substring(2, 9),
          created_at: new Date().toISOString(),
          ...row
        }))

        db[this.table] = [...tableData, ...newRows]
        await writeDb(db)
        return { data: newRows, error: null }
      }

      // Handle Upsert
      if (this.action === 'upsert') {
        const rowsToUpsert = Array.isArray(this.actionData) ? this.actionData : [this.actionData]
        const updatedRows = [...tableData]

        for (const row of rowsToUpsert) {
          let matchIndex = -1
          
          if (this.table === 'onboarding_data') {
            matchIndex = updatedRows.findIndex((r: any) => r.user_id === row.user_id)
          } else if (this.table === 'ai_plans') {
            matchIndex = updatedRows.findIndex((r: any) => r.user_id === row.user_id && r.plan_type === row.plan_type)
          } else if (this.table === 'user_stats') {
            matchIndex = updatedRows.findIndex((r: any) => r.user_id === row.user_id)
          } else {
            matchIndex = updatedRows.findIndex((r: any) => r.id === row.id)
          }

          const upsertedRow = {
            id: row.id || (matchIndex >= 0 ? updatedRows[matchIndex].id : Math.random().toString(36).substring(2, 9)),
            created_at: matchIndex >= 0 ? updatedRows[matchIndex].created_at : new Date().toISOString(),
            ...row
          }

          if (matchIndex >= 0) {
            updatedRows[matchIndex] = upsertedRow
          } else {
            updatedRows.push(upsertedRow)
          }
        }

        db[this.table] = updatedRows
        await writeDb(db)
        return { data: rowsToUpsert, error: null }
      }

      return { data: null, error: { message: 'Unknown action' } }
    } catch (err: any) {
      console.error('Mock DB Execution Error:', err)
      return { data: null, error: { message: err.message } }
    }
  }

  async single() {
    const { data, error } = await this.execute()
    if (error) return { data: null, error }
    if (!data || data.length === 0) {
      return { data: null, error: { message: 'No rows found', code: 'PGRST116' } }
    }
    return { data: data[0], error: null }
  }

  async maybeSingle() {
    const { data, error } = await this.execute()
    if (error) return { data: null, error }
    if (!data || data.length === 0) return { data: null, error: null }
    return { data: data[0], error: null }
  }

  then(onfulfilled?: any, onrejected?: any) {
    return this.execute().then(onfulfilled, onrejected)
  }
}

class MockAuthClient {
  private listeners: Array<(event: string, session: Session | null) => void> = []

  private getSessionSync(): Session | null {
    if (typeof window === 'undefined') {
      return getMockSession()
    }
    const loggedIn = localStorage.getItem('mock_logged_in') === 'true'
    if (!loggedIn) return null
    const name = localStorage.getItem('mock_user_name') || 'Demo User'
    const email = localStorage.getItem('mock_user_email') || 'demo@adaptfit.ai'
    return getMockSession(name, email)
  }

  async getSession() {
    return { data: { session: this.getSessionSync() }, error: null }
  }

  async getUser(token?: string) {
    const session = this.getSessionSync()
    return { data: { user: session?.user ?? null }, error: session ? null : { message: 'Unauthorized' } }
  }

  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    this.listeners.push(callback)
    const session = this.getSessionSync()
    // Trigger initial check
    setTimeout(() => callback(session ? 'SIGNED_IN' : 'SIGNED_OUT', session), 0)

    return {
      data: {
        subscription: {
          unsubscribe: () => {
            this.listeners = this.listeners.filter(l => l !== callback)
          }
        }
      }
    }
  }

  async signInWithPassword({ email, password }: any) {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mock_logged_in', 'true')
      localStorage.setItem('mock_user_email', email)
      const name = email.split('@')[0]
      const capitalized = name.charAt(0).toUpperCase() + name.slice(1)
      localStorage.setItem('mock_user_name', capitalized)
      
      const session = this.getSessionSync()
      this.listeners.forEach(l => l('SIGNED_IN', session))
      return { data: { user: session!.user, session: session! }, error: null }
    }
    const session = getMockSession()
    return { data: { user: session.user, session }, error: null }
  }

  async signUp({ email, password, options }: any) {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mock_logged_in', 'true')
      localStorage.setItem('mock_user_email', email)
      const name = options?.data?.full_name || email.split('@')[0]
      localStorage.setItem('mock_user_name', name)

      const session = this.getSessionSync()
      this.listeners.forEach(l => l('SIGNED_IN', session))
      return { data: { user: session!.user, session: session! }, error: null }
    }
    const session = getMockSession()
    return { data: { user: session.user, session }, error: null }
  }

  async signOut() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mock_logged_in')
      localStorage.removeItem('mock_user_email')
      localStorage.removeItem('mock_user_name')
      this.listeners.forEach(l => l('SIGNED_OUT', null))
    }
    return { error: null }
  }

  async signInWithOAuth({ provider, options }: any) {
    return this.signInWithPassword({ email: 'google-user@adaptfit.ai', password: 'oauth-password' })
  }
}

class MockSupabaseClient {
  auth = new MockAuthClient()

  from(table: string) {
    return new MockQueryBuilder(table)
  }
}

let clientInstance: MockSupabaseClient | null = null

export function getMockSupabaseClient() {
  if (!clientInstance) {
    clientInstance = new MockSupabaseClient()
  }
  return clientInstance
}
