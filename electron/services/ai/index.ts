import { app, safeStorage } from 'electron'
import { GoogleGenAI, Type } from '@google/genai'
import { config as loadEnv } from 'dotenv'
import { existsSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AiStatus, FolderSuggestion, Recommendation } from '../../../shared/types'
import { listFolders, listTracks } from '../library'
import { MAX_TRACKS, SYSTEM, organizePrompt, parseRecommendations, parseSuggestions, recommendPrompt } from './logic'

const DEFAULT_MODEL = 'gemini-2.5-flash'
const keyFile = () => join(app.getPath('userData'), 'gemini.key')

/** .env del proyecto (desarrollo) y de la carpeta de datos de la app (producción). */
export function loadEnvFiles(): void {
  loadEnv({ quiet: true })
  const userEnv = join(app.getPath('userData'), '.env')
  if (existsSync(userEnv)) loadEnv({ path: userEnv, quiet: true })
}

const model = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL

async function readSavedKey(): Promise<string | null> {
  try {
    const buf = await readFile(keyFile())
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(buf) : null
  } catch {
    return null
  }
}

async function resolveKey(): Promise<{ key: string; source: 'saved' | 'env' } | null> {
  const saved = await readSavedKey()
  if (saved) return { key: saved, source: 'saved' }
  const env = process.env.GEMINI_API_KEY?.trim()
  return env ? { key: env, source: 'env' } : null
}

export async function aiStatus(): Promise<AiStatus> {
  const k = await resolveKey()
  return { hasKey: k !== null, source: k?.source ?? null, model: model() }
}

/** La clave se guarda cifrada con el llavero del sistema y nunca vuelve al renderer. */
export async function saveKey(key: string): Promise<AiStatus> {
  const clean = key.trim()
  if (!clean) {
    await rm(keyFile(), { force: true })
    return aiStatus()
  }
  if (!safeStorage.isEncryptionAvailable()) throw new Error('El sistema no permite guardar la clave de forma cifrada. Usa el archivo .env.')
  await writeFile(keyFile(), safeStorage.encryptString(clean), { mode: 0o600 })
  return aiStatus()
}

async function generate(prompt: string, schema: object): Promise<string | undefined> {
  const k = await resolveKey()
  if (!k) throw new Error('Falta la clave de Gemini. Añádela en GEMINI_API_KEY (.env) o guárdala en la app.')
  const ai = new GoogleGenAI({ apiKey: k.key })
  try {
    const res = await ai.models.generateContent({
      model: model(),
      contents: prompt,
      config: { systemInstruction: SYSTEM, responseMimeType: 'application/json', responseSchema: schema, temperature: 0.4 }
    })
    return res.text
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    if (/API key|PERMISSION_DENIED|401|403/i.test(m)) throw new Error('Gemini rechazó la clave de API. Revísala.')
    if (/429|quota|RESOURCE_EXHAUSTED/i.test(m)) throw new Error('Se alcanzó el límite de uso de Gemini. Inténtalo más tarde.')
    throw new Error(`Error al consultar Gemini: ${m.slice(0, 200)}`)
  }
}

export async function suggestOrganization(): Promise<FolderSuggestion[]> {
  const tracks = listTracks().slice(0, MAX_TRACKS)
  if (tracks.length < 3) throw new Error('Añade al menos 3 canciones a la biblioteca.')
  const text = await generate(
    organizePrompt(tracks, listFolders().map((f) => f.name)),
    {
      type: Type.OBJECT,
      properties: {
        folders: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { name: { type: Type.STRING }, reason: { type: Type.STRING }, trackIds: { type: Type.ARRAY, items: { type: Type.STRING } } },
            required: ['name', 'reason', 'trackIds']
          }
        }
      },
      required: ['folders']
    }
  )
  return parseSuggestions(text, new Set(tracks.map((t) => t.id)))
}

export async function recommend(): Promise<Recommendation[]> {
  const tracks = listTracks().slice(0, MAX_TRACKS)
  if (tracks.length < 3) throw new Error('Añade al menos 3 canciones a la biblioteca.')
  const text = await generate(recommendPrompt(tracks), {
    type: Type.OBJECT,
    properties: {
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: { title: { type: Type.STRING }, artist: { type: Type.STRING }, reason: { type: Type.STRING } },
          required: ['title', 'artist', 'reason']
        }
      }
    },
    required: ['items']
  })
  return parseRecommendations(text)
}
