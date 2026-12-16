"use client"

import { useState, useTransition } from "react"
import { AudioLines } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { ReviewScope } from "@/lib/api"
import { makeReviewAudio } from "@/lib/item-actions"

/** Generates every missing audio of the review, a few words per request (server time limit). */
export function GenerateReviewAudio({ scope, missing }: { scope: ReviewScope; missing: number }) {
  const [pending, startTransition] = useTransition()
  const [left, setLeft] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  function run() {
    setError(null)
    startTransition(async () => {
      for (let round = 0; round < 60; round++) {
        const result = await makeReviewAudio(scope)
        if (result.error) {
          setError(result.error)
          return
        }
        setLeft(result.missing ?? 0)
        if (result.done) return
      }
    })
  }

  if (missing === 0 && !pending) return null

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" onClick={run} disabled={pending}>
        <AudioLines />
        {pending ? `Generando… (faltan ${left ?? missing})` : `Generar los ${missing} audios que faltan`}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
