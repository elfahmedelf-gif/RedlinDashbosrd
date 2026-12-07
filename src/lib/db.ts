// Prisma client — supports PostgreSQL (production/cloud) and SQLite (local fallback)
import fs from 'node:fs'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'

const rawUrl = process.env.DATABASE_URL?.trim() ?? ''
const cleanUrl = rawUrl.replace(/^["']|["']$/g, '').trim()

const isPostgres =
  cleanUrl.startsWith('postgres://') || cleanUrl.startsWith('postgresql://')

if (isPostgres) {
  process.env.DATABASE_URL = cleanUrl
} else {
  const envFile = cleanUrl.startsWith('file:')
    ? cleanUrl.slice('file:'.length)
    : ''
  if (!envFile || !path.isAbsolute(envFile)) {
    const dbFile = path.join(process.cwd(), 'db', 'custom.db')
    try {
      fs.mkdirSync(path.dirname(dbFile), { recursive: true })
    } catch {
      // directory already exists or FS is read-only
    }
    process.env.DATABASE_URL = `file:${dbFile}`
  } else {
    process.env.DATABASE_URL = `file:${envFile}`
  }
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db