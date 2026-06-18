import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const dbPath = path.join(process.cwd(), 'scratch', 'mock_db.json')

function initializeDb() {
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

export async function GET() {
  try {
    initializeDb()
    const content = fs.readFileSync(dbPath, 'utf8')
    return NextResponse.json(JSON.parse(content))
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    initializeDb()
    const body = await req.json()
    fs.writeFileSync(dbPath, JSON.stringify(body, null, 2), 'utf8')
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
