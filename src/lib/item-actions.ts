"use server"

import { cookies } from "next/headers"
import { refresh } from "next/cache"

import {
  deleteItem,
  generateItemAudio,
  generateReviewAudio,
  reviewItem,
  updateItemPhonetic,
  type ReviewScope,
} from "@/lib/api"
import { isValidSession, SESSION_COOKIE } from "@/lib/auth"

export type PhoneticState = { error?: string; saved?: string }

/** Saves the corrected pronunciation of a word (form fields: item_id, phonetic_display). */
export async function savePhonetic(_: PhoneticState, formData: FormData): Promise<PhoneticState> {
  // Server Actions are reachable with a direct POST: check the admin session here too
  const cookieStore = await cookies()
  if (!(await isValidSession(cookieStore.get(SESSION_COOKIE)?.value))) {
    return { error: "La sesión ha caducado. Vuelve a entrar." }
  }

  const itemId = Number(formData.get("item_id"))
  const phonetic = String(formData.get("phonetic_display") ?? "")
  if (!Number.isInteger(itemId) || !phonetic.trim()) {
    return { error: "Escribe la pronunciación." }
  }

  try {
    const item = await updateItemPhonetic(itemId, phonetic)
    refresh()
    return { saved: item.phonetic_display ?? "" }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se ha podido guardar." }
  }
}

export type ActionResult = { error?: string; done?: boolean }

async function sessionError(): Promise<string | null> {
  const cookieStore = await cookies()
  return (await isValidSession(cookieStore.get(SESSION_COOKIE)?.value))
    ? null
    : "La sesión ha caducado. Vuelve a entrar."
}

async function run(action: () => Promise<unknown>): Promise<ActionResult> {
  const expired = await sessionError()
  if (expired) return { error: expired }
  try {
    await action()
    refresh()
    return { done: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se ha podido guardar." }
  }
}

/** Marks a word as reviewed (audio and pronunciation are right), or undoes it. */
export async function setReviewed(itemId: number, reviewed: boolean): Promise<ActionResult> {
  return run(() => reviewItem(itemId, { reviewed }))
}

/** Sets the text the voice reads (empty = the word itself again); its audio is generated again. */
export async function saveTtsText(itemId: number, ttsText: string): Promise<ActionResult> {
  return run(() => reviewItem(itemId, { tts_text: ttsText.trim() }))
}

/** Generates a word's missing audio, or regenerates it. */
export async function makeItemAudio(itemId: number, regenerate: boolean): Promise<ActionResult> {
  return run(() => generateItemAudio(itemId, regenerate))
}

/** Removes a word for good (see deleteItem). `users` = how many lost their progress on it. */
export async function removeItem(itemId: number): Promise<ActionResult & { users?: number }> {
  const expired = await sessionError()
  if (expired) return { error: expired }
  try {
    const result = await deleteItem(itemId)
    refresh()
    return { done: true, users: result.users }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se ha podido eliminar." }
  }
}

/** Generates the next few missing audios of the review. `done` is true once none is missing. */
export async function makeReviewAudio(scope: ReviewScope): Promise<ActionResult & { missing?: number }> {
  const expired = await sessionError()
  if (expired) return { error: expired }
  try {
    const queue = await generateReviewAudio(scope)
    const missing = queue.items.filter((item) => !item.audio_url || !item.gloss_audio_url).length
    refresh()
    return { done: missing === 0, missing }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se han podido generar los audios." }
  }
}
